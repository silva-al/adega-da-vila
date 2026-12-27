import { z } from "zod";
import {
  CUSTOMER_REFUND_COOKIE_NAME,
  getTrustedClientIp,
  hasCustomerRefundCookie,
  isAnyStaffAuthConfigured,
  isRoleAuthConfigured,
  parseCookies,
  readServerEnv,
  resolveAuthoritativeCustomerUid,
  sessionHasRoleAccess,
  validateSameOrigin,
  verifyCustomerUidCookie,
  verifyStaffSession,
  type StaffRole,
  type StaffSession,
} from "./auth";

type EnvLike = Record<string, unknown> | undefined;

const MAX_ORDER_BODY_BYTES = 64 * 1024;
const MAX_CATALOG_BODY_BYTES = 4_200_000;
const ORDER_CREATE_RATE_LIMIT_WINDOW_MS = 60_000;
const ORDER_CREATE_RATE_LIMIT_MAX = 30;
const orderCreateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkOrderCreateRateLimit(request: Request, env?: EnvLike): boolean {
  const key = `${getTrustedClientIp(request, env)}:orders-create`;
  const now = Date.now();
  const entry = orderCreateBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    if (orderCreateBuckets.size > 1000) {
      for (const [k, v] of orderCreateBuckets) {
        if (now >= v.resetAt) orderCreateBuckets.delete(k);
      }
    }
    orderCreateBuckets.set(key, { count: 1, resetAt: now + ORDER_CREATE_RATE_LIMIT_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= ORDER_CREATE_RATE_LIMIT_MAX;
}

export function resetDataRateLimitForTests() {
  orderCreateBuckets.clear();
}

function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() =>
    clearTimeout(timer),
  );
}

const ORDER_STATUS_VALUES = [
  "PENDENTE",
  "PREPARANDO",
  "EM_ROTA",
  "PROXIMO_500M",
  "ENTREGUE",
  "CANCELADO",
] as const;

const OrderStatusSchema = z.enum(ORDER_STATUS_VALUES);

const ORDER_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/;

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

function getSupabaseServerConfig(
  env: EnvLike,
): { url: string; key: string; usingServiceRole: boolean } | null {
  const url = readServerEnv(env, "VITE_SUPABASE_URL");
  const serviceKey =
    readServerEnv(env, "SUPABASE_SERVICE_ROLE_KEY") ||
    readServerEnv(env, "SUPABASE_SECRET_KEY");
  const anonKey = readServerEnv(env, "VITE_SUPABASE_ANON_KEY");
  const key = serviceKey || anonKey;
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key, usingServiceRole: Boolean(serviceKey) };
}

function supabaseHeaders(key: string, extra?: Record<string, string>): Record<string, string> {
  const isModernOpaqueKey = key.startsWith("sb_secret_") || key.startsWith("sb_publishable_");
  return {
    apikey: key,
    ...(isModernOpaqueKey ? {} : { Authorization: `Bearer ${key}` }),
    "Content-Type": "application/json",
    ...extra,
  };
}

async function readJsonBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return {
      ok: false,
      response: jsonResponse(
        { ok: false, error: "Content-Type application/json obrigatório." },
        415,
      ),
    };
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: "Payload excede o tamanho máximo." }, 413),
    };
  }

  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > maxBytes) {
      return {
        ok: false,
        response: jsonResponse({ ok: false, error: "Payload excede o tamanho máximo." }, 413),
      };
    }
    return { ok: true, data: JSON.parse(raw) as unknown };
  } catch {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: "JSON inválido." }, 400),
    };
  }
}

function isSafeImageInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|avif|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !trimmed.includes("..");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeVolumeMeta(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || !trimmed.startsWith("{")) return true;
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
    if (parsed["comboPrice"] !== undefined && parsed["comboPrice"] !== null) {
      const cp = parsed["comboPrice"];
      if (typeof cp !== "number" || !Number.isFinite(cp) || cp <= 0 || cp > 100_000) {
        return false;
      }
    }
    const optionKeys = ["ginFlavors", "comboBalyOptions", "comboIceOptions"] as const;
    for (const key of optionKeys) {
      const list = parsed[key];
      if (list === undefined) continue;
      if (!Array.isArray(list)) return false;
      for (const item of list) {
        if (!item || typeof item !== "object") return false;
        const img = (item as Record<string, unknown>)["image"];
        if (typeof img === "string" && img.trim() && !isSafeImageInput(img)) {
          return false;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

function roundMoneyCents(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatSupabaseError(
  status: number,
  rawBody: string,
  usingServiceRole: boolean,
): { code?: string; message: string } {
  let code: string | undefined;
  let message = rawBody.trim() || `HTTP ${status}`;
  try {
    const parsed = JSON.parse(rawBody) as { code?: unknown; message?: unknown; hint?: unknown };
    if (typeof parsed.code === "string") code = parsed.code;
    if (typeof parsed.message === "string" && parsed.message.trim()) {
      message = parsed.message.trim();
    }
  } catch {
    // keep raw message
  }

  if (
    !usingServiceRole &&
    (code === "42501" || status === 401 || status === 403 || /row-level security/i.test(message))
  ) {
    return {
      ...(code ? { code } : {}),
      message:
        "Permissão bloqueada pelo RLS do Supabase. Configure SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente da Vercel.",
    };
  }
  return { ...(code ? { code } : {}), message };
}

async function authorizeStaff(
  request: Request,
  env: EnvLike,
  requiredRole: StaffRole | "any",
): Promise<{ ok: true; session: StaffSession | null } | { ok: false; response: Response }> {
  const authRequired =
    requiredRole === "any"
      ? isAnyStaffAuthConfigured(env)
      : isRoleAuthConfigured(env, requiredRole);
  const session = await verifyStaffSession(request, env);
  if (!authRequired) {
    return { ok: true, session };
  }
  if (!session) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: "Autenticação de equipe obrigatória." }, 401),
    };
  }
  if (requiredRole !== "any" && !sessionHasRoleAccess(session, requiredRole)) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: "Permissão insuficiente para esta operação." }, 403),
    };
  }
  return { ok: true, session };
}

const CatalogUpsertSchema = z.object({
  productId: z.number().int().min(0).max(1_000_000),
  name: z.string().max(240).nullable().optional(),
  price: z.number().finite().positive().max(100_000).nullable().optional(),
  image: z
    .string()
    .max(2_500_000)
    .refine(isSafeImageInput, "URL ou data URL de imagem inválida.")
    .nullable()
    .optional(),
  volume: z
    .string()
    .max(4_000_000)
    .refine(isSafeVolumeMeta, "Metadados de volume/sabores inválidos.")
    .nullable()
    .optional(),
  available: z.boolean().optional(),
});

const CatalogDeleteSchema = z.union([
  z.object({ resetAll: z.literal(true) }),
  z.object({ productId: z.number().int().min(0).max(1_000_000) }),
]);

const OrderItemSchema = z.object({
  productId: z.number().int().min(0).max(1_000_000),
  name: z.string().min(1).max(240),
  price: z.number().finite().min(0).max(100_000),
  qty: z.number().int().min(1).max(500),
  emoji: z.string().max(32).optional(),
  image: z.string().max(1024).optional(),
});

const OrderCreateSchema = z.object({
  id: z.string().regex(ORDER_ID_REGEX, "ID de pedido inválido."),
  codigo: z.string().max(32).optional(),
  metodo_pgto: z.enum([
    "PIX",
    "CARTAO_CREDITO",
    "CARTAO_DEBITO",
    "PAGAR_NA_ENTREGA",
    "WHATSAPP",
  ]),
  subtotal: z.number().finite().min(0).max(100_000),
  frete: z.number().finite().min(0).max(10_000),
  total: z.number().finite().min(0).max(110_000),
  distancia_metros: z.number().finite().min(0).max(200_000).optional(),
  criado_em: z.string().max(64).optional(),
  cliente: z.record(z.string(), z.unknown()),
  itens: z.array(OrderItemSchema).max(200),
});

const OrderDeleteSchema = z.union([
  z.object({ clearCancelled: z.literal(true) }),
  z.object({ orderId: z.string().regex(ORDER_ID_REGEX, "ID de pedido inválido.") }),
]);

const OrderUpdateSchema = z.object({
  orderId: z.string().regex(ORDER_ID_REGEX, "ID de pedido inválido."),
  mode: z
    .enum(["patch", "active_driver_gps", "reset_origin", "customer_coords", "customer_payment_meta"])
    .default("patch"),
  patch: z
    .object({
      status: OrderStatusSchema.optional(),
      distancia_metros: z.number().finite().min(0).max(200_000).optional(),
      notificado_geofence: z.boolean().optional(),
      entregador: z.record(z.string(), z.unknown()).nullable().optional(),
      cliente: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
  coords: z
    .object({
      lat: z.number().finite().min(-90).max(90),
      lng: z.number().finite().min(-180).max(180),
      localizacaoPrecisa: z.boolean(),
      accuracyMetros: z.number().finite().positive().max(50_000).optional(),
    })
    .optional(),
  paymentMeta: z
    .object({
      gateway: z.enum(["MERCADO_PAGO", "MANUAL"]).optional(),
      status: z
        .enum([
          "PENDENTE",
          "PAGO",
          "RECUSADO",
          "ESTORNO_SOLICITADO",
          "ESTORNADO",
          "FALHA_ESTORNO",
          "NAO_APLICAVEL",
        ])
        .optional(),
      externalPaymentId: z.string().max(120).optional(),
      refundId: z.string().max(120).optional(),
      refundedAt: z.string().max(64).optional(),
      refundError: z.string().max(400).optional(),
    })
    .optional(),
  fallbackFullOrder: z.record(z.string(), z.unknown()).optional(),
});

function parseSequentialOrderCode(codigo: unknown): number | null {
  if (typeof codigo !== "string") return null;
  const m = codigo.trim().match(/^#(\d+)$/);
  if (!m?.[1]) return null;
  const n = Number.parseInt(m[1], 10);
  if (!Number.isFinite(n) || n < 0 || n >= 9000) return null;
  return n;
}

function formatSequentialOrderCode(seq: number): string {
  return `#${String(Math.max(0, Math.floor(seq))).padStart(4, "0")}`;
}

function isLegacySystemDriverRow(row: { id?: unknown; codigo?: unknown }): boolean {
  return row.id === "system_driver_location" || row.codigo === "SYS-GPS";
}

function extractSafeRouteStops(
  rows: Array<{ id?: unknown; status?: unknown; cliente?: unknown }>,
): Array<{ id: string; status: "EM_ROTA" | "PROXIMO_500M"; lat: number; lng: number }> {
  const out: Array<{ id: string; status: "EM_ROTA" | "PROXIMO_500M"; lat: number; lng: number }> =
    [];
  for (const r of rows) {
    if (typeof r.id !== "string" || isLegacySystemDriverRow(r)) continue;
    if (r.status !== "EM_ROTA" && r.status !== "PROXIMO_500M") continue;
    const c = r.cliente as { lat?: unknown; lng?: unknown } | null | undefined;
    const lat = Number(c?.lat);
    const lng = Number(c?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    out.push({ id: r.id, status: r.status, lat, lng });
  }
  return out;
}

async function fetchOrderRowById(
  sb: { url: string; key: string },
  orderId: string,
): Promise<{ id: string; codigo?: string; status: string; cliente?: Record<string, unknown> } | null> {
  const res = await fetchWithTimeout(
    `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,codigo,status,cliente&limit=1`,
    { headers: supabaseHeaders(sb.key) },
    8_000,
  );
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{
    id?: unknown;
    codigo?: unknown;
    status?: unknown;
    cliente?: Record<string, unknown>;
  }>;
  const row = rows[0];
  if (!row || typeof row.id !== "string" || typeof row.status !== "string") return null;
  return {
    id: row.id,
    ...(typeof row.codigo === "string" ? { codigo: row.codigo } : {}),
    status: row.status,
    ...(row.cliente && typeof row.cliente === "object" ? { cliente: row.cliente } : {}),
  };
}

async function verifyApprovedMpPaymentForOrder(
  env: EnvLike,
  orderId: string,
  externalPaymentId: string,
  expectedTotal: number,
): Promise<boolean> {
  const accessToken = readServerEnv(env, "MP_ACCESS_TOKEN");
  const cleanId = externalPaymentId.trim();
  if (!accessToken || !/^[a-zA-Z0-9_-]{2,64}$/.test(cleanId)) return false;
  const isOrderApi = cleanId.toUpperCase().startsWith("ORD");
  const lookupUrl = isOrderApi
    ? `https://api.mercadopago.com/v1/orders/${encodeURIComponent(cleanId)}`
    : `https://api.mercadopago.com/v1/payments/${encodeURIComponent(cleanId)}`;
  try {
    const res = await fetchWithTimeout(
      lookupUrl,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      5_000,
    );
    if (!res.ok) return false;
    const mpData = (await res.json().catch(() => ({}))) as {
      status?: string;
      external_reference?: string;
      transaction_amount?: number;
      transactions?: { payments?: Array<{ status?: string; amount?: number }> };
    };
    const extRef = (mpData.external_reference ?? "").trim();
    if (!extRef || extRef !== orderId) return false;
    const status = (
      mpData.status ??
      mpData.transactions?.payments?.[0]?.status ??
      ""
    ).toLowerCase();
    if (status !== "approved" && status !== "processed") return false;
    const txAmount =
      typeof mpData.transaction_amount === "number"
        ? mpData.transaction_amount
        : mpData.transactions?.payments?.[0]?.amount;
    if (
      typeof txAmount === "number" &&
      Number.isFinite(txAmount) &&
      expectedTotal > 0 &&
      txAmount + 0.02 < expectedTotal
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function hasVerifiedRefundOwnership(
  request: Request,
  env: EnvLike,
  orderId: string,
  cliente?: Record<string, unknown>,
): Promise<boolean> {
  const pag =
    cliente?.["pagamento"] && typeof cliente["pagamento"] === "object"
      ? (cliente["pagamento"] as Record<string, unknown>)
      : null;
  const externalPaymentId =
    typeof pag?.["externalPaymentId"] === "string" ? pag["externalPaymentId"].trim() : "";
  if (!externalPaymentId) return false;
  return hasCustomerRefundCookie(request, env, orderId, externalPaymentId);
}

async function extractVerifiedRefundOrderIds(
  request: Request,
  env: EnvLike,
  candidateIds: string[],
): Promise<string[]> {
  if (candidateIds.length === 0) return [];
  const candidateSet = new Set(candidateIds);
  const raw = parseCookies(request)[CUSTOMER_REFUND_COOKIE_NAME] ?? "";
  if (!raw) return [];
  const verified: string[] = [];
  for (const entry of raw.split(",")) {
    const parts = entry.trim().split(":");
    if (parts.length !== 3) continue;
    const [entryOrderId, entryPaymentId] = parts;
    if (!entryOrderId || !entryPaymentId || !candidateSet.has(entryOrderId)) continue;
    if (await hasCustomerRefundCookie(request, env, entryOrderId, entryPaymentId)) {
      verified.push(entryOrderId);
    }
  }
  return verified;
}

async function handleCatalogApi(request: Request, env: EnvLike, path: string): Promise<Response> {
  if (path !== "/api/catalog/overrides") {
    return jsonResponse({ ok: false, error: "Endpoint de catálogo não encontrado." }, 404);
  }
  if (!validateSameOrigin(request, env)) {
    return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
  }

  const auth = await authorizeStaff(request, env, "admin");
  if (!auth.ok) return auth.response;

  const sb = getSupabaseServerConfig(env);
  if (!sb) {
    return jsonResponse({ ok: false, error: "Supabase não configurado no servidor." }, 503);
  }

  if (request.method === "POST") {
    const parsedBody = await readJsonBodyWithLimit(request, MAX_CATALOG_BODY_BYTES);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = CatalogUpsertSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      const fields = validated.error.issues
        .map((i) => i.path.join(".") || "payload")
        .filter(Boolean)
        .join(", ");
      return jsonResponse(
        {
          ok: false,
          error: fields
            ? `Dados do produto inválidos (${fields}).`
            : "Dados do produto inválidos.",
          issues: validated.error.issues,
        },
        400,
      );
    }

    const d = validated.data;
    const trimmedName = typeof d.name === "string" ? d.name.trim() : null;
    const trimmedImage = typeof d.image === "string" ? d.image.trim() : null;
    const row = {
      product_id: d.productId,
      name: trimmedName || null,
      price: typeof d.price === "number" ? roundMoneyCents(d.price) : null,
      image: trimmedImage || null,
      volume: d.volume ?? null,
      available: typeof d.available === "boolean" ? d.available : true,
      updated_at: new Date().toISOString(),
    };

    const res = await fetchWithTimeout(
      `${sb.url}/rest/v1/product_overrides?on_conflict=product_id`,
      {
        method: "POST",
        headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(row),
      },
      12_000,
    );

    if (!res.ok) {
      const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
      return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
    }

    return jsonResponse({ ok: true, productId: d.productId });
  }

  if (request.method === "DELETE") {
    const parsedBody = await readJsonBodyWithLimit(request, 4096);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = CatalogDeleteSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return jsonResponse({ ok: false, error: "Parâmetros inválidos para exclusão." }, 400);
    }

    const query =
      "resetAll" in validated.data
        ? "product_id=gte.0"
        : `product_id=eq.${validated.data.productId}`;

    const res = await fetchWithTimeout(`${sb.url}/rest/v1/product_overrides?${query}`, {
      method: "DELETE",
      headers: supabaseHeaders(sb.key, { Prefer: "return=minimal" }),
    });

    if (!res.ok) {
      const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
      return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
    }

    return jsonResponse({ ok: true });
  }

  return jsonResponse({ ok: false, error: "Método não permitido." }, 405);
}

async function handleOrdersApi(request: Request, env: EnvLike, path: string): Promise<Response> {
  const sb = getSupabaseServerConfig(env);
  if (!sb) {
    return jsonResponse({ ok: false, error: "Supabase não configurado no servidor." }, 503);
  }

  if (path === "/api/orders/list" && request.method === "GET") {
    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") === "staff" ? "staff" : "customer";

    if (scope === "staff") {
      const auth = await authorizeStaff(request, env, "any");
      if (!auth.ok) return auth.response;

      const res = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?select=*&order=created_at.desc&limit=100`,
        { headers: supabaseHeaders(sb.key) },
      );
      if (!res.ok) {
        const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
        return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
      }

      const rawRows = (await res.json()) as Array<{ id?: unknown; codigo?: unknown }>;
      const orders = Array.isArray(rawRows)
        ? rawRows.filter((r) => !isLegacySystemDriverRow(r))
        : [];
      return jsonResponse({ ok: true, orders });
    }

    // scope === "customer": apenas os pedidos do próprio cliente + fila anônima (id, status, lat, lng)
    const { customerUid: uid, setCookieHeader } = await resolveAuthoritativeCustomerUid(
      request,
      env,
      url.searchParams.get("uid"),
    );
    const extraHeaders: Record<string, string> = setCookieHeader
      ? { "set-cookie": setCookieHeader }
      : {};

    // Permite buscar por ids adicionais APENAS se o navegador possuir cookie assinado de reembolso para eles
    const rawIds = (url.searchParams.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => ORDER_ID_REGEX.test(s))
      .slice(0, 20);
    const verifiedRefundIds = await extractVerifiedRefundOrderIds(request, env, rawIds);

    const encodedUid = encodeURIComponent(uid);
    const ownFilter =
      verifiedRefundIds.length > 0
        ? `or=(cliente->>id.eq.${encodedUid},id.in.(${verifiedRefundIds.map(encodeURIComponent).join(",")}))`
        : `cliente->>id=eq.${encodedUid}`;

    const [ownRes, queueRes] = await Promise.all([
      fetchWithTimeout(
        `${sb.url}/rest/v1/orders?select=*&${ownFilter}&order=created_at.desc&limit=40`,
        { headers: supabaseHeaders(sb.key) },
      ),
      fetchWithTimeout(
        `${sb.url}/rest/v1/orders?select=id,status,cliente&status=in.(EM_ROTA,PROXIMO_500M)&limit=30`,
        { headers: supabaseHeaders(sb.key) },
      ),
    ]);

    if (!ownRes.ok) {
      const err = formatSupabaseError(ownRes.status, await ownRes.text(), sb.usingServiceRole);
      return jsonResponse(
        { ok: false, ...err },
        ownRes.status >= 500 ? 502 : ownRes.status,
        extraHeaders,
      );
    }

    const ownRaw = (await ownRes.json()) as Array<{ id?: unknown; codigo?: unknown }>;
    const orders = Array.isArray(ownRaw)
      ? ownRaw.filter((r) => !isLegacySystemDriverRow(r))
      : [];

    const queueRaw = queueRes.ok
      ? ((await queueRes.json()) as Array<{ id?: unknown; status?: unknown; cliente?: unknown }>)
      : [];
    const routeQueueStops = Array.isArray(queueRaw) ? extractSafeRouteStops(queueRaw) : [];

    return jsonResponse({ ok: true, orders, routeQueueStops }, 200, extraHeaders);
  }

  if (path === "/api/orders/create" && request.method === "POST") {
    if (!validateSameOrigin(request, env)) {
      return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
    }
    if (!checkOrderCreateRateLimit(request, env)) {
      return jsonResponse(
        { ok: false, error: "Muitas tentativas de criar pedido. Aguarde 1 minuto." },
        429,
      );
    }
    const parsedBody = await readJsonBodyWithLimit(request, MAX_ORDER_BODY_BYTES);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = OrderCreateSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return jsonResponse(
        { ok: false, error: "Dados do pedido inválidos.", issues: validated.error.issues },
        400,
      );
    }

    const d = validated.data;
    const requestedClienteId =
      typeof d.cliente["id"] === "string" ? d.cliente["id"] : null;
    const { customerUid: uid, setCookieHeader } = await resolveAuthoritativeCustomerUid(
      request,
      env,
      requestedClienteId,
    );
    const extraHeaders: Record<string, string> = setCookieHeader
      ? { "set-cookie": setCookieHeader }
      : {};

    // Calcula código sequencial sem colisão e detecta pedido já existente para NUNCA regredir PAGO/CANCELADO/EM_ROTA
    let codigo = typeof d.codigo === "string" && d.codigo.trim() ? d.codigo.trim() : "#0000";
    let existingInRecent = false;
    try {
      const codesRes = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?select=id,codigo,status&order=created_at.desc&limit=500`,
        { headers: supabaseHeaders(sb.key) },
        8_000,
      );
      if (codesRes.ok) {
        const rows = (await codesRes.json()) as Array<{
          id?: unknown;
          codigo?: unknown;
          status?: unknown;
        }>;
        let maxSeq = -1;
        for (const r of rows) {
          if (!r) continue;
          if (r.id === d.id) {
            existingInRecent = true;
            if (typeof r.codigo === "string" && r.codigo.trim()) {
              codigo = r.codigo.trim();
            }
            continue;
          }
          const parsed = parseSequentialOrderCode(r.codigo);
          if (parsed !== null && parsed > maxSeq) maxSeq = parsed;
        }
        if (!existingInRecent) {
          codigo = formatSequentialOrderCode(maxSeq + 1);
        }
      }
    } catch {
      // mantém código enviado em caso de indisponibilidade transitória na leitura prévia
    }

    // Se o pedido já existe no banco, valida titularidade e retorna de forma idempotente sem sobrescrever/regredir
    if (existingInRecent) {
      const existing = await fetchOrderRowById(sb, d.id);
      if (existing) {
        const staffSession = await verifyStaffSession(request, env);
        const ownerId =
          typeof existing.cliente?.["id"] === "string" ? existing.cliente["id"] : null;
        const ownsByRefund = await hasVerifiedRefundOwnership(
          request,
          env,
          d.id,
          existing.cliente,
        );
        if (!staffSession && ownerId && ownerId !== uid && !ownsByRefund) {
          return jsonResponse(
            { ok: false, error: "Pedido já existe." },
            409,
            extraHeaders,
          );
        }
        return jsonResponse(
          { ok: true, id: d.id, codigo: existing.codigo || codigo, alreadyExists: true },
          200,
          extraHeaders,
        );
      }
    }

    const subtotal = roundMoneyCents(d.subtotal);
    const frete = roundMoneyCents(d.frete);
    const total = roundMoneyCents(subtotal + frete);
    const nowIso = new Date().toISOString();

    // Blindagem anti-fraude: pedido online NUNCA pode se autodeclarar PAGO (nem via gateway=MANUAL).
    // Se já veio com status PAGO + externalPaymentId (ex: cartão aprovado ou retry após Pix pago),
    // só aceita PAGO após confirmação autoritativa na API do Mercado Pago no servidor.
    const rawCliente: Record<string, unknown> = { ...d.cliente, id: uid };
    const rawPag =
      rawCliente["pagamento"] && typeof rawCliente["pagamento"] === "object"
        ? { ...(rawCliente["pagamento"] as Record<string, unknown>) }
        : undefined;

    const isOnlineMethod =
      d.metodo_pgto === "PIX" ||
      d.metodo_pgto === "CARTAO_CREDITO" ||
      d.metodo_pgto === "CARTAO_DEBITO";
    const mpConfigured = Boolean(readServerEnv(env, "MP_ACCESS_TOKEN"));

    if (isOnlineMethod) {
      const extPayId =
        typeof rawPag?.["externalPaymentId"] === "string"
          ? rawPag["externalPaymentId"].trim()
          : "";
      const clientClaimedPaid = rawPag?.["status"] === "PAGO";
      let serverVerifiedPaid = false;
      if (mpConfigured && clientClaimedPaid && extPayId) {
        serverVerifiedPaid = await verifyApprovedMpPaymentForOrder(env, d.id, extPayId, total);
      }
      const enforcedGateway = mpConfigured
        ? "MERCADO_PAGO"
        : rawPag?.["gateway"] === "MANUAL"
          ? "MANUAL"
          : "MERCADO_PAGO";
      rawCliente["pagamento"] = {
        ...rawPag,
        gateway: enforcedGateway,
        status: serverVerifiedPaid ? "PAGO" : "PENDENTE",
        ...(serverVerifiedPaid
          ? {
              paidAt:
                typeof rawPag?.["paidAt"] === "string" && rawPag["paidAt"].trim()
                  ? rawPag["paidAt"]
                  : nowIso,
              refundMessage: "Pagamento confirmado automaticamente via Mercado Pago.",
            }
          : {}),
      };
    }

    const row = {
      id: d.id,
      codigo,
      status: "PENDENTE",
      metodo_pgto: d.metodo_pgto,
      subtotal,
      frete,
      total,
      distancia_metros: Math.round(d.distancia_metros ?? 1200),
      notificado_geofence: false,
      criado_em: d.criado_em ?? nowIso,
      cliente: rawCliente,
      itens: d.itens.map((item) => ({
        ...item,
        price: roundMoneyCents(item.price),
      })),
      entregador: null,
      updated_at: nowIso,
    };

    // Usa ignore-duplicates (ON CONFLICT DO NOTHING) para que retries concorrentes nunca sobrescrevam PAGO/CANCELADO
    const res = await fetchWithTimeout(`${sb.url}/rest/v1/orders?on_conflict=id`, {
      method: "POST",
      headers: supabaseHeaders(sb.key, { Prefer: "resolution=ignore-duplicates,return=minimal" }),
      body: JSON.stringify(row),
    });

    if (!res.ok) {
      const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
      return jsonResponse(
        { ok: false, ...err },
        res.status >= 500 ? 502 : res.status,
        extraHeaders,
      );
    }

    return jsonResponse({ ok: true, id: d.id, codigo }, 200, extraHeaders);
  }

  if (path === "/api/orders/update" && request.method === "POST") {
    if (!validateSameOrigin(request, env)) {
      return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
    }
    const parsedBody = await readJsonBodyWithLimit(request, MAX_ORDER_BODY_BYTES);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = OrderUpdateSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return jsonResponse(
        { ok: false, error: "Dados de atualização inválidos.", issues: validated.error.issues },
        400,
      );
    }

    const d = validated.data;
    const staffAuthConfigured = isAnyStaffAuthConfigured(env);
    const staffSession = await verifyStaffSession(request, env);
    const isStaff = staffAuthConfigured ? Boolean(staffSession) : true;
    const nowIso = new Date().toISOString();

    // Ações estritamente de cliente (ou staff operando sobre o pedido)
    if (d.mode === "customer_coords") {
      if (!d.coords) {
        return jsonResponse({ ok: false, error: "Coordenadas obrigatórias." }, 400);
      }
      const existing = await fetchOrderRowById(sb, d.orderId);
      if (!existing) {
        return jsonResponse({ ok: false, error: "Pedido não encontrado." }, 404);
      }
      if (!isStaff) {
        const cookieUid = await verifyCustomerUidCookie(request, env);
        const ownerId =
          typeof existing.cliente?.["id"] === "string" ? existing.cliente["id"] : null;
        const ownsByUid = Boolean(cookieUid && ownerId && cookieUid === ownerId);
        const ownsByRefund = await hasVerifiedRefundOwnership(request, env, d.orderId, existing.cliente);
        if (!ownsByUid && !ownsByRefund) {
          return jsonResponse({ ok: false, error: "Não autorizado para este pedido." }, 403);
        }
      }

      const nextCliente: Record<string, unknown> = {
        ...(existing.cliente ?? {}),
        lat: d.coords.lat,
        lng: d.coords.lng,
        localizacaoPrecisa: d.coords.localizacaoPrecisa,
      };
      if (d.coords.accuracyMetros !== undefined) {
        nextCliente["accuracyMetros"] = Math.round(d.coords.accuracyMetros);
      } else if (!d.coords.localizacaoPrecisa) {
        delete nextCliente["accuracyMetros"];
      }

      const res = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(d.orderId)}`,
        {
          method: "PATCH",
          headers: supabaseHeaders(sb.key, { Prefer: "return=minimal" }),
          body: JSON.stringify({ cliente: nextCliente, updated_at: nowIso }),
        },
      );
      if (!res.ok) {
        const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
        return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
      }
      return jsonResponse({ ok: true });
    }

    if (d.mode === "customer_payment_meta") {
      if (!d.paymentMeta) {
        return jsonResponse({ ok: false, error: "Metadados de pagamento obrigatórios." }, 400);
      }
      // Cliente NUNCA pode promover pagamento para PAGO/ESTORNADO nem rebaixar gateway para MANUAL
      if (!isStaff) {
        if (d.paymentMeta.status === "PAGO" || d.paymentMeta.status === "ESTORNADO") {
          return jsonResponse(
            {
              ok: false,
              error: "Confirmação de pagamento ou estorno deve ocorrer exclusivamente pelo servidor.",
            },
            403,
          );
        }
        if (d.paymentMeta.gateway === "MANUAL") {
          return jsonResponse(
            { ok: false, error: "Alteração de gateway não permitida pelo navegador." },
            403,
          );
        }
      }

      const existing = await fetchOrderRowById(sb, d.orderId);
      if (!existing) {
        return jsonResponse({ ok: false, error: "Pedido não encontrado." }, 404);
      }
      if (!isStaff) {
        const cookieUid = await verifyCustomerUidCookie(request, env);
        const ownerId =
          typeof existing.cliente?.["id"] === "string" ? existing.cliente["id"] : null;
        const ownsByUid = Boolean(cookieUid && ownerId && cookieUid === ownerId);
        const ownsByRefund = await hasVerifiedRefundOwnership(request, env, d.orderId, existing.cliente);
        if (!ownsByUid && !ownsByRefund) {
          return jsonResponse({ ok: false, error: "Não autorizado para este pedido." }, 403);
        }
      }

      const prevPag =
        existing.cliente?.["pagamento"] && typeof existing.cliente["pagamento"] === "object"
          ? (existing.cliente["pagamento"] as Record<string, unknown>)
          : {};
      if (!isStaff) {
        const prevStatus = String(prevPag["status"] ?? "");
        const nextStatus = d.paymentMeta.status;
        if (
          prevStatus === "ESTORNADO" ||
          (prevStatus === "PAGO" &&
            nextStatus &&
            nextStatus !== "ESTORNO_SOLICITADO" &&
            nextStatus !== "FALHA_ESTORNO")
        ) {
          return jsonResponse(
            { ok: false, error: "Transição de estado de pagamento não permitida." },
            403,
          );
        }
        const prevExtId = String(prevPag["externalPaymentId"] ?? "").trim();
        if (
          prevExtId &&
          d.paymentMeta.externalPaymentId &&
          d.paymentMeta.externalPaymentId.trim() !== prevExtId
        ) {
          return jsonResponse(
            { ok: false, error: "Identificador de pagamento não pode ser substituído." },
            403,
          );
        }
      }
      const nextCliente = {
        ...(existing.cliente ?? {}),
        pagamento: { ...prevPag, ...d.paymentMeta },
      };

      const res = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(d.orderId)}`,
        {
          method: "PATCH",
          headers: supabaseHeaders(sb.key, { Prefer: "return=minimal" }),
          body: JSON.stringify({ cliente: nextCliente, updated_at: nowIso }),
        },
      );
      if (!res.ok) {
        const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
        return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
      }
      return jsonResponse({ ok: true });
    }

    // Cancelamento iniciado pelo próprio cliente (sem sessão staff)
    if (!isStaff) {
      const isCustomerCancel =
        d.mode === "patch" &&
        d.patch?.status === "CANCELADO" &&
        d.patch.entregador === undefined &&
        d.patch.distancia_metros === undefined &&
        d.patch.notificado_geofence === undefined;

      if (!isCustomerCancel) {
        return jsonResponse({ ok: false, error: "Autenticação de equipe obrigatória." }, 401);
      }

      const existing = await fetchOrderRowById(sb, d.orderId);
      if (!existing) {
        return jsonResponse({ ok: false, error: "Pedido não encontrado." }, 404);
      }
      if (existing.status === "ENTREGUE") {
        return jsonResponse(
          { ok: false, error: "Pedido já entregue não pode ser cancelado." },
          409,
        );
      }

      const cookieUid = await verifyCustomerUidCookie(request, env);
      const ownerId =
        typeof existing.cliente?.["id"] === "string" ? existing.cliente["id"] : null;
      const ownsByUid = Boolean(cookieUid && ownerId && cookieUid === ownerId);
      const ownsByRefund = await hasVerifiedRefundOwnership(request, env, d.orderId, existing.cliente);
      if (!ownsByUid && !ownsByRefund) {
        return jsonResponse({ ok: false, error: "Não autorizado a cancelar este pedido." }, 403);
      }

      const res = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(d.orderId)}`,
        {
          method: "PATCH",
          headers: supabaseHeaders(sb.key, { Prefer: "return=minimal" }),
          body: JSON.stringify({ status: "CANCELADO", updated_at: nowIso }),
        },
      );
      if (!res.ok) {
        const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
        return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
      }
      return jsonResponse({ ok: true });
    }

    // Ações autenticadas de equipe (/pedidos, /motoboy, /admin)
    if (d.mode === "active_driver_gps") {
      if (!d.patch?.entregador) {
        return jsonResponse({ ok: false, error: "Dados do entregador obrigatórios." }, 400);
      }
      const res = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(d.orderId)}&status=in.(EM_ROTA,PROXIMO_500M)`,
        {
          method: "PATCH",
          headers: supabaseHeaders(sb.key, { Prefer: "return=minimal" }),
          body: JSON.stringify({ entregador: d.patch.entregador, updated_at: nowIso }),
        },
      );
      if (!res.ok) {
        const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
        return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
      }
      return jsonResponse({ ok: true });
    }

    if (d.mode === "reset_origin") {
      if (!d.patch?.entregador) {
        return jsonResponse({ ok: false, error: "Dados do entregador obrigatórios." }, 400);
      }
      const res = await fetchWithTimeout(
        `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(d.orderId)}&status=in.(EM_ROTA,PROXIMO_500M)`,
        {
          method: "PATCH",
          headers: supabaseHeaders(sb.key, { Prefer: "return=minimal" }),
          body: JSON.stringify({
            status: "EM_ROTA",
            distancia_metros: Math.round(d.patch.distancia_metros ?? 600),
            notificado_geofence: false,
            entregador: d.patch.entregador,
            updated_at: nowIso,
          }),
        },
      );
      if (!res.ok) {
        const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
        return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
      }
      return jsonResponse({ ok: true });
    }

    const patchPayload: Record<string, unknown> = { updated_at: nowIso };
    if (d.patch?.status !== undefined) patchPayload["status"] = d.patch.status;
    if (d.patch?.distancia_metros !== undefined) {
      patchPayload["distancia_metros"] = Math.round(d.patch.distancia_metros);
    }
    if (d.patch?.notificado_geofence !== undefined) {
      patchPayload["notificado_geofence"] = d.patch.notificado_geofence;
    }
    if (d.patch?.entregador !== undefined) patchPayload["entregador"] = d.patch.entregador;
    if (d.patch?.cliente !== undefined) patchPayload["cliente"] = d.patch.cliente;

    const patchRes = await fetchWithTimeout(
      `${sb.url}/rest/v1/orders?id=eq.${encodeURIComponent(d.orderId)}&select=id`,
      {
        method: "PATCH",
        headers: supabaseHeaders(sb.key, { Prefer: "return=representation" }),
        body: JSON.stringify(patchPayload),
      },
    );

    if (!patchRes.ok) {
      const err = formatSupabaseError(patchRes.status, await patchRes.text(), sb.usingServiceRole);
      return jsonResponse({ ok: false, ...err }, patchRes.status >= 500 ? 502 : patchRes.status);
    }

    const updatedRows = (await patchRes.json()) as Array<{ id?: string }>;
    if ((!Array.isArray(updatedRows) || updatedRows.length === 0) && d.fallbackFullOrder) {
      const allowedColumns = [
        "codigo",
        "status",
        "metodo_pgto",
        "subtotal",
        "frete",
        "total",
        "distancia_metros",
        "notificado_geofence",
        "criado_em",
        "cliente",
        "itens",
        "entregador",
      ] as const;
      const upsertRow: Record<string, unknown> = { id: d.orderId, updated_at: nowIso };
      for (const col of allowedColumns) {
        if (d.fallbackFullOrder[col] !== undefined) {
          upsertRow[col] = d.fallbackFullOrder[col];
        }
      }
      const upsertRes = await fetchWithTimeout(`${sb.url}/rest/v1/orders?on_conflict=id`, {
        method: "POST",
        headers: supabaseHeaders(sb.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(upsertRow),
      });
      if (!upsertRes.ok) {
        const err = formatSupabaseError(
          upsertRes.status,
          await upsertRes.text(),
          sb.usingServiceRole,
        );
        return jsonResponse({ ok: false, ...err }, upsertRes.status >= 500 ? 502 : upsertRes.status);
      }
    }

    return jsonResponse({ ok: true });
  }

  if (path === "/api/orders" && request.method === "DELETE") {
    if (!validateSameOrigin(request, env)) {
      return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
    }
    const auth = await authorizeStaff(request, env, "any");
    if (!auth.ok) return auth.response;

    const parsedBody = await readJsonBodyWithLimit(request, 4096);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = OrderDeleteSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return jsonResponse({ ok: false, error: "Parâmetros inválidos para exclusão." }, 400);
    }

    const query =
      "clearCancelled" in validated.data
        ? "status=eq.CANCELADO"
        : `id=eq.${encodeURIComponent(validated.data.orderId)}`;

    const res = await fetchWithTimeout(`${sb.url}/rest/v1/orders?${query}`, {
      method: "DELETE",
      headers: supabaseHeaders(sb.key, { Prefer: "return=minimal" }),
    });

    if (!res.ok) {
      const err = formatSupabaseError(res.status, await res.text(), sb.usingServiceRole);
      return jsonResponse({ ok: false, ...err }, res.status >= 500 ? 502 : res.status);
    }
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ ok: false, error: "Endpoint de pedidos não encontrado." }, 404);
}

export async function handleDataApi(request: Request, env: EnvLike): Promise<Response> {
  try {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path.startsWith("/api/catalog/")) {
      return await handleCatalogApi(request, env, path);
    }
    if (path === "/api/orders" || path.startsWith("/api/orders/")) {
      return await handleOrdersApi(request, env, path);
    }
    return jsonResponse({ ok: false, error: "Endpoint não encontrado." }, 404);
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "AbortError";
    console.error("[Data API]", error);
    return jsonResponse(
      {
        ok: false,
        error: isTimeout
          ? "Tempo esgotado ao comunicar com o banco de dados. Tente novamente."
          : "Erro interno ao processar a solicitação.",
      },
      isTimeout ? 504 : 502,
    );
  }
}
