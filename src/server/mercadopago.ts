import { z } from "zod";
import { PRODUCTS } from "@/lib/store";
import {
  buildCustomerRefundSetCookie,
  createRefundToken,
  resolveAuthoritativeCustomerUid,
  getTrustedClientIp,
  hasCustomerRefundCookie,
  hmacSha256Hex,
  isAnyStaffAuthConfigured,
  readServerEnv,
  timingSafeEqualStrings,
  validateSameOrigin,
  verifyCustomerUidCookie,
  verifyRefundToken,
  verifyStaffSession,
} from "./auth";

type EnvLike = Record<string, unknown> | undefined;

const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_JSON_BODY_BYTES = 32_768;
const WEBHOOK_REPLAY_WINDOW_SEC = 300; // 5 minutos

const RATE_LIMITS: Record<string, number> = {
  "create-order": 25,
  "create-pix": 25,
  refund: 10,
  "payment-status": 120,
  webhook: 240,
};

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_LIMIT_BUCKETS = 4000;
let warnedMissingWebhookSecret = false;

function checkRateLimit(request: Request, bucketSuffix: string, env?: EnvLike): boolean {
  const limit = RATE_LIMITS[bucketSuffix] ?? 25;
  const ip = getTrustedClientIp(request, env);
  const key = `${ip}:${bucketSuffix}`;
  const now = Date.now();
  const entry = rateLimitBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    if (rateLimitBuckets.size > 1000) {
      for (const [k, v] of rateLimitBuckets) {
        if (now >= v.resetAt) rateLimitBuckets.delete(k);
      }
    }
    if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = rateLimitBuckets.keys().next().value;
      if (oldestKey !== undefined) rateLimitBuckets.delete(oldestKey);
    }
    rateLimitBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function resetRateLimitForTests() {
  rateLimitBuckets.clear();
}

function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 15_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() =>
    clearTimeout(timer),
  );
}

const optionalShortString = (max: number) => z.string().max(max).nullish();

const cartItemsSchema = z
  .array(
    z.object({
      productId: z.number().int().positive(),
      qty: z.number().int().min(1).max(100),
      isCombo: z.boolean().optional(),
    }),
  )
  .min(1)
  .max(100)
  .nullish();

/** Menor frete possível (horário normal, até 2 km). */
const MIN_DELIVERY_FEE = 5;

/**
 * Valor mínimo legítimo do carrinho calculado no servidor (catálogo + overrides do /admin).
 * Usa o preço oficial por item (combo quando isCombo=true, ou unitário) e o menor frete,
 * então nunca rejeita um pedido legítimo, mas impede pagar centavos por um carrinho caro.
 * Retorna null se não houver itens enviados ou se algum productId for desconhecido.
 */
async function computeMinimumCartTotal(
  env: EnvLike,
  items: Array<{ productId: number; qty: number; isCombo?: boolean | undefined }> | null | undefined,
): Promise<number | null | "unknown_product"> {
  if (!items || items.length === 0) return null;
  // comboPrice: null = combo removido no /admin; undefined = mantém o do catálogo
  const overrides: Record<number, { price?: number; comboPrice?: number | null }> = {};
  const sb = getSupabaseServerConfig(env);
  if (sb) {
    try {
      const uniqueIds = [...new Set(items.map((it) => it.productId))];
      const res = await fetchWithTimeout(
        `${sb.url}/rest/v1/product_overrides?product_id=in.(${uniqueIds.join(",")})&select=product_id,price,volume`,
        { headers: buildSupabaseRestHeaders(sb.key) },
        5_000,
      );
      if (res.ok) {
        const rows = (await res.json().catch(() => [])) as Array<{
          product_id?: number;
          price?: number | string | null;
          volume?: string | null;
        }>;
        for (const r of rows) {
          if (r.product_id == null) continue;
          const entry: { price?: number; comboPrice?: number | null } = {};
          const p = Number(r.price);
          if (Number.isFinite(p) && p > 0) entry.price = p;
          try {
            const meta = JSON.parse(r.volume ?? "{}") as { comboPrice?: unknown };
            if (meta.comboPrice === null) entry.comboPrice = null;
            else if (
              typeof meta.comboPrice === "number" &&
              Number.isFinite(meta.comboPrice) &&
              meta.comboPrice > 0
            ) {
              entry.comboPrice = meta.comboPrice;
            }
          } catch {
            // metadado inválido: mantém o catálogo
          }
          overrides[r.product_id] = entry;
        }
      }
    } catch {
      // sem overrides: usa preço de catálogo
    }
  }
  let subtotalCents = 0;
  for (const it of items) {
    const product = PRODUCTS.find((p) => p.id === it.productId);
    const ov = overrides[it.productId];
    // Produtos criados no /admin não estão no catálogo fixo, só nos overrides
    const unit = ov?.price ?? product?.price;
    if (unit === undefined || !Number.isFinite(unit) || unit <= 0) return "unknown_product";
    const comboPrice =
      ov?.comboPrice === null ? undefined : (ov?.comboPrice ?? product?.comboPrice);
    const itemMinPrice =
      it.isCombo && comboPrice !== undefined ? comboPrice : Math.min(unit, comboPrice ?? unit);
    subtotalCents += Math.round(itemMinPrice * 100) * it.qty;
  }
  return (subtotalCents + Math.round(MIN_DELIVERY_FEE * 100)) / 100;
}

const createOrderSchema = z.object({
  items: cartItemsSchema,
  orderId: optionalShortString(80),
  orderCode: optionalShortString(32),
  customerUid: optionalShortString(80),
  amount: z.number().finite().min(0.5).max(50000),
  description: optionalShortString(240),
  token: z.string().min(6).max(256),
  paymentMethodId: z.string().min(2).max(64),
  paymentTypeId: optionalShortString(64),
  installments: z.number().int().min(1).max(12).nullish(),
  issuerId: z.union([z.string().max(64), z.number().int().positive()]).transform(String).nullish(),
  payerName: optionalShortString(120),
  payerEmail: optionalShortString(160),
  identificationType: optionalShortString(24),
  identificationNumber: optionalShortString(32),
});

const createPixSchema = z.object({
  items: cartItemsSchema,
  orderId: optionalShortString(80),
  orderCode: optionalShortString(32),
  customerUid: optionalShortString(80),
  amount: z.number().finite().min(0.5).max(50000),
  description: optionalShortString(240),
  payerName: optionalShortString(120),
  payerEmail: optionalShortString(160),
  identificationType: optionalShortString(24),
  identificationNumber: optionalShortString(32),
});

const refundSchema = z.object({
  paymentId: z.string().min(2).max(120),
  orderId: optionalShortString(80),
  orderCode: optionalShortString(32),
  reason: optionalShortString(240),
  refundToken: optionalShortString(128),
});

function buildUniqueFallbackPayerEmail(customerUid?: string | null, orderId?: string): string {
  const seed = (customerUid || orderId || `cli${Date.now()}`)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(-12);
  return `cliente.${seed || "unico"}@adegadavila19.com.br`;
}

function resolveSafePayerEmail(
  rawEmail: string | null | undefined,
  customerUid?: string | null,
  orderId?: string,
): string {
  const trimmed = (rawEmail ?? "").trim();
  if (trimmed.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return trimmed;
  }
  return buildUniqueFallbackPayerEmail(customerUid, orderId);
}

function resolveSafeIdentification(
  rawType: string | null | undefined,
  rawNumber: string | null | undefined,
): { type: "CPF" | "CNPJ"; number: string } | null {
  const digits = (rawNumber ?? "").replace(/\D/g, "");
  const normalizedType = (rawType ?? "CPF").trim().toUpperCase();
  const type: "CPF" | "CNPJ" = normalizedType === "CNPJ" ? "CNPJ" : "CPF";
  if ((type === "CPF" && digits.length === 11) || (type === "CNPJ" && digits.length === 14)) {
    return { type, number: digits };
  }
  return null;
}

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
  setCookies?: string[],
): Response {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...(extraHeaders ?? {}),
  });
  if (setCookies) {
    for (const cookie of setCookies) {
      if (cookie) headers.append("set-cookie", cookie);
    }
  }
  return new Response(JSON.stringify(data), {
    status,
    headers,
  });
}

async function readSafeJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: "Content-Type application/json obrigatório." }, 415),
    };
  }
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader && Number(contentLengthHeader) > MAX_JSON_BODY_BYTES) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: "Payload excede o limite permitido." }, 413),
    };
  }
  try {
    const text = await request.text();
    if (text.length > MAX_JSON_BODY_BYTES) {
      return {
        ok: false,
        response: jsonResponse({ ok: false, error: "Payload excede o limite permitido." }, 413),
      };
    }
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: "JSON inválido." }, 400),
    };
  }
}

const CANONICAL_PRODUCTION_ORIGIN = "https://www.adegadavila19.com.br";

function canonicalizeWebhookOrigin(rawUrl: string, forwardedProto?: string | null): string {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0") {
      return "";
    }
    const isHttps =
      parsed.protocol === "https:" ||
      (parsed.protocol === "http:" &&
        (forwardedProto ?? "").split(",")[0]?.trim().toLowerCase() === "https" &&
        (host === "adegadavila19.com.br" || host === "www.adegadavila19.com.br"));
    if (!isHttps) return "";
    // Em produção na Vercel, o apex adegadavila19.com.br redireciona com HTTP 308 para www.adegadavila19.com.br.
    // Sempre emite a URL canônica com www para evitar redirect 308 no POST de webhook do Mercado Pago.
    if (host === "adegadavila19.com.br" || host === "www.adegadavila19.com.br") {
      return CANONICAL_PRODUCTION_ORIGIN;
    }
    return `https://${parsed.host}`;
  } catch {
    return "";
  }
}

export function resolveNotificationUrl(request: Request, env: EnvLike): string | undefined {
  // Prioriza o origin canônico do request real para não sofrer HTTP 308 caso PUBLIC_APP_URL esteja sem "www".
  const requestOrigin = canonicalizeWebhookOrigin(
    request.url,
    request.headers.get("x-forwarded-proto"),
  );
  if (requestOrigin) {
    return `${requestOrigin}/api/mercadopago/webhook`;
  }
  const configured = readServerEnv(env, "PUBLIC_APP_URL").replace(/\/+$/, "");
  const configuredOrigin = canonicalizeWebhookOrigin(configured);
  if (configuredOrigin) {
    return `${configuredOrigin}/api/mercadopago/webhook`;
  }
  return undefined;
}

/**
 * Formata data de expiração do Pix no padrão ISO-8601 com offset explícito de Brasília (-03:00),
 * conforme recomendação da API /v1/payments do Mercado Pago.
 */
function formatMpExpirationBrt(offsetMs = 30 * 60 * 1000): string {
  const target = new Date(Date.now() + offsetMs - 3 * 60 * 60 * 1000);
  const pad = (n: number, len = 2) => String(n).padStart(len, "0");
  return (
    `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(target.getUTCDate())}` +
    `T${pad(target.getUTCHours())}:${pad(target.getUTCMinutes())}:${pad(target.getUTCSeconds())}` +
    `.${pad(target.getUTCMilliseconds(), 3)}-03:00`
  );
}

type CreateOrderBody = z.infer<typeof createOrderSchema>;

interface MercadoPagoOrderResponse {
  id?: string | number;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  transaction_amount?: number;
  transactions?: {
    payments?: Array<{
      id?: string | number;
      status?: string;
      status_detail?: string;
      amount?: number;
    }>;
  };
  errors?: Array<{ message?: string; code?: string; details?: string[] }>;
  cause?: Array<{ description?: string; code?: string | number }>;
  message?: string;
}

function translateCardRejectionDetail(statusDetail?: string): string {
  switch ((statusDetail ?? "").toLowerCase()) {
    case "cc_rejected_insufficient_amount":
      return "Saldo ou limite insuficiente no cartão. Tente outro cartão ou pague via Pix.";
    case "cc_rejected_bad_filled_security_code":
      return "Código de segurança (CVV) incorreto. Confira os dígitos atrás do cartão.";
    case "cc_rejected_bad_filled_date":
      return "Data de validade do cartão incorreta. Confira o mês e o ano.";
    case "cc_rejected_bad_filled_card_number":
      return "Número do cartão inválido. Confira os dígitos e tente novamente.";
    case "cc_rejected_bad_filled_other":
      return "Algum dado do cartão ou CPF foi preenchido incorretamente. Confira e tente novamente.";
    case "cc_rejected_call_for_authorize":
      return "Pagamento não autorizado pelo banco emissor. Autorize no app do banco ou use outro cartão.";
    case "cc_rejected_card_disabled":
      return "Este cartão está bloqueado ou não habilitado para compras online.";
    case "cc_rejected_duplicated_payment":
      return "Pagamento duplicado detectado. Aguarde alguns instantes antes de tentar novamente.";
    case "cc_rejected_high_risk":
      return "Pagamento recusado pela análise antifraude do Mercado Pago. Tente outro cartão ou Pix.";
    case "cc_rejected_max_attempts":
      return "Limite de tentativas excedido neste cartão. Tente outro cartão ou Pix.";
    case "cc_rejected_card_error":
      return "Não foi possível processar este cartão. Tente outro cartão ou Pix.";
    default:
      return "Pagamento recusado pela operadora do cartão. Verifique os dados ou tente outro cartão.";
  }
}

function getSupabaseServerConfig(env: EnvLike): { url: string; key: string } | null {
  const url = readServerEnv(env, "VITE_SUPABASE_URL");
  const key =
    readServerEnv(env, "SUPABASE_SERVICE_ROLE_KEY") ||
    readServerEnv(env, "SUPABASE_SECRET_KEY") ||
    readServerEnv(env, "VITE_SUPABASE_ANON_KEY");
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

function buildSupabaseRestHeaders(
  key: string,
  extra?: Record<string, string>,
): Record<string, string> {
  const isModernOpaqueKey = key.startsWith("sb_secret_") || key.startsWith("sb_publishable_");
  return {
    apikey: key,
    ...(isModernOpaqueKey ? {} : { Authorization: `Bearer ${key}` }),
    ...extra,
  };
}

const CREDIT_TO_DEBIT_METHOD_MAP: Record<string, string> = {
  visa: "debvisa",
  debvisa: "debvisa",
  master: "debmaster",
  debmaster: "debmaster",
  maestro: "maestro",
  elo: "debelo",
  debelo: "debelo",
  cabal: "debcabal",
  debcabal: "debcabal",
};

const DEBIT_TO_CREDIT_METHOD_MAP: Record<string, string> = {
  visa: "visa",
  debvisa: "visa",
  master: "master",
  debmaster: "master",
  elo: "elo",
  debelo: "elo",
  cabal: "cabal",
  debcabal: "cabal",
  amex: "amex",
  hipercard: "hipercard",
};

const CREDIT_ONLY_BRANDS = new Set(["amex", "hipercard", "diners"]);
const DEBIT_ONLY_BRANDS = new Set(["maestro"]);

export function resolveStrictCardPaymentMethod(
  rawMethodId: string,
  requestedTypeId: string,
): { ok: true; paymentMethodId: string; isDebit: boolean } | { ok: false; error: string } {
  const clean = rawMethodId.trim().toLowerCase();
  const isDebit = requestedTypeId.trim().toLowerCase() === "debit_card";

  if (isDebit) {
    if (CREDIT_ONLY_BRANDS.has(clean)) {
      return {
        ok: false,
        error:
          "Este cartão é exclusivo de Crédito. Para pagar no Débito, use um cartão com função débito (Visa, Mastercard ou Elo) ou mude para Crédito.",
      };
    }
    const mapped =
      CREDIT_TO_DEBIT_METHOD_MAP[clean] ?? (clean.startsWith("deb") ? clean : `deb${clean}`);
    return {
      ok: true,
      paymentMethodId: mapped,
      isDebit: true,
    };
  }

  if (DEBIT_ONLY_BRANDS.has(clean)) {
    return {
      ok: false,
      error:
        "Este cartão é exclusivo de Débito. Para pagar no Crédito, use um cartão com função crédito ou mude para Débito.",
    };
  }
  const mapped =
    DEBIT_TO_CREDIT_METHOD_MAP[clean] ?? (clean.startsWith("deb") ? clean.slice(3) : clean);
  return {
    ok: true,
    paymentMethodId: mapped,
    isDebit: false,
  };
}

async function handleCreateOrder(request: Request, env: EnvLike): Promise<Response> {
  if (!validateSameOrigin(request, env)) {
    return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
  }
  if (!checkRateLimit(request, "create-order", env)) {
    return jsonResponse(
      { ok: false, error: "Muitas tentativas seguidas. Aguarde 1 minuto e tente novamente." },
      429,
    );
  }
  const accessToken = readServerEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse(
      { ok: false, error: "Gateway de pagamento não configurado no servidor." },
      500,
    );
  }

  const rawBody = await readSafeJsonBody(request);
  if (!rawBody.ok) return rawBody.response;

  const parsed = createOrderSchema.safeParse(rawBody.data);
  if (!parsed.success) {
    return jsonResponse(
      { ok: false, error: "Dados de pagamento incompletos ou valor inválido." },
      400,
    );
  }
  const body: CreateOrderBody = parsed.data;

  const amount = Number(body.amount);
  const token = (body.token ?? "").trim();
  const rawPaymentMethodId = (body.paymentMethodId ?? "").trim();
  const paymentTypeId = (body.paymentTypeId ?? "credit_card").trim() || "credit_card";
  const orderId =
    (body.orderId ?? `ped-${Date.now()}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64) || `ped-${Date.now()}`;

  if (!Number.isFinite(amount) || amount < 0.5 || amount > 50000 || !token || !rawPaymentMethodId) {
    return jsonResponse(
      { ok: false, error: "Dados de pagamento incompletos ou valor inválido." },
      400,
    );
  }

  const strictRail = resolveStrictCardPaymentMethod(rawPaymentMethodId, paymentTypeId);
  if (!strictRail.ok) {
    return jsonResponse({ ok: false, error: strictRail.error }, 400);
  }
  const paymentMethodId = strictRail.paymentMethodId;

  const minTotal = await computeMinimumCartTotal(env, body.items);
  if (minTotal === "unknown_product" || (minTotal !== null && amount + 0.02 < minTotal)) {
    return jsonResponse(
      { ok: false, error: "Valor do pedido não confere com os itens do carrinho." },
      400,
    );
  }

  const payerEmail = resolveSafePayerEmail(body.payerEmail, body.customerUid, orderId);
  const nameParts = (body.payerName ?? "").trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || "";
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";
  const identification = resolveSafeIdentification(
    body.identificationType,
    body.identificationNumber,
  );
  const parsedIssuerId = Number(body.issuerId);
  const notificationUrl = resolveNotificationUrl(request, env);

  const mpPayload: Record<string, unknown> = {
    transaction_amount: Math.round(amount * 100) / 100,
    token,
    description: (body.description ?? `Pedido ${body.orderCode ?? orderId} - Adega da Vila`).slice(
      0,
      200,
    ),
    installments: strictRail.isDebit
      ? 1
      : Math.max(1, Math.min(12, Number(body.installments) || 1)),
    payment_method_id: paymentMethodId,
    ...(Number.isFinite(parsedIssuerId) && parsedIssuerId > 0 ? { issuer_id: parsedIssuerId } : {}),
    external_reference: orderId,
    statement_descriptor: "ADEGA DA VILA",
    ...(notificationUrl ? { notification_url: notificationUrl } : {}),
    payer: {
      email: payerEmail,
      ...(firstName ? { first_name: firstName } : {}),
      ...(lastName ? { last_name: lastName } : {}),
      ...(identification ? { identification } : {}),
    },
  };

  const mpRes = await fetchWithTimeout("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `card-${orderId}`,
    },
    body: JSON.stringify(mpPayload),
  });

  let mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse;

  if (!mpRes.ok || !mpData.id) {
    console.error("[MP create-order] Erro HTTP", mpRes.status);
    return jsonResponse(
      {
        ok: false,
        error:
          mpRes.status >= 400 && mpRes.status < 500
            ? "Não foi possível processar os dados do cartão. Confira os campos e tente novamente."
            : "Serviço de pagamento temporariamente indisponível. Tente novamente em instantes.",
      },
      mpRes.status >= 400 && mpRes.status < 500 ? 400 : 502,
    );
  }

  // Confirma o status real diretamente na API de consulta do Mercado Pago
  const paymentId = String(mpData.id);
  try {
    const verifyRes = await fetchWithTimeout(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      8_000,
    );
    if (verifyRes.ok) {
      const verifiedData = (await verifyRes.json().catch(() => null)) as MercadoPagoOrderResponse | null;
      if (verifiedData?.id) {
        mpData = verifiedData;
      }
    }
  } catch {
    // Mantém a resposta autoritativa da criação se a consulta imediata falhar por rede
  }

  const paymentStatus = (mpData.status ?? "").toLowerCase();
  const statusDetail = mpData.status_detail ?? "";

  const approved = paymentStatus === "approved" || paymentStatus === "processed";
  const rejected =
    paymentStatus === "rejected" ||
    paymentStatus === "cancelled" ||
    paymentStatus === "failed";

  if (rejected) {
    return jsonResponse(
      {
        ok: false,
        approved: false,
        mpOrderId: paymentId,
        mpPaymentId: paymentId,
        status: paymentStatus,
        statusDetail,
        error: translateCardRejectionDetail(statusDetail),
      },
      402,
    );
  }

  const refundToken = await createRefundToken(env, orderId, paymentId);
  const refundCookie = await buildCustomerRefundSetCookie(request, env, orderId, paymentId);
  const { setCookieHeader: uidCookie } = await resolveAuthoritativeCustomerUid(
    request,
    env,
    body.customerUid,
  );

  return jsonResponse(
    {
      ok: true,
      approved,
      mpOrderId: paymentId,
      mpPaymentId: paymentId,
      status: paymentStatus || "in_process",
      statusDetail,
      refundToken,
    },
    200,
    undefined,
    [refundCookie, ...(uidCookie ? [uidCookie] : [])],
  );
}

async function handleRefund(request: Request, env: EnvLike): Promise<Response> {
  if (!validateSameOrigin(request, env)) {
    return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
  }
  if (!checkRateLimit(request, "refund", env)) {
    return jsonResponse(
      { ok: false, error: "Limite de requisições excedido. Aguarde 1 minuto." },
      429,
    );
  }
  const accessToken = readServerEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ ok: false, error: "Gateway de pagamento não configurado." }, 500);
  }

  const rawBody = await readSafeJsonBody(request);
  if (!rawBody.ok) return rawBody.response;

  const parsed = refundSchema.safeParse(rawBody.data);
  if (!parsed.success) {
    return jsonResponse({ ok: false, error: "paymentId obrigatório e válido." }, 400);
  }
  const body = parsed.data;

  const externalId = (body.paymentId ?? "").trim();
  const orderId = (body.orderId ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  const refundToken = (body.refundToken ?? "").trim();

  if (!externalId || !/^[a-zA-Z0-9_-]+$/.test(externalId)) {
    return jsonResponse({ ok: false, error: "paymentId obrigatório." }, 400);
  }

  // Autorização: sessão autenticada da equipe OU refundToken HMAC / cookie HttpOnly do titular / cookie UID único do cliente
  const staffSession = await verifyStaffSession(request, env);
  const hasTokenHeader =
    orderId && refundToken ? await verifyRefundToken(env, orderId, externalId, refundToken) : false;
  const hasRefundCookie =
    !hasTokenHeader && orderId
      ? await hasCustomerRefundCookie(request, env, orderId, externalId)
      : false;
  const verifiedCustomerUid = await verifyCustomerUidCookie(request, env);
  let hasCustomerToken = hasTokenHeader || hasRefundCookie;
  const staffAuthRequired = isAnyStaffAuthConfigured(env);

  // Se PIN de equipe estiver ativo e não houver sessão nem token/cookie/UID do titular, bloqueia já aqui
  if (staffAuthRequired && !staffSession && !hasCustomerToken && !verifiedCustomerUid) {
    return jsonResponse(
      {
        ok: false,
        error: "Autorização obrigatória para solicitar estorno (sessão da loja ou token do pedido).",
      },
      401,
    );
  }

  // Verifica vínculo e estado do pedido no Supabase antes de estornar
  type RefundOrderRow = {
    id?: string;
    status?: string;
    cliente?: { id?: string; pagamento?: { externalPaymentId?: string; status?: string } };
  };

  let supabaseVerifiedCancelled = false;
  let supabaseVerifiedCustomerUid = false;
  let checkedOrderIdInSupabase = "";
  const sb = getSupabaseServerConfig(env);

  const inspectOrderInSupabase = async (
    targetOrderId: string,
  ): Promise<Response | null> => {
    if (!sb || !targetOrderId) return null;
    checkedOrderIdInSupabase = targetOrderId;
    try {
      const checkRes = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(targetOrderId)}&select=id,status,cliente`,
        {
          headers: buildSupabaseRestHeaders(sb.key),
        },
        8_000,
      );
      if (!checkRes.ok) {
        if (!staffSession) {
          return jsonResponse(
            { ok: false, error: "Não foi possível validar o estado do pedido agora. Tente novamente." },
            503,
          );
        }
        return null;
      }
      const rows = (await checkRes.json().catch(() => [])) as RefundOrderRow[];
      const row = rows[0];
      if (row) {
        if (row.status === "ENTREGUE") {
          return jsonResponse(
            { ok: false, error: "Pedidos já entregues não podem ser estornados automaticamente." },
            409,
          );
        }
        const storedExtId = row.cliente?.pagamento?.externalPaymentId;
        if (storedExtId && storedExtId !== externalId) {
          return jsonResponse(
            { ok: false, error: "Pagamento informado não pertence a este pedido." },
            403,
          );
        }
        if (!staffSession && row.status !== "CANCELADO") {
          return jsonResponse(
            { ok: false, error: "O pedido precisa estar cancelado antes de solicitar o estorno." },
            409,
          );
        }
        if (verifiedCustomerUid && row.cliente?.id && row.cliente.id === verifiedCustomerUid) {
          supabaseVerifiedCustomerUid = true;
        }
        if (row.status === "CANCELADO" && storedExtId === externalId) {
          supabaseVerifiedCancelled = true;
        }
      }
      return null;
    } catch {
      if (!staffSession) {
        return jsonResponse(
          { ok: false, error: "Não foi possível validar o estado do pedido agora. Tente novamente." },
          503,
        );
      }
      return null;
    }
  };

  if (sb && orderId) {
    const earlyGuard = await inspectOrderInSupabase(orderId);
    if (earlyGuard) return earlyGuard;
  }

  // Consulta o pagamento real no Mercado Pago para validar titularidade (external_reference) e status atual
  const isLegacyNumericPayment = /^\d+$/.test(externalId);
  const lookupEndpoint = isLegacyNumericPayment
    ? `https://api.mercadopago.com/v1/payments/${encodeURIComponent(externalId)}`
    : `https://api.mercadopago.com/v1/orders/${encodeURIComponent(externalId)}`;

  let mpVerifiedOwnership = false;
  let mpResolvedOrderId = "";
  let existingMpStatus = "";
  let existingRefundId: string | undefined;

  try {
    const lookupRes = await fetchWithTimeout(
      lookupEndpoint,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      10_000,
    );
    if (lookupRes.ok) {
      const mpInfo = (await lookupRes.json().catch(() => ({}))) as MercadoPagoOrderResponse & {
        refunds?: Array<{ id?: string | number; status?: string }>;
      };
      const mpExtRef = (mpInfo.external_reference ?? "")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 64);
      mpResolvedOrderId = mpExtRef;
      if (mpExtRef && orderId && mpExtRef !== orderId) {
        return jsonResponse(
          { ok: false, error: "Pagamento informado não pertence a este pedido." },
          403,
        );
      }
      if (mpExtRef && orderId && mpExtRef === orderId) {
        mpVerifiedOwnership = true;
      }
      existingMpStatus = (
        mpInfo.status ??
        mpInfo.transactions?.payments?.[0]?.status ??
        ""
      ).toLowerCase();
      if (mpInfo.refunds?.length) {
        const live = mpInfo.refunds.find(
          (r) => r?.id && !["rejected", "cancelled"].includes(String(r.status ?? "").toLowerCase()),
        );
        if (live?.id) existingRefundId = String(live.id);
      }
    }
  } catch {
    // Segue para validação abaixo caso a consulta prévia falhe por rede
  }

  // Se o chamador omitiu orderId mas o Mercado Pago retornou external_reference,
  // garante a verificação de ENTREGUE / estado do pedido no Supabase mesmo assim!
  const effectiveOrderId = orderId || mpResolvedOrderId;
  if (sb && effectiveOrderId && checkedOrderIdInSupabase !== effectiveOrderId) {
    const lateGuard = await inspectOrderInSupabase(effectiveOrderId);
    if (lateGuard) return lateGuard;
  }

  if (!hasCustomerToken && supabaseVerifiedCustomerUid && mpVerifiedOwnership) {
    hasCustomerToken = true;
  }

  // Sem sessão/token do cliente, só permite em painéis sem PIN quando Supabase + MP confirmam pedido CANCELADO vinculado
  const verifiedOpenPanelCancel =
    !staffAuthRequired && supabaseVerifiedCancelled && mpVerifiedOwnership;

  if (!staffSession && !hasCustomerToken && !verifiedOpenPanelCancel) {
    return jsonResponse(
      {
        ok: false,
        error: "Autorização obrigatória para solicitar estorno (sessão da loja ou token do pedido).",
      },
      401,
    );
  }

  // Já existe estorno ativo no MP (idempotência real, mesmo após a chave de idempotência expirar)
  if (existingRefundId && existingMpStatus !== "refunded" && existingMpStatus !== "charged_back") {
    if (effectiveOrderId) {
      await syncOrderPaymentToSupabase(env, effectiveOrderId, externalId, "refunded", undefined, existingRefundId);
    }
    return jsonResponse({
      ok: true,
      alreadyRefunded: true,
      refundId: existingRefundId,
      status: "refunded",
    });
  }

  // Se já foi estornado no Mercado Pago, sincroniza Supabase e responde sucesso idempotente
  if (existingMpStatus === "refunded" || existingMpStatus === "charged_back") {
    if (effectiveOrderId) {
      await syncOrderPaymentToSupabase(
        env,
        effectiveOrderId,
        externalId,
        existingMpStatus,
        undefined,
        existingRefundId,
      );
    }
    return jsonResponse({
      ok: true,
      alreadyRefunded: true,
      ...(existingRefundId ? { refundId: existingRefundId } : {}),
      status: "refunded",
    });
  }

  // Se o pagamento nunca foi cobrado/aprovado (ex.: Pix expirado ou cancelado antes do pagamento)
  if (
    existingMpStatus === "cancelled" ||
    existingMpStatus === "expired" ||
    existingMpStatus === "rejected" ||
    existingMpStatus === "failed"
  ) {
    if (effectiveOrderId) {
      await syncOrderPaymentToSupabase(env, effectiveOrderId, externalId, existingMpStatus);
    }
    return jsonResponse({
      ok: true,
      notCharged: true,
      status: existingMpStatus,
    });
  }

  // Se o pagamento (Pix, Débito ou Crédito) ainda está em pending / in_process / authorized,
  // cancela imediatamente via PUT { status: "cancelled" } antes da captura.
  // Se virou approved no milissegundo anterior (PUT rejeitado e reconsulta mostra approved),
  // segue direto para executar o estorno real na hora via /refunds!
  if (
    isLegacyNumericPayment &&
    (existingMpStatus === "pending" ||
      existingMpStatus === "in_process" ||
      existingMpStatus === "authorized")
  ) {
    let cancelledUnpaid = false;
    let turnedApproved = false;
    try {
      const cancelRes = await fetchWithTimeout(
        `https://api.mercadopago.com/v1/payments/${encodeURIComponent(externalId)}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "cancelled" }),
        },
        10_000,
      );
      if (cancelRes.ok) {
        cancelledUnpaid = true;
      } else {
        const recheckRes = await fetchWithTimeout(
          lookupEndpoint,
          { headers: { Authorization: `Bearer ${accessToken}` } },
          8_000,
        );
        if (recheckRes.ok) {
          const recheckData = (await recheckRes.json().catch(() => ({}))) as MercadoPagoOrderResponse;
          const recheckStatus = (recheckData.status ?? "").toLowerCase();
          if (recheckStatus === "approved" || recheckStatus === "processed") {
            turnedApproved = true;
          } else if (recheckStatus === "cancelled" || recheckStatus === "expired") {
            cancelledUnpaid = true;
          }
        }
      }
    } catch {
      // Se erro de rede ao cancelar pagamento pendente, não assume estorno sem confirmar
    }
    if (!turnedApproved) {
      if (!cancelledUnpaid) {
        // Nunca mascarar falha de cancelamento como "estornado/sem cobrança": o pagamento ainda
        // pode ser aprovado depois. O webhook estorna automaticamente se isso acontecer.
        return jsonResponse(
          {
            ok: false,
            error:
              "Não foi possível cancelar a cobrança agora. Tentaremos novamente automaticamente.",
            status: existingMpStatus,
          },
          409,
        );
      }
      if (effectiveOrderId) {
        await syncOrderPaymentToSupabase(
          env,
          effectiveOrderId,
          externalId,
          existingMpStatus !== "pending" ? "refunded" : "cancelled",
        );
      }
      return jsonResponse({
        ok: true,
        notCharged: true,
        cancelledBeforeCapture: existingMpStatus !== "pending",
        status: "cancelled",
      });
    }
  }

  // Orders API usa IDs prefixados com ORD... (ou /v1/payments/{id}/refunds se numérico)
  const endpoint = isLegacyNumericPayment
    ? `https://api.mercadopago.com/v1/payments/${encodeURIComponent(externalId)}/refunds`
    : `https://api.mercadopago.com/v1/orders/${encodeURIComponent(externalId)}/refund`;

  type MpRefundBody = {
    id?: string | number;
    status?: string;
    message?: string;
    cause?: Array<{ code?: string | number; description?: string }>;
  };

  let mpRes: Response | null = null;
  let data: MpRefundBody = {};
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      mpRes = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": `refund-${externalId}`,
        },
        body: JSON.stringify({}),
      });
      data = (await mpRes.json().catch(() => ({}))) as MpRefundBody;
      if (mpRes.ok) break;
      const isRetryableStatus =
        mpRes.status === 409 ||
        mpRes.status === 423 ||
        mpRes.status === 429 ||
        mpRes.status >= 500;
      if (!isRetryableStatus || attempt === maxAttempts) break;
    } catch (err) {
      if (attempt === maxAttempts) throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 500));
  }

  if (!mpRes || !mpRes.ok) {
    const mpMsg = [
      data.message ?? "",
      ...(data.cause ?? []).map((c) => `${c.code ?? ""} ${c.description ?? ""}`),
    ]
      .join(" ")
      .toLowerCase();

    console.error("[MP refund] Erro HTTP", mpRes?.status, {
      code: data.cause?.[0]?.code,
      message: data.message,
    });

    if (mpMsg.includes("already refunded") || mpMsg.includes("total_amount_refunded")) {
      if (effectiveOrderId) {
        await syncOrderPaymentToSupabase(env, effectiveOrderId, externalId, "refunded");
      }
      return jsonResponse({
        ok: true,
        alreadyRefunded: true,
        status: "refunded",
      });
    }

    const userError =
      mpMsg.includes("insufficient") || mpMsg.includes("balance") || mpMsg.includes("funds")
        ? "Saldo insuficiente na conta do Mercado Pago para concluir o estorno automático."
        : "Não foi possível processar o estorno no Mercado Pago.";

    return jsonResponse({ ok: false, error: userError }, 502);
  }

  const refundId = data.id ? String(data.id) : undefined;
  if (effectiveOrderId) {
    await syncOrderPaymentToSupabase(env, effectiveOrderId, externalId, "refunded", undefined, refundId);
  }

  return jsonResponse({
    ok: true,
    ...(refundId ? { refundId } : {}),
    status: data.status ?? "refunded",
  });
}

async function syncOrderPaymentToSupabase(
  env: EnvLike,
  externalReference: string,
  mpOrderId: string,
  mpStatus: string,
  mpTransactionAmount?: number,
  refundIdParam?: string,
): Promise<{
  ok: boolean;
  reason?: string;
  paymentStatus?: "PAGO" | "ESTORNADO" | "NAO_APLICAVEL" | "PENDENTE";
  autoRefunded?: boolean;
}> {
  let refundId = refundIdParam;
  let autoRefunded = false;
  const sb = getSupabaseServerConfig(env);
  if (!sb || !externalReference) return { ok: false, reason: "not_configured" };

  const normalized = mpStatus.toLowerCase();
  let paymentStatus: "PAGO" | "ESTORNADO" | "NAO_APLICAVEL" | "PENDENTE" = "PENDENTE";
  if (normalized === "processed" || normalized === "approved") {
    paymentStatus = "PAGO";
  } else if (normalized === "refunded" || normalized === "charged_back") {
    paymentStatus = "ESTORNADO";
  } else if (
    normalized === "cancelled" ||
    normalized === "expired" ||
    normalized === "rejected" ||
    normalized === "failed"
  ) {
    // Pix expirado/cancelado sem pagamento NUNCA é "ESTORNADO"
    paymentStatus = "NAO_APLICAVEL";
  }

  const selectUrl = `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(externalReference)}&select=id,total,status,cliente`;
  const existingRes = await fetchWithTimeout(
    selectUrl,
    {
      headers: buildSupabaseRestHeaders(sb.key),
    },
    8_000,
  );
  if (!existingRes.ok) return { ok: false, reason: "select_failed" };

  const rows = (await existingRes.json().catch(() => [])) as Array<{
    id?: string;
    total?: number | string;
    status?: string;
    cliente?: Record<string, unknown>;
  }>;
  const row = rows[0];
  if (!row) return { ok: false, reason: "order_not_found" };

  // Proteção contra tampering de valor: não aprova pedido se o valor pago no MP for menor que o total
  const orderTotal = Number(row.total ?? 0);
  if (
    paymentStatus === "PAGO" &&
    typeof mpTransactionAmount === "number" &&
    Number.isFinite(mpTransactionAmount) &&
    orderTotal > 0 &&
    mpTransactionAmount + 0.02 < orderTotal
  ) {
    console.error("[MP Anti-Fraud] Divergência de valor detectada", {
      orderId: externalReference,
      expected: orderTotal,
      paid: mpTransactionAmount,
    });
    return { ok: false, reason: "amount_mismatch" };
  }

  const existingCliente = (row.cliente ?? {}) as Record<string, unknown>;
  const existingPagamento = (existingCliente["pagamento"] ?? {}) as Record<string, unknown>;
  const currentStatus = String(existingPagamento["status"] ?? "");
  const existingExternalId = String(existingPagamento["externalPaymentId"] ?? "").trim();

  // Impede sobrescrita/estorno cruzado por um pagamento diferente daquele já vinculado e pago/estornado
  if (
    existingExternalId &&
    existingExternalId !== mpOrderId &&
    (currentStatus === "PAGO" ||
      currentStatus === "ESTORNO_SOLICITADO" ||
      currentStatus === "ESTORNADO")
  ) {
    return { ok: false, reason: "payment_id_mismatch" };
  }

  // Pagamento aprovado DEPOIS de o pedido já estar CANCELADO (Pix pago tarde / cartão em análise):
  // devolve o dinheiro na hora, sem depender de ação do cliente.
  if (paymentStatus === "PAGO" && row.status === "CANCELADO") {
    if (currentStatus === "ESTORNADO") {
      return { ok: true, paymentStatus: "ESTORNADO", autoRefunded: true };
    }
    const accessToken = readServerEnv(env, "MP_ACCESS_TOKEN");
    if (!accessToken || !/^\d+$/.test(mpOrderId)) {
      return { ok: false, reason: "auto_refund_unavailable" };
    }
    const refundRes = await fetchWithTimeout(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(mpOrderId)}/refunds`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": `refund-${mpOrderId}`,
        },
        body: JSON.stringify({}),
      },
      10_000,
    );
    const refundData = (await refundRes.json().catch(() => ({}))) as {
      id?: string | number;
      message?: string;
      cause?: Array<{ code?: string | number; description?: string }>;
    };
    const refundErrMsg = [
      refundData.message ?? "",
      ...(refundData.cause ?? []).map((c) => `${c.code ?? ""} ${c.description ?? ""}`),
    ]
      .join(" ")
      .toLowerCase();
    const alreadyRefunded =
      refundErrMsg.includes("already refunded") || refundErrMsg.includes("total_amount_refunded");
    if (!refundRes.ok && !alreadyRefunded) {
      return { ok: false, reason: `auto_refund_http_${refundRes.status}` };
    }
    paymentStatus = "ESTORNADO";
    autoRefunded = true;
    refundId = refundData.id ? String(refundData.id) : refundId;
  }

  // Nunca regredir status já confirmado/em estorno/estornado
  if (currentStatus === "ESTORNADO") {
    return { ok: true, paymentStatus: "ESTORNADO" };
  }
  if (
    (currentStatus === "PAGO" ||
      currentStatus === "ESTORNO_SOLICITADO" ||
      currentStatus === "FALHA_ESTORNO") &&
    paymentStatus !== "ESTORNADO"
  ) {
    return {
      ok: true,
      paymentStatus: currentStatus === "PAGO" ? "PAGO" : "PENDENTE",
    };
  }

  const { refundError: _staleRefundError, ...cleanExistingPagamento } = existingPagamento;
  const updatedPagamento = {
    ...(paymentStatus === "PAGO" || paymentStatus === "ESTORNADO"
      ? cleanExistingPagamento
      : existingPagamento),
    gateway: "MERCADO_PAGO",
    externalPaymentId: mpOrderId,
    status: paymentStatus,
    ...(paymentStatus === "PAGO"
      ? {
          paidAt:
            (existingPagamento as { paidAt?: string } | undefined)?.paidAt ??
            new Date().toISOString(),
          refundMessage: "Pagamento confirmado automaticamente via Mercado Pago.",
        }
        : paymentStatus === "ESTORNADO"
          ? {
              ...(refundId ? { refundId } : {}),
              refundedAt:
                (existingPagamento as { refundedAt?: string } | undefined)?.refundedAt ??
                new Date().toISOString(),
              refundMessage:
                normalized === "charged_back"
                  ? "Contestação (chargeback) registrada pelo Mercado Pago."
                  : "Estorno confirmado automaticamente pelo Mercado Pago.",
            }
          : {}),
  };

  // Se houve estorno ou chargeback antes da entrega, força status CANCELADO para interromper preparo/entrega
  const shouldForceCancel =
    paymentStatus === "ESTORNADO" && row.status !== "ENTREGUE" && row.status !== "CANCELADO";

  const patchRes = await fetchWithTimeout(
    `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(externalReference)}`,
    {
      method: "PATCH",
      headers: buildSupabaseRestHeaders(sb.key, { "Content-Type": "application/json" }),
      body: JSON.stringify({
        ...(shouldForceCancel ? { status: "CANCELADO" } : {}),
        cliente: {
          ...existingCliente,
          pagamento: updatedPagamento,
        },
        updated_at: new Date().toISOString(),
      }),
    },
    8_000,
  );

  return {
    ok: patchRes.ok,
    paymentStatus,
    autoRefunded,
    ...(patchRes.ok ? {} : { reason: `patch_http_${patchRes.status}` }),
  };
}

async function verifyMercadoPagoWebhookSignature(
  request: Request,
  resourceId: string,
  secret: string,
): Promise<boolean> {
  const sigHeader = request.headers.get("x-signature") ?? "";
  const requestId = request.headers.get("x-request-id") ?? "";
  if (!sigHeader) return false;

  let ts = "";
  let v1 = "";
  for (const part of sigHeader.split(",")) {
    const [k, ...rest] = part.split("=");
    const key = (k ?? "").trim().toLowerCase();
    const val = rest.join("=").trim();
    if (key === "ts") ts = val;
    if (key === "v1") v1 = val;
  }
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;

  // Janela anti-replay (5 minutos)
  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum)) return false;
  const tsSec = tsNum > 1e12 ? Math.floor(tsNum / 1000) : tsNum;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsSec) > WEBHOOK_REPLAY_WINDOW_SEC) {
    return false;
  }

  // Formato oficial de manifesto do Mercado Pago (omite request-id se o header não vier)
  const manifest = requestId
    ? `id:${resourceId.toLowerCase()};request-id:${requestId};ts:${ts};`
    : `id:${resourceId.toLowerCase()};ts:${ts};`;
  const expected = await hmacSha256Hex(secret, manifest);
  return timingSafeEqualStrings(v1.toLowerCase(), expected.toLowerCase());
}

async function handleWebhook(request: Request, env: EnvLike): Promise<Response> {
  if (!checkRateLimit(request, "webhook", env)) {
    return jsonResponse({ received: false, error: "Rate limit excedido." }, 429);
  }
  const accessToken = readServerEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ received: true, skipped: "no_token" });
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader && Number(contentLengthHeader) > MAX_JSON_BODY_BYTES) {
    return jsonResponse({ received: false, error: "Payload excede o limite permitido." }, 413);
  }

  const url = new URL(request.url);
  let body: {
    type?: string;
    topic?: string;
    action?: string;
    data?: { id?: string | number };
    id?: string | number;
  } = {};
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_JSON_BODY_BYTES) {
      return jsonResponse({ received: false, error: "Payload excede o limite permitido." }, 413);
    }
    if (rawText.trim()) {
      body = JSON.parse(rawText) as typeof body;
    }
  } catch {
    body = {};
  }

  const resourceId = String(
    body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? body.id ?? "",
  ).trim();
  const topic = (
    body.type ??
    body.topic ??
    url.searchParams.get("type") ??
    url.searchParams.get("topic") ??
    ""
  ).toLowerCase();

  if (!resourceId) {
    return jsonResponse({ received: true });
  }

  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(resourceId)) {
    return jsonResponse({ received: true });
  }

  // Ignora tópicos não suportados (ex.: merchant_order) para evitar 404 desnecessário
  if (topic && topic !== "payment" && topic !== "order" && topic !== "orders") {
    return jsonResponse({ received: true, ignoredTopic: topic });
  }

  const webhookSecret = readServerEnv(env, "MP_WEBHOOK_SECRET");
  if (webhookSecret) {
    const validSig = await verifyMercadoPagoWebhookSignature(request, resourceId, webhookSecret);
    if (!validSig) {
      return jsonResponse({ ok: false, error: "Assinatura do webhook inválida." }, 401);
    }
  } else if (!warnedMissingWebhookSecret) {
    warnedMissingWebhookSecret = true;
    console.warn("[MP Webhook] MP_WEBHOOK_SECRET não configurado; operando somente com validação ativa na API MP.");
  }

  try {
    const isPaymentTopic = (topic === "payment" || !topic) && /^\d+$/.test(resourceId);
    const lookupUrl = isPaymentTopic
      ? `https://api.mercadopago.com/v1/payments/${encodeURIComponent(resourceId)}`
      : `https://api.mercadopago.com/v1/orders/${encodeURIComponent(resourceId)}`;

    const mpRes = await fetchWithTimeout(
      lookupUrl,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      8_000,
    );
    if (!mpRes.ok) {
      if (mpRes.status >= 500 || mpRes.status === 429) {
        return jsonResponse({ received: false, retry: true }, 503);
      }
      return jsonResponse({ received: true });
    }
    const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse;
    const extRef = (mpData.external_reference ?? "").trim();
    const status = (mpData.status ?? mpData.transactions?.payments?.[0]?.status ?? "").trim();
    const normalizedStatus = status.toLowerCase();
    // Ignora eventos intermediários (payment.created ainda pending/in_process) para evitar DB hits e 503 falsos
    if (
      normalizedStatus === "pending" ||
      normalizedStatus === "in_process" ||
      normalizedStatus === "authorized"
    ) {
      return jsonResponse({ received: true, status: normalizedStatus });
    }
    const txAmount =
      typeof mpData.transaction_amount === "number"
        ? mpData.transaction_amount
        : mpData.transactions?.payments?.[0]?.amount;
    if (extRef && status) {
      const syncRes = await syncOrderPaymentToSupabase(
        env,
        extRef,
        String(mpData.id ?? resourceId),
        status,
        txAmount,
      );
      // Falha transitória: responde 503 para o Mercado Pago reenviar o webhook (não perder pagamento)
      if (
        !syncRes.ok &&
        syncRes.reason !== "amount_mismatch" &&
        syncRes.reason !== "payment_id_mismatch" &&
        syncRes.reason !== "not_configured"
      ) {
        return jsonResponse({ received: false, retry: true }, 503);
      }
    }
  } catch (err) {
    console.error("[MP Webhook]", err);
    return jsonResponse({ received: false, retry: true }, 503);
  }

  return jsonResponse({ received: true });
}

type CreatePixBody = z.infer<typeof createPixSchema>;

interface MercadoPagoPaymentResponse {
  id?: string | number;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  date_of_expiration?: string;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
  message?: string;
  cause?: Array<{ description?: string; code?: string }>;
}

async function handleCreatePix(request: Request, env: EnvLike): Promise<Response> {
  if (!validateSameOrigin(request, env)) {
    return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
  }
  if (!checkRateLimit(request, "create-pix", env)) {
    return jsonResponse(
      { ok: false, error: "Muitas tentativas de gerar Pix. Aguarde 1 minuto." },
      429,
    );
  }
  const accessToken = readServerEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse(
      { ok: false, error: "Gateway de pagamento não configurado no servidor." },
      500,
    );
  }

  const rawBody = await readSafeJsonBody(request);
  if (!rawBody.ok) return rawBody.response;

  const parsed = createPixSchema.safeParse(rawBody.data);
  if (!parsed.success) {
    return jsonResponse({ ok: false, error: "Valor do Pix inválido." }, 400);
  }
  const body: CreatePixBody = parsed.data;

  const amount = Number(body.amount);
  const orderId =
    (body.orderId ?? `ped-${Date.now()}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64) || `ped-${Date.now()}`;
  if (!Number.isFinite(amount) || amount < 0.5 || amount > 50000) {
    return jsonResponse({ ok: false, error: "Valor do Pix inválido." }, 400);
  }

  const minTotalPix = await computeMinimumCartTotal(env, body.items);
  if (minTotalPix === "unknown_product" || (minTotalPix !== null && amount + 0.02 < minTotalPix)) {
    return jsonResponse(
      { ok: false, error: "Valor do pedido não confere com os itens do carrinho." },
      400,
    );
  }

  const payerEmail = resolveSafePayerEmail(body.payerEmail, body.customerUid, orderId);
  const firstName = (body.payerName ?? "").trim().split(/\s+/)[0] || "Cliente";
  const identification = resolveSafeIdentification(
    body.identificationType,
    body.identificationNumber,
  );
  const notificationUrl = resolveNotificationUrl(request, env);
  const expiresAt = formatMpExpirationBrt(30 * 60 * 1000);

  const mpPayload: Record<string, unknown> = {
    transaction_amount: Math.round(amount * 100) / 100,
    description: (body.description ?? `Pedido ${body.orderCode ?? orderId} - Adega da Vila`).slice(
      0,
      200,
    ),
    payment_method_id: "pix",
    external_reference: orderId,
    date_of_expiration: expiresAt,
    ...(notificationUrl ? { notification_url: notificationUrl } : {}),
    payer: {
      email: payerEmail,
      first_name: firstName,
      ...(identification ? { identification } : {}),
    },
  };

  const mpRes = await fetchWithTimeout("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `pix-${orderId}`,
    },
    body: JSON.stringify(mpPayload),
  });

  const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoPaymentResponse;
  if (!mpRes.ok || !mpData.id) {
    console.error("[MP create-pix] Erro HTTP", mpRes.status);
    return jsonResponse(
      { ok: false, error: "Não foi possível gerar o Pix no Mercado Pago. Tente novamente." },
      502,
    );
  }

  const txData = mpData.point_of_interaction?.transaction_data;
  const qrCode = txData?.qr_code ?? "";
  if (!qrCode) {
    return jsonResponse(
      { ok: false, error: "Mercado Pago não retornou o código Pix Copia e Cola." },
      502,
    );
  }

  const normalizedStatus = (mpData.status ?? "pending").toLowerCase();
  if (
    normalizedStatus === "rejected" ||
    normalizedStatus === "cancelled" ||
    normalizedStatus === "failed"
  ) {
    return jsonResponse(
      { ok: false, error: "Não foi possível gerar o Pix no Mercado Pago. Tente novamente." },
      502,
    );
  }
  const paid = normalizedStatus === "approved" || normalizedStatus === "processed";
  const mpPaymentId = String(mpData.id);
  const refundToken = await createRefundToken(env, orderId, mpPaymentId);
  const refundCookie = await buildCustomerRefundSetCookie(request, env, orderId, mpPaymentId);
  const { setCookieHeader: uidCookie } = await resolveAuthoritativeCustomerUid(
    request,
    env,
    body.customerUid,
  );

  return jsonResponse(
    {
      ok: true,
      paid,
      mpPaymentId,
      status: normalizedStatus,
      statusDetail: mpData.status_detail ?? "",
      qrCode,
      qrCodeBase64: txData?.qr_code_base64 ?? "",
      ticketUrl: txData?.ticket_url ?? "",
      expiresAt: mpData.date_of_expiration ?? expiresAt,
      refundToken,
    },
    200,
    undefined,
    [refundCookie, ...(uidCookie ? [uidCookie] : [])],
  );
}

async function handlePaymentStatus(request: Request, env: EnvLike): Promise<Response> {
  if (!validateSameOrigin(request, env)) {
    return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
  }
  if (!checkRateLimit(request, "payment-status", env)) {
    return jsonResponse(
      { ok: false, error: "Muitas consultas seguidas. Aguarde alguns segundos." },
      429,
    );
  }
  const accessToken = readServerEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ ok: false, error: "Gateway de pagamento não configurado." }, 500);
  }

  const url = new URL(request.url);
  const paymentId = (url.searchParams.get("paymentId") ?? "").trim();
  const requestedOrderId = (url.searchParams.get("orderId") ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);

  if (!paymentId || !/^[a-zA-Z0-9_-]{2,64}$/.test(paymentId)) {
    return jsonResponse({ ok: false, error: "paymentId obrigatório." }, 400);
  }

  // Impede enumeração cega de paymentIds sequenciais: exige orderId vinculado ou sessão da equipe
  if (!requestedOrderId) {
    const staffSession = await verifyStaffSession(request, env);
    if (!staffSession) {
      return jsonResponse({ ok: false, error: "orderId obrigatório para consultar pagamento." }, 400);
    }
  }

  const isOrderApi = paymentId.toUpperCase().startsWith("ORD");
  const lookupUrl = isOrderApi
    ? `https://api.mercadopago.com/v1/orders/${encodeURIComponent(paymentId)}`
    : `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`;

  const mpRes = await fetchWithTimeout(
    lookupUrl,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    8_000,
  );

  if (!mpRes.ok) {
    return jsonResponse(
      { ok: false, error: "Não foi possível consultar o status do pagamento no momento." },
      502,
    );
  }

  const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse & {
    status_detail?: string;
  };
  const externalRef = (mpData.external_reference ?? "").trim();

  // Anti-Payment-Hijacking: NUNCA aceitar orderId da query se o pagamento não tiver external_reference
  // ou se divergir de external_reference do MP
  if (requestedOrderId && (!externalRef || requestedOrderId !== externalRef)) {
    return jsonResponse(
      { ok: false, error: "Pagamento não pertence ao pedido informado." },
      403,
    );
  }

  const rawStatus = (
    mpData.status ??
    mpData.transactions?.payments?.[0]?.status ??
    "pending"
  ).toLowerCase();
  const statusDetail =
    mpData.transactions?.payments?.[0]?.status_detail ?? mpData.status_detail ?? "";
  const txAmount =
    typeof mpData.transaction_amount === "number"
      ? mpData.transaction_amount
      : mpData.transactions?.payments?.[0]?.amount;

  const paid = rawStatus === "approved" || rawStatus === "processed";
  const failed =
    rawStatus === "rejected" ||
    rawStatus === "cancelled" ||
    rawStatus === "expired" ||
    rawStatus === "failed";

  let amountMismatch = false;
  let autoRefundedOrCancelled = false;
  let syncedToDb: boolean | undefined;
  let syncReason: string | undefined;
  if (externalRef && (paid || rawStatus === "refunded" || rawStatus === "charged_back")) {
    try {
      const syncRes = await syncOrderPaymentToSupabase(
        env,
        externalRef,
        String(mpData.id ?? paymentId),
        rawStatus,
        txAmount,
      );
      syncedToDb = syncRes.ok;
      if (!syncRes.ok && syncRes.reason) {
        syncReason = syncRes.reason;
      }
      if (syncRes.reason === "amount_mismatch") {
        amountMismatch = true;
      }
      if (syncRes.autoRefunded || syncRes.paymentStatus === "ESTORNADO") {
        autoRefundedOrCancelled = true;
      }
    } catch {
      syncedToDb = false;
      syncReason = "db_network_error";
    }
  }

  if (amountMismatch) {
    return jsonResponse(
      { ok: false, paid: false, syncedToDb: false, error: "Valor pago diverge do valor do pedido." },
      409,
    );
  }

  if (autoRefundedOrCancelled) {
    return jsonResponse({
      ok: true,
      paid: false,
      failed: true,
      refunded: true,
      status: "refunded",
      statusDetail,
      mpPaymentId: String(mpData.id ?? paymentId),
      ...(syncedToDb !== undefined ? { syncedToDb } : {}),
      ...(syncReason ? { syncReason } : {}),
    });
  }

  return jsonResponse({
    ok: true,
    paid,
    failed,
    status: rawStatus,
    statusDetail,
    mpPaymentId: String(mpData.id ?? paymentId),
    ...(syncedToDb !== undefined ? { syncedToDb } : {}),
    ...(syncReason ? { syncReason } : {}),
  });
}

export async function handleMercadoPagoApi(request: Request, env: EnvLike): Promise<Response> {
  try {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/mercadopago/health" && request.method === "GET") {
      return jsonResponse({
        ok: true,
        configured: Boolean(readServerEnv(env, "MP_ACCESS_TOKEN")),
      });
    }

    if (path === "/api/mercadopago/create-order" && request.method === "POST") {
      return await handleCreateOrder(request, env);
    }

    if (path === "/api/mercadopago/create-pix" && request.method === "POST") {
      return await handleCreatePix(request, env);
    }

    if (path === "/api/mercadopago/payment-status" && request.method === "GET") {
      return await handlePaymentStatus(request, env);
    }

    if (path === "/api/mercadopago/refund" && request.method === "POST") {
      return await handleRefund(request, env);
    }

    if (path === "/api/mercadopago/webhook" && request.method === "POST") {
      return await handleWebhook(request, env);
    }

    return jsonResponse({ ok: false, error: "Endpoint não encontrado." }, 404);
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "AbortError";
    console.error("[MP API]", error);
    return jsonResponse(
      {
        ok: false,
        error: isTimeout
          ? "Tempo esgotado ao comunicar com o Mercado Pago. Tente novamente."
          : "Erro interno ao processar a solicitação de pagamento.",
      },
      isTimeout ? 504 : 502,
    );
  }
}
