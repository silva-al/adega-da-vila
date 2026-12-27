type EnvLike = Record<string, unknown> | undefined;

export type StaffRole = "admin" | "pedidos" | "motoboy";

export const SESSION_COOKIE_NAME = "adega_staff_session";
export const CUSTOMER_REFUND_COOKIE_NAME = "adega_customer_refunds";
export const CUSTOMER_UID_COOKIE_NAME = "adega_customer_uid";
const SESSION_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 dias (lembrar acesso no celular)
const CUSTOMER_REFUND_COOKIE_TTL_SECONDS = 24 * 60 * 60; // 24 horas
const CUSTOMER_UID_COOKIE_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 dias
const CUSTOMER_REFUND_MAX_ENTRIES = 8;
const LOGIN_WINDOW_MS = 15 * 60_000; // 15 minutos
const LOGIN_MAX_ATTEMPTS = 5;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS_BUCKETS = 2000;
let ephemeralSigningSecret: string | null = null;
let warnedEphemeralSecret = false;

export function readServerEnv(env: EnvLike, key: string): string {
  const fromBinding = env && typeof env[key] === "string" ? (env[key] as string) : "";
  if (fromBinding) return fromBinding.trim();
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return (process.env[key] ?? "").trim();
  }
  return "";
}

export function getTrustedClientIp(request: Request, env?: EnvLike): string {
  const isVercel = readServerEnv(env, "VERCEL") === "1";
  const raw = isVercel
    ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("cf-connecting-ip")?.trim() ||
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      ""
    : request.headers.get("cf-connecting-ip")?.trim() ||
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "";
  const sanitized = (raw.split(/[;,\s]/)[0] ?? "").replace(/[^a-fA-F0-9:.]/g, "").slice(0, 64);
  return sanitized || "anon";
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length, 64);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): string | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return bytesToHex(new Uint8Array(signature));
}

function getSigningSecret(env: EnvLike): string {
  const configured =
    readServerEnv(env, "AUTH_SESSION_SECRET") ||
    readServerEnv(env, "MP_WEBHOOK_SECRET") ||
    readServerEnv(env, "MP_ACCESS_TOKEN");
  if (configured) return configured;

  if (!ephemeralSigningSecret) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    ephemeralSigningSecret = bytesToHex(bytes);
    if (!warnedEphemeralSecret) {
      warnedEphemeralSecret = true;
      console.warn(
        "[auth] AUTH_SESSION_SECRET ausente; usando segredo efêmero CSPRNG para esta instância.",
      );
    }
  }
  return ephemeralSigningSecret;
}

export function getExpectedPinForRole(env: EnvLike, role: StaffRole): string {
  const roleKey =
    role === "admin"
      ? "ADMIN_ACCESS_PIN"
      : role === "pedidos"
        ? "PEDIDOS_ACCESS_PIN"
        : "MOTOBOY_ACCESS_PIN";
  return readServerEnv(env, roleKey) || readServerEnv(env, "STAFF_ACCESS_PIN");
}

export function isRoleAuthConfigured(env: EnvLike, role: StaffRole): boolean {
  return Boolean(getExpectedPinForRole(env, role));
}

export function isAnyStaffAuthConfigured(env: EnvLike): boolean {
  return (
    isRoleAuthConfigured(env, "admin") ||
    isRoleAuthConfigured(env, "pedidos") ||
    isRoleAuthConfigured(env, "motoboy")
  );
}

export function parseCookies(request: Request): Record<string, string> {
  const raw = request.headers.get("cookie") ?? "";
  const out: Record<string, string> = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export interface StaffSession {
  role: StaffRole;
  exp: number;
}

export async function createStaffSessionToken(env: EnvLike, role: StaffRole): Promise<string> {
  const payload: StaffSession = {
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const pinBinding = getExpectedPinForRole(env, role);
  const sig = await hmacSha256Hex(getSigningSecret(env), `session:${encoded}:${pinBinding}`);
  return `${encoded}.${sig}`;
}

export async function verifyStaffSession(
  request: Request,
  env: EnvLike,
): Promise<StaffSession | null> {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig || !/^[0-9a-f]{64}$/i.test(sig)) return null;
  const decoded = fromBase64Url(encoded);
  if (!decoded) return null;
  let parsed: Partial<StaffSession>;
  try {
    parsed = JSON.parse(decoded) as Partial<StaffSession>;
  } catch {
    return null;
  }
  if (
    (parsed.role !== "admin" && parsed.role !== "pedidos" && parsed.role !== "motoboy") ||
    typeof parsed.exp !== "number" ||
    !Number.isFinite(parsed.exp) ||
    parsed.exp < Math.floor(Date.now() / 1000)
  ) {
    return null;
  }
  const pinBinding = getExpectedPinForRole(env, parsed.role);
  const expectedSig = await hmacSha256Hex(getSigningSecret(env), `session:${encoded}:${pinBinding}`);
  if (!timingSafeEqualStrings(sig, expectedSig)) return null;
  return { role: parsed.role, exp: parsed.exp };
}

export function sessionHasRoleAccess(session: StaffSession | null, required: StaffRole): boolean {
  if (!session) return false;
  if (session.role === "admin") return true;
  return session.role === required;
}

/**
 * Gera um token HMAC curto vinculado ao par (orderId, paymentId), entregue apenas ao
 * navegador do cliente que criou o pagamento (nunca salvo na tabela pública orders).
 * Impede estornos não autorizados por terceiros no endpoint /api/mercadopago/refund.
 */
export async function createRefundToken(
  env: EnvLike,
  orderId: string,
  paymentId: string,
): Promise<string> {
  return hmacSha256Hex(getSigningSecret(env), `refund:${orderId.trim()}:${paymentId.trim()}`);
}

export async function verifyRefundToken(
  env: EnvLike,
  orderId: string,
  paymentId: string,
  token: string,
): Promise<boolean> {
  if (!orderId.trim() || !paymentId.trim() || !token.trim()) return false;
  const expected = await createRefundToken(env, orderId, paymentId);
  return timingSafeEqualStrings(token.trim(), expected);
}

/**
 * Grava um cookie HttpOnly assinado com o direito de estorno dos últimos pedidos criados
 * neste navegador (backup automático caso o localStorage esteja limpo ou mude entre www/apex).
 */
export async function buildCustomerRefundSetCookie(
  request: Request,
  env: EnvLike,
  orderId: string,
  paymentId: string,
): Promise<string> {
  const cleanOrderId = orderId.trim();
  const cleanPaymentId = paymentId.trim();
  const sig = await createRefundToken(env, cleanOrderId, cleanPaymentId);
  const newEntry = `${cleanOrderId}:${cleanPaymentId}:${sig}`;

  const cookies = parseCookies(request);
  const existingRaw = cookies[CUSTOMER_REFUND_COOKIE_NAME] ?? "";
  const existingEntries = existingRaw
    .split(",")
    .map((e) => e.trim())
    .filter((e) => e && !e.startsWith(`${cleanOrderId}:${cleanPaymentId}:`));

  const nextValue = [newEntry, ...existingEntries].slice(0, CUSTOMER_REFUND_MAX_ENTRIES).join(",");

  let isHttps = false;
  let domainAttr: string | null = null;
  try {
    const parsedUrl = new URL(request.url);
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    isHttps = parsedUrl.protocol === "https:" || forwardedProto === "https";
    const host = parsedUrl.hostname.toLowerCase();
    if (host === "adegadavila19.com.br" || host.endsWith(".adegadavila19.com.br")) {
      domainAttr = "Domain=.adegadavila19.com.br";
    }
  } catch {
    // ignore invalid request.url
  }

  return [
    `${CUSTOMER_REFUND_COOKIE_NAME}=${encodeURIComponent(nextValue)}`,
    "Path=/",
    ...(domainAttr ? [domainAttr] : []),
    "HttpOnly",
    "SameSite=Lax",
    ...(isHttps ? ["Secure"] : []),
    `Max-Age=${CUSTOMER_REFUND_COOKIE_TTL_SECONDS}`,
  ].join("; ");
}

export async function hasCustomerRefundCookie(
  request: Request,
  env: EnvLike,
  orderId: string,
  paymentId: string,
): Promise<boolean> {
  const cleanOrderId = orderId.trim();
  const cleanPaymentId = paymentId.trim();
  if (!cleanOrderId || !cleanPaymentId) return false;
  const cookies = parseCookies(request);
  const raw = cookies[CUSTOMER_REFUND_COOKIE_NAME] ?? "";
  if (!raw) return false;

  for (const entry of raw.split(",")) {
    const parts = entry.trim().split(":");
    if (parts.length !== 3) continue;
    const [entryOrderId, entryPaymentId, entrySig] = parts;
    if (entryOrderId === cleanOrderId && entryPaymentId === cleanPaymentId && entrySig) {
      if (await verifyRefundToken(env, cleanOrderId, cleanPaymentId, entrySig)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Grava cookie HttpOnly assinado com o identificador único do cliente (cli-<uuid>),
 * garantindo isolamento individual e prova criptográfica adicional de titularidade no estorno.
 */
export async function buildCustomerUidSetCookie(
  request: Request,
  env: EnvLike,
  customerUid: string,
): Promise<string | null> {
  const cleanUid = customerUid
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  if (!cleanUid || cleanUid.length < 6) return null;

  const sig = await hmacSha256Hex(getSigningSecret(env), `cuid:${cleanUid}`);
  let isHttps = false;
  let domainAttr: string | null = null;
  try {
    const parsedUrl = new URL(request.url);
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    isHttps = parsedUrl.protocol === "https:" || forwardedProto === "https";
    const host = parsedUrl.hostname.toLowerCase();
    if (host === "adegadavila19.com.br" || host.endsWith(".adegadavila19.com.br")) {
      domainAttr = "Domain=.adegadavila19.com.br";
    }
  } catch {
    // ignore
  }

  return [
    `${CUSTOMER_UID_COOKIE_NAME}=${encodeURIComponent(`${cleanUid}.${sig}`)}`,
    "Path=/",
    ...(domainAttr ? [domainAttr] : []),
    "HttpOnly",
    "SameSite=Lax",
    ...(isHttps ? ["Secure"] : []),
    `Max-Age=${CUSTOMER_UID_COOKIE_TTL_SECONDS}`,
  ].join("; ");
}

export async function verifyCustomerUidCookie(
  request: Request,
  env: EnvLike,
): Promise<string | null> {
  const cookies = parseCookies(request);
  const raw = cookies[CUSTOMER_UID_COOKIE_NAME] ?? "";
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [uid, sig] = parts;
  if (!uid || !sig) return null;
  const expected = await hmacSha256Hex(getSigningSecret(env), `cuid:${uid}`);
  if (!timingSafeEqualStrings(sig, expected)) return null;
  return uid;
}

/**
 * Resolve o customerUid autoritativo no servidor impedindo sobrescrita/takeover do cookie:
 * - Se o navegador já tem um cookie adega_customer_uid assinado e válido, mantém esse UID e
 *   NUNCA assina um UID arbitrário enviado no body (previne roubo de estorno de terceiros).
 * - Se ainda não há cookie assinado, valida o UID inicial ou gera um novo cli-<uuid> no servidor.
 */
export async function resolveAuthoritativeCustomerUid(
  request: Request,
  env: EnvLike,
  requestedUid?: string | null,
): Promise<{ customerUid: string; setCookieHeader: string | null }> {
  const existingVerified = await verifyCustomerUidCookie(request, env);
  if (existingVerified) {
    return { customerUid: existingVerified, setCookieHeader: null };
  }
  const cleanRequested = (requestedUid ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  const validInitial =
    cleanRequested.length >= 10 && cleanRequested.startsWith("cli-")
      ? cleanRequested
      : `cli-${typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
  const setCookieHeader = await buildCustomerUidSetCookie(request, env, validInitial);
  return { customerUid: validInitial, setCookieHeader };
}

export function validateSameOrigin(request: Request, env: EnvLike): boolean {
  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "cross-site") return false;

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  if (!origin && !referer) return true; // requisições server-to-server ou same-origin sem headers de navegador
  try {
    const reqUrl = new URL(request.url);
    const allowedOrigins = new Set<string>([reqUrl.origin]);
    const publicUrl = readServerEnv(env, "PUBLIC_APP_URL");
    if (publicUrl) {
      try {
        allowedOrigins.add(new URL(publicUrl).origin);
      } catch {
        // ignore invalid PUBLIC_APP_URL
      }
    }
    allowedOrigins.add("https://adegadavila19.com.br");
    allowedOrigins.add("https://www.adegadavila19.com.br");
    allowedOrigins.add("https://adega-da-vila.vercel.app");
    if (origin) {
      return allowedOrigins.has(origin);
    }
    if (referer) {
      return allowedOrigins.has(new URL(referer).origin);
    }
    return false;
  } catch {
    return false;
  }
}

function checkLoginRateLimit(request: Request, env?: EnvLike): boolean {
  // Chave unificada por IP impede multiplicador de tentativas alternando roles (admin/pedidos/motoboy)
  const key = `${getTrustedClientIp(request, env)}:login`;
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now >= entry.resetAt) {
    if (loginAttempts.size > 500) {
      for (const [k, v] of loginAttempts) {
        if (now >= v.resetAt) loginAttempts.delete(k);
      }
    }
    if (loginAttempts.size >= MAX_LOGIN_ATTEMPTS_BUCKETS) {
      const oldestKey = loginAttempts.keys().next().value;
      if (oldestKey !== undefined) loginAttempts.delete(oldestKey);
    }
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= LOGIN_MAX_ATTEMPTS;
}

export function resetAuthRateLimitForTests() {
  loginAttempts.clear();
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(extraHeaders ?? {}),
    },
  });
}

function buildSessionCookie(request: Request, value: string, maxAge: number): string {
  let isHttps = false;
  let domainAttr: string | null = null;
  try {
    const parsedUrl = new URL(request.url);
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    isHttps = parsedUrl.protocol === "https:" || forwardedProto === "https";
    const host = parsedUrl.hostname.toLowerCase();
    if (host === "adegadavila19.com.br" || host.endsWith(".adegadavila19.com.br")) {
      domainAttr = "Domain=.adegadavila19.com.br";
    }
  } catch {
    // ignore invalid request.url
  }
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    "Path=/",
    ...(domainAttr ? [domainAttr] : []),
    "HttpOnly",
    "SameSite=Lax",
    ...(isHttps ? ["Secure"] : []),
    `Max-Age=${maxAge}`,
  ].join("; ");
}

function isValidRole(value: unknown): value is StaffRole {
  return value === "admin" || value === "pedidos" || value === "motoboy";
}

export async function handleAuthApi(request: Request, env: EnvLike): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/api/auth/session" && request.method === "GET") {
    const roleParam = url.searchParams.get("role");
    const role: StaffRole = isValidRole(roleParam) ? roleParam : "admin";
    const required = isRoleAuthConfigured(env, role);
    const session = await verifyStaffSession(request, env);
    const authenticated = sessionHasRoleAccess(session, role);

    return jsonResponse({
      ok: true,
      role,
      authConfigured: required,
      authenticated: required ? authenticated : true,
      sessionRole: session?.role ?? null,
    });
  }

  if (path === "/api/auth/login" && request.method === "POST") {
    if (!validateSameOrigin(request, env)) {
      return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
    }
    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    if (!contentType.includes("application/json")) {
      return jsonResponse({ ok: false, error: "Content-Type application/json obrigatório." }, 415);
    }

    let body: { role?: unknown; pin?: unknown };
    try {
      const text = await request.text();
      if (text.length > 2048) {
        return jsonResponse({ ok: false, error: "Payload muito grande." }, 413);
      }
      body = JSON.parse(text) as { role?: unknown; pin?: unknown };
    } catch {
      return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
    }

    const role: StaffRole = isValidRole(body.role) ? body.role : "admin";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!checkLoginRateLimit(request, env)) {
      return jsonResponse(
        { ok: false, error: "Muitas tentativas incorretas. Aguarde 15 minutos e tente novamente." },
        429,
      );
    }

    const expectedPin = getExpectedPinForRole(env, role);
    if (!expectedPin) {
      return jsonResponse(
        {
          ok: false,
          error: "PIN de acesso não configurado nas variáveis de ambiente do servidor.",
        },
        503,
      );
    }

    // Admin PIN também libera acesso a /pedidos e /motoboy
    const adminPin = getExpectedPinForRole(env, "admin");
    const matchedRole: StaffRole | null =
      pin && timingSafeEqualStrings(pin, expectedPin)
        ? role
        : pin && adminPin && timingSafeEqualStrings(pin, adminPin)
          ? "admin"
          : null;

    if (!matchedRole) {
      return jsonResponse({ ok: false, error: "PIN incorreto." }, 401);
    }

    const token = await createStaffSessionToken(env, matchedRole);
    return jsonResponse(
      { ok: true, authenticated: true, role: matchedRole },
      200,
      { "set-cookie": buildSessionCookie(request, token, SESSION_TTL_SECONDS) },
    );
  }

  if (path === "/api/auth/logout" && request.method === "POST") {
    if (!validateSameOrigin(request, env)) {
      return jsonResponse({ ok: false, error: "Origem não autorizada." }, 403);
    }
    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    if (contentType && !contentType.includes("application/json")) {
      return jsonResponse({ ok: false, error: "Content-Type inválido." }, 415);
    }
    return jsonResponse(
      { ok: true, authenticated: false },
      200,
      { "set-cookie": buildSessionCookie(request, "", 0) },
    );
  }

  return jsonResponse({ ok: false, error: "Endpoint de autenticação não encontrado." }, 404);
}
