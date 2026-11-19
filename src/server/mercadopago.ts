import { z } from "zod";

type EnvLike = Record<string, unknown> | undefined;

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_WRITE_REQ = 25;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(request: Request, bucketSuffix: string): boolean {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "anon";
  const key = `${ip}:${bucketSuffix}`;
  const now = Date.now();
  const entry = rateLimitBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (rateLimitBuckets.size > 1000) {
      for (const [k, v] of rateLimitBuckets) {
        if (now >= v.resetAt) rateLimitBuckets.delete(k);
      }
    }
    return true;
  }
  entry.count += 1;
  return entry.count <= RATE_LIMIT_MAX_WRITE_REQ;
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

const createOrderSchema = z.object({
  orderId: z.string().max(80).optional(),
  orderCode: z.string().max(32).optional(),
  amount: z.number().min(0.5).max(50000),
  description: z.string().max(240).optional(),
  token: z.string().min(6).max(256),
  paymentMethodId: z.string().min(2).max(64),
  paymentTypeId: z.string().max(64).optional(),
  installments: z.number().int().min(1).max(12).optional(),
  issuerId: z.string().max(64).optional(),
  payerName: z.string().max(120).optional(),
  payerEmail: z.string().max(160).optional(),
  identificationType: z.string().max(24).optional(),
  identificationNumber: z.string().max(32).optional(),
});

const createPixSchema = z.object({
  orderId: z.string().max(80).optional(),
  orderCode: z.string().max(32).optional(),
  amount: z.number().min(0.5).max(50000),
  description: z.string().max(240).optional(),
  payerName: z.string().max(120).optional(),
  payerEmail: z.string().max(160).optional(),
  identificationType: z.string().max(24).optional(),
  identificationNumber: z.string().max(32).optional(),
});

const refundSchema = z.object({
  paymentId: z.string().min(2).max(120),
  orderId: z.string().max(80).optional(),
  reason: z.string().max(240).optional(),
});

function readEnv(env: EnvLike, key: string): string {
  const fromBinding = env && typeof env[key] === "string" ? (env[key] as string) : "";
  if (fromBinding) return fromBinding.trim();
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return (process.env[key] ?? "").trim();
  }
  return "";
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

type CreateOrderBody = z.infer<typeof createOrderSchema>;

interface MercadoPagoOrderResponse {
  id?: string | number;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  transactions?: {
    payments?: Array<{
      id?: string | number;
      status?: string;
      status_detail?: string;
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

async function handleCreateOrder(request: Request, env: EnvLike): Promise<Response> {
  if (!checkRateLimit(request, "create-order")) {
    return jsonResponse(
      { ok: false, error: "Muitas tentativas seguidas. Aguarde 1 minuto e tente novamente." },
      429,
    );
  }
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse(
      { ok: false, error: "MP_ACCESS_TOKEN não configurado no servidor." },
      500,
    );
  }

  let body: CreateOrderBody;
  try {
    const raw = await request.json();
    const parsed = createOrderSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonResponse(
        { ok: false, error: "Dados de pagamento incompletos ou valor inválido." },
        400,
      );
    }
    body = parsed.data;
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
  }

  const amount = Number(body.amount);
  const token = (body.token ?? "").trim();
  const paymentMethodId = (body.paymentMethodId ?? "").trim();
  const paymentTypeId = (body.paymentTypeId ?? "credit_card").trim() || "credit_card";
  const orderId = (body.orderId ?? `ped-${Date.now()}`)
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64) || `ped-${Date.now()}`;

  if (!Number.isFinite(amount) || amount < 0.5 || amount > 50000 || !token || !paymentMethodId) {
    return jsonResponse(
      { ok: false, error: "Dados de pagamento incompletos ou valor inválido." },
      400,
    );
  }

  const payerEmail = (body.payerEmail ?? "").trim() || "cliente@adegadavila19.com.br";
  const nameParts = (body.payerName ?? "").trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || "";
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";
  const idNumber = (body.identificationNumber ?? "").replace(/\D/g, "");
  const idType = (body.identificationType ?? "CPF").trim() || "CPF";
  const parsedIssuerId = Number(body.issuerId);

  const origin = new URL(request.url).origin;
  const isPublicHttps = origin.startsWith("https://") && !origin.includes("localhost");

  const mpPayload: Record<string, unknown> = {
    transaction_amount: Number(amount.toFixed(2)),
    token,
    description: (body.description ?? `Pedido ${body.orderCode ?? orderId} - Adega da Vila`).slice(
      0,
      200,
    ),
    installments:
      paymentTypeId === "debit_card"
        ? 1
        : Math.max(1, Math.min(12, Number(body.installments) || 1)),
    payment_method_id: paymentMethodId,
    ...(Number.isFinite(parsedIssuerId) && parsedIssuerId > 0 ? { issuer_id: parsedIssuerId } : {}),
    external_reference: orderId,
    statement_descriptor: "ADEGA DA VILA",
    ...(isPublicHttps ? { notification_url: `${origin}/api/mercadopago/webhook` } : {}),
    payer: {
      email: payerEmail,
      ...(firstName ? { first_name: firstName } : {}),
      ...(lastName ? { last_name: lastName } : {}),
      ...(idNumber
        ? {
            identification: {
              type: idType,
              number: idNumber,
            },
          }
        : {}),
    },
  };

  const mpRes = await fetchWithTimeout("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": createIdempotencyKey(),
    },
    body: JSON.stringify(mpPayload),
  });

  let mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse;

  if (!mpRes.ok || !mpData.id) {
    const firstErr =
      mpData.cause?.[0]?.description ||
      mpData.errors?.[0]?.message ||
      mpData.message ||
      `HTTP ${mpRes.status}`;
    return jsonResponse(
      {
        ok: false,
        error: firstErr,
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

  return jsonResponse({
    ok: true,
    approved,
    mpOrderId: paymentId,
    mpPaymentId: paymentId,
    status: paymentStatus || "in_process",
    statusDetail,
  });
}

async function handleRefund(request: Request, env: EnvLike): Promise<Response> {
  if (!checkRateLimit(request, "refund")) {
    return jsonResponse(
      { ok: false, error: "Limite de requisições excedido. Aguarde 1 minuto." },
      429,
    );
  }
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ ok: false, error: "MP_ACCESS_TOKEN não configurado." }, 500);
  }

  let body: z.infer<typeof refundSchema>;
  try {
    const raw = await request.json();
    const parsed = refundSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonResponse({ ok: false, error: "paymentId obrigatório e válido." }, 400);
    }
    body = parsed.data;
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
  }

  const externalId = (body.paymentId ?? "").trim();
  if (!externalId || !/^[a-zA-Z0-9_-]+$/.test(externalId)) {
    return jsonResponse({ ok: false, error: "paymentId obrigatório." }, 400);
  }

  // Orders API usa IDs prefixados com ORD... (ou fallback para /v1/payments/{id}/refunds se numérico)
  const isLegacyNumericPayment = /^\d+$/.test(externalId);
  const endpoint = isLegacyNumericPayment
    ? `https://api.mercadopago.com/v1/payments/${encodeURIComponent(externalId)}/refunds`
    : `https://api.mercadopago.com/v1/orders/${encodeURIComponent(externalId)}/refund`;

  const mpRes = await fetchWithTimeout(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": createIdempotencyKey(),
    },
    body: JSON.stringify({}),
  });

  const data = (await mpRes.json().catch(() => ({}))) as {
    id?: string | number;
    status?: string;
    message?: string;
    errors?: Array<{ message?: string }>;
  };

  if (!mpRes.ok) {
    const errMsg = data.errors?.[0]?.message || data.message || `HTTP ${mpRes.status}`;
    return jsonResponse({ ok: false, error: errMsg }, 502);
  }

  return jsonResponse({
    ok: true,
    refundId: data.id ? String(data.id) : undefined,
    status: data.status ?? "refunded",
  });
}

async function syncOrderPaymentToSupabase(
  env: EnvLike,
  externalReference: string,
  mpOrderId: string,
  mpStatus: string,
): Promise<void> {
  const supabaseUrl = readEnv(env, "VITE_SUPABASE_URL");
  const supabaseKey = readEnv(env, "VITE_SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseKey || !externalReference) return;

  const normalized = mpStatus.toLowerCase();
  let paymentStatus: "PAGO" | "ESTORNADO" | "PENDENTE" = "PENDENTE";
  if (normalized === "processed" || normalized === "approved") {
    paymentStatus = "PAGO";
  } else if (normalized === "refunded" || normalized === "cancelled") {
    paymentStatus = "ESTORNADO";
  }

  const selectUrl = `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(externalReference)}&select=id,cliente`;
  const existingRes = await fetch(selectUrl, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
    },
  });
  if (!existingRes.ok) return;

  const rows = (await existingRes.json().catch(() => [])) as Array<{
    id?: string;
    cliente?: Record<string, unknown>;
  }>;
  const row = rows[0];
  if (!row) return;

  const existingCliente = (row.cliente ?? {}) as Record<string, unknown>;
  const existingPagamento = (existingCliente["pagamento"] ?? {}) as Record<string, unknown>;

  const updatedPagamento = {
    ...existingPagamento,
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
      : {}),
  };

  await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(externalReference)}`, {
    method: "PATCH",
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      cliente: {
        ...existingCliente,
        pagamento: updatedPagamento,
      },
      updated_at: new Date().toISOString(),
    }),
  });
}

async function handleWebhook(request: Request, env: EnvLike): Promise<Response> {
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ received: true, skipped: "no_token" });
  }

  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as {
    type?: string;
    topic?: string;
    action?: string;
    data?: { id?: string | number };
    id?: string | number;
  };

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

  try {
    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(resourceId)) {
      return jsonResponse({ received: true });
    }
    const isPaymentTopic = (topic === "payment" || !topic) && /^\d+$/.test(resourceId);
    const lookupUrl = isPaymentTopic
      ? `https://api.mercadopago.com/v1/payments/${encodeURIComponent(resourceId)}`
      : `https://api.mercadopago.com/v1/orders/${encodeURIComponent(resourceId)}`;

    const mpRes = await fetchWithTimeout(
      lookupUrl,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      10_000,
    );
    if (mpRes.ok) {
      const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse;
      const extRef = (mpData.external_reference ?? "").trim();
      const status = mpData.status ?? mpData.transactions?.payments?.[0]?.status ?? "";
      if (extRef && status) {
        await syncOrderPaymentToSupabase(env, extRef, String(mpData.id ?? resourceId), status);
      }
    }
  } catch (err) {
    console.error("[MP Webhook]", err);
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
  if (!checkRateLimit(request, "create-pix")) {
    return jsonResponse(
      { ok: false, error: "Muitas tentativas de gerar Pix. Aguarde 1 minuto." },
      429,
    );
  }
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse(
      { ok: false, error: "MP_ACCESS_TOKEN não configurado no servidor." },
      500,
    );
  }

  let body: CreatePixBody;
  try {
    const raw = await request.json();
    const parsed = createPixSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonResponse({ ok: false, error: "Valor do Pix inválido." }, 400);
    }
    body = parsed.data;
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
  }

  const amount = Number(body.amount);
  const orderId =
    (body.orderId ?? `ped-${Date.now()}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64) || `ped-${Date.now()}`;
  if (!Number.isFinite(amount) || amount < 0.5 || amount > 50000) {
    return jsonResponse({ ok: false, error: "Valor do Pix inválido." }, 400);
  }

  const payerEmail = (body.payerEmail ?? "").trim() || "cliente@adegadavila19.com.br";
  const firstName = (body.payerName ?? "").trim().split(/\s+/)[0] || "Cliente";
  const idNumber = (body.identificationNumber ?? "").replace(/\D/g, "");
  const idType = (body.identificationType ?? "CPF").trim() || "CPF";

  const origin = new URL(request.url).origin;
  const isPublicHttps = origin.startsWith("https://") && !origin.includes("localhost");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const mpPayload: Record<string, unknown> = {
    transaction_amount: Number(amount.toFixed(2)),
    description: (body.description ?? `Pedido ${body.orderCode ?? orderId} - Adega da Vila`).slice(
      0,
      200,
    ),
    payment_method_id: "pix",
    external_reference: orderId,
    date_of_expiration: expiresAt,
    ...(isPublicHttps ? { notification_url: `${origin}/api/mercadopago/webhook` } : {}),
    payer: {
      email: payerEmail,
      first_name: firstName,
      ...(idNumber
        ? {
            identification: {
              type: idType,
              number: idNumber,
            },
          }
        : {}),
    },
  };

  const mpRes = await fetchWithTimeout("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": createIdempotencyKey(),
    },
    body: JSON.stringify(mpPayload),
  });

  const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoPaymentResponse;
  if (!mpRes.ok || !mpData.id) {
    const firstErr =
      mpData.cause?.[0]?.description || mpData.message || `HTTP ${mpRes.status}`;
    return jsonResponse({ ok: false, error: firstErr }, 502);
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

  return jsonResponse({
    ok: true,
    paid,
    mpPaymentId: String(mpData.id),
    status: normalizedStatus,
    statusDetail: mpData.status_detail ?? "",
    qrCode,
    qrCodeBase64: txData?.qr_code_base64 ?? "",
    ticketUrl: txData?.ticket_url ?? "",
    expiresAt: mpData.date_of_expiration ?? expiresAt,
  });
}

async function handlePaymentStatus(request: Request, env: EnvLike): Promise<Response> {
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ ok: false, error: "MP_ACCESS_TOKEN não configurado." }, 500);
  }

  const url = new URL(request.url);
  const paymentId = (url.searchParams.get("paymentId") ?? "").trim();
  const orderId = (url.searchParams.get("orderId") ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);

  if (!paymentId || !/^[a-zA-Z0-9_-]{2,64}$/.test(paymentId)) {
    return jsonResponse({ ok: false, error: "paymentId obrigatório." }, 400);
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
    10_000,
  );

  if (!mpRes.ok) {
    return jsonResponse({ ok: false, error: `Erro ao consultar Mercado Pago (HTTP ${mpRes.status}).` }, 502);
  }

  const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse & {
    status_detail?: string;
  };
  const rawStatus = (
    mpData.status ??
    mpData.transactions?.payments?.[0]?.status ??
    "pending"
  ).toLowerCase();
  const statusDetail =
    mpData.transactions?.payments?.[0]?.status_detail ?? mpData.status_detail ?? "";

  const paid = rawStatus === "approved" || rawStatus === "processed";
  const failed =
    rawStatus === "rejected" ||
    rawStatus === "cancelled" ||
    rawStatus === "expired" ||
    rawStatus === "failed";

  const resolvedOrderId = orderId || (mpData.external_reference ?? "").trim();
  if (resolvedOrderId && (paid || rawStatus === "refunded" || rawStatus === "cancelled")) {
    await syncOrderPaymentToSupabase(
      env,
      resolvedOrderId,
      String(mpData.id ?? paymentId),
      rawStatus,
    );
  }

  return jsonResponse({
    ok: true,
    paid,
    failed,
    status: rawStatus,
    statusDetail,
    mpPaymentId: String(mpData.id ?? paymentId),
  });
}

export async function handleMercadoPagoApi(request: Request, env: EnvLike): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/api/mercadopago/health" && request.method === "GET") {
    return jsonResponse({ ok: true, configured: Boolean(readEnv(env, "MP_ACCESS_TOKEN")) });
  }

  if (path === "/api/mercadopago/create-order" && request.method === "POST") {
    return handleCreateOrder(request, env);
  }

  if (path === "/api/mercadopago/create-pix" && request.method === "POST") {
    return handleCreatePix(request, env);
  }

  if (path === "/api/mercadopago/payment-status" && request.method === "GET") {
    return handlePaymentStatus(request, env);
  }

  if (path === "/api/mercadopago/refund" && request.method === "POST") {
    return handleRefund(request, env);
  }

  if (path === "/api/mercadopago/webhook" && request.method === "POST") {
    return handleWebhook(request, env);
  }

  return jsonResponse({ ok: false, error: "Endpoint não encontrado." }, 404);
}
