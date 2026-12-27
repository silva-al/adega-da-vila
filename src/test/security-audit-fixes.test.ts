import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeError } from "@/lib/error-capture";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { applySecurityHeaders } from "@/server";
import {
  createRefundToken,
  createStaffSessionToken,
  getTrustedClientIp,
  handleAuthApi,
  hmacSha256Hex,
  resetAuthRateLimitForTests,
  SESSION_COOKIE_NAME,
  timingSafeEqualStrings,
  validateSameOrigin,
  verifyStaffSession,
} from "@/server/auth";
import { handleMercadoPagoApi, resetRateLimitForTests } from "@/server/mercadopago";

const BASE_ENV = {
  MP_ACCESS_TOKEN: "TEST_MP_TOKEN",
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_ANON_KEY: "test-anon-key",
  AUTH_SESSION_SECRET: "audit-test-secret-key-minimum-32-chars",
};

describe("Auditoria OWASP 007 — Auth, Sessão, CSRF e Rate Limit", () => {
  beforeEach(() => {
    resetAuthRateLimitForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejeita token forjado com o antigo segredo hardcoded quando env está vazio, mas valida token da instância atual", async () => {
    const payload = Buffer.from(
      JSON.stringify({ role: "admin", exp: Math.floor(Date.now() / 1000) + 3600 }),
    )
      .toString("base64url");
    const forgedSig = await hmacSha256Hex(
      "adega-dev-fallback-configure-auth-session-secret",
      `session:${payload}:`,
    );
    const forgedReq = new Request("https://adegadavila19.com.br/api/auth/session?role=admin", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${payload}.${forgedSig}` },
    });

    const verifiedForged = await verifyStaffSession(forgedReq, {});
    expect(verifiedForged).toBeNull();

    // Sessão legítima criada nesta instância sem env ainda funciona via segredo efêmero CSPRNG
    const realToken = await createStaffSessionToken({}, "admin");
    const realReq = new Request("https://adegadavila19.com.br/api/auth/session?role=admin", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${realToken}` },
    });
    const verifiedReal = await verifyStaffSession(realReq, {});
    expect(verifiedReal?.role).toBe("admin");
  });

  it("invalida imediatamente sessões antigas quando o PIN da role é rotacionado", async () => {
    const envBefore = { ...BASE_ENV, MOTOBOY_ACCESS_PIN: "1111" };
    const envAfter = { ...BASE_ENV, MOTOBOY_ACCESS_PIN: "2222" };

    const token = await createStaffSessionToken(envBefore, "motoboy");
    const req = new Request("https://adegadavila19.com.br/api/auth/session?role=motoboy", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });

    expect((await verifyStaffSession(req, envBefore))?.role).toBe("motoboy");
    expect(await verifyStaffSession(req, envAfter)).toBeNull();
  });

  it("bloqueia CSRF via Sec-Fetch-Site: cross-site e Referer cross-site mesmo sem header Origin", () => {
    const crossSiteFetch = new Request("https://adegadavila19.com.br/api/auth/login", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(validateSameOrigin(crossSiteFetch, BASE_ENV)).toBe(false);

    const crossSiteReferer = new Request("https://adegadavila19.com.br/api/auth/login", {
      method: "POST",
      headers: { referer: "https://evil.example/phish" },
    });
    expect(validateSameOrigin(crossSiteReferer, BASE_ENV)).toBe(false);

    const sameOriginReferer = new Request("https://adegadavila19.com.br/api/auth/login", {
      method: "POST",
      headers: { referer: "https://adegadavila19.com.br/admin" },
    });
    expect(validateSameOrigin(sameOriginReferer, BASE_ENV)).toBe(true);
  });

  it("prioriza header de IP confiável por plataforma (Vercel vs Cloudflare) e sanitiza valor", () => {
    const req = new Request("https://adegadavila19.com.br/api/auth/login", {
      headers: {
        "cf-connecting-ip": "198.51.100.10",
        "x-vercel-forwarded-for": "203.0.113.20, 10.0.0.1",
      },
    });
    expect(getTrustedClientIp(req, {})).toBe("198.51.100.10");
    expect(getTrustedClientIp(req, { VERCEL: "1" })).toBe("203.0.113.20");

    const dirtyReq = new Request("https://adegadavila19.com.br/api/auth/login", {
      headers: { "cf-connecting-ip": "198.51.100.10;evil=1" },
    });
    expect(getTrustedClientIp(dirtyReq, {})).toBe("198.51.100.10");
  });

  it("aplica rate limit no login (429 após 5 tentativas) e timingSafeEqualStrings valida com precisão", async () => {
    expect(timingSafeEqualStrings("1234", "1234")).toBe(true);
    expect(timingSafeEqualStrings("1234", "1235")).toBe(false);
    expect(timingSafeEqualStrings("1234", "12345")).toBe(false);

    const envWithPin = { ...BASE_ENV, ADMIN_ACCESS_PIN: "987654" };
    for (let i = 1; i <= 5; i++) {
      const res = await handleAuthApi(
        new Request("https://adegadavila19.com.br/api/auth/login", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://adegadavila19.com.br",
            "cf-connecting-ip": "203.0.113.77",
          },
          body: JSON.stringify({ role: "admin", pin: "000000" }),
        }),
        envWithPin,
      );
      expect(res.status).toBe(401);
    }

    const blocked = await handleAuthApi(
      new Request("https://adegadavila19.com.br/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
          "cf-connecting-ip": "203.0.113.77",
        },
        body: JSON.stringify({ role: "admin", pin: "987654" }),
      }),
      envWithPin,
    );
    expect(blocked.status).toBe(429);
  });
});

describe("Auditoria OWASP 007 — Mercado Pago (Estorno, Webhook, Enumeração e Validação)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimitForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("bloqueia estorno (409) de pedido ENTREGUE mesmo quando orderId é omitido no payload (descoberto via external_reference)", async () => {
    const orderId = "ped-entregue-omitido-1";
    const paymentId = "1909111222";
    const envStaff = { ...BASE_ENV, ADMIN_ACCESS_PIN: "1234" };
    const staffToken = await createStaffSessionToken(envStaff, "admin");

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}`) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "approved",
            external_reference: orderId,
            transaction_amount: 45,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith(`https://example.supabase.co/rest/v1/orders?id=eq.${orderId}`)) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              status: "ENTREGUE",
              cliente: { pagamento: { externalPaymentId: paymentId, status: "PAGO" } },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`Não deveria chamar /refunds em pedido ENTREGUE: ${url}`);
    }) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
          cookie: `${SESSION_COOKIE_NAME}=${staffToken}`,
        },
        body: JSON.stringify({ paymentId }),
      }),
      envStaff,
    );
    expect(res.status).toBe(409);
  });

  it("bloqueia cliente com refundToken válido de estornar pedido ainda EM_ROTA/PREPARANDO sem cancelar antes (409)", async () => {
    const orderId = "ped-em-rota-1";
    const paymentId = "1909222333";
    const refundToken = await createRefundToken(BASE_ENV, orderId, paymentId);

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith(`https://example.supabase.co/rest/v1/orders?id=eq.${orderId}`)) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              status: "EM_ROTA",
              cliente: { pagamento: { externalPaymentId: paymentId, status: "PAGO" } },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`Não deveria prosseguir para MP: ${url}`);
    }) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId, paymentId, refundToken }),
      }),
      BASE_ENV,
    );
    expect(res.status).toBe(409);
  });

  it("falha fechado (503) para cliente no estorno se a consulta de estado do pedido no Supabase falhar", async () => {
    const orderId = "ped-db-err-1";
    const paymentId = "1909333444";
    const refundToken = await createRefundToken(BASE_ENV, orderId, paymentId);

    globalThis.fetch = vi.fn(async () => new Response("DB down", { status: 500 })) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId, paymentId, refundToken }),
      }),
      BASE_ENV,
    );
    expect(res.status).toBe(503);
  });

  it("webhook de chargeback (charged_back) força status CANCELADO em pedido ainda PREPARANDO e protege contra paymentId divergente", async () => {
    const orderId = "ped-chargeback-1";
    const paymentId = "1909444555";
    const spoofedPaymentId = "1909999888";
    const webhookSecret = "wh-secret-audit-123";
    const captured: { patchedBody: Record<string, unknown> | null; patchCount: number } = {
      patchedBody: null,
      patchCount: 0,
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}`) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "charged_back",
            external_reference: orderId,
            transaction_amount: 80,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${spoofedPaymentId}`) {
        return new Response(
          JSON.stringify({
            id: Number(spoofedPaymentId),
            status: "refunded",
            external_reference: orderId,
            transaction_amount: 80,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 80,
              status: "PREPARANDO",
              cliente: {
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "PAGO",
                  externalPaymentId: paymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        captured.patchCount += 1;
        captured.patchedBody = JSON.parse(String(init.body ?? "{}")) as Record<string, unknown>;
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const ts = String(Math.floor(Date.now() / 1000));
    const reqIdSpoof = "req-spoof-001";
    const v1Spoof = await hmacSha256Hex(
      webhookSecret,
      `id:${spoofedPaymentId};request-id:${reqIdSpoof};ts:${ts};`,
    );
    const spoofRes = await handleMercadoPagoApi(
      new Request(
        `https://adegadavila19.com.br/api/mercadopago/webhook?type=payment&data.id=${spoofedPaymentId}`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-request-id": reqIdSpoof,
            "x-signature": `ts=${ts},v1=${v1Spoof}`,
          },
          body: JSON.stringify({ type: "payment", data: { id: spoofedPaymentId } }),
        },
      ),
      { ...BASE_ENV, MP_WEBHOOK_SECRET: webhookSecret },
    );
    expect(spoofRes.status).toBe(200);
    expect(captured.patchCount).toBe(0);

    const reqId = "req-cb-001";
    const v1 = await hmacSha256Hex(webhookSecret, `id:${paymentId};request-id:${reqId};ts:${ts};`);

    const res = await handleMercadoPagoApi(
      new Request(
        `https://adegadavila19.com.br/api/mercadopago/webhook?type=payment&data.id=${paymentId}`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-request-id": reqId,
            "x-signature": `ts=${ts},v1=${v1}`,
          },
          body: JSON.stringify({ type: "payment", data: { id: paymentId } }),
        },
      ),
      { ...BASE_ENV, MP_WEBHOOK_SECRET: webhookSecret },
    );

    expect(res.status).toBe(200);
    expect(captured.patchCount).toBe(1);
    expect(captured.patchedBody).not.toBeNull();
    expect(captured.patchedBody?.["status"]).toBe("CANCELADO");
    const cliente = captured.patchedBody?.["cliente"] as
      | { pagamento?: { status?: string; refundMessage?: string } }
      | undefined;
    expect(cliente?.pagamento?.status).toBe("ESTORNADO");
    expect(cliente?.pagamento?.refundMessage).toMatch(/chargeback/i);

    // Webhook com payload gigante (>32KiB) é rejeitado com 413
    const hugeRes = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/webhook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "a".repeat(40_000),
      }),
      BASE_ENV,
    );
    expect(hugeRes.status).toBe(413);
  });

  it("impede enumeração cega de payment-status sem orderId (400) e bloqueia cross-site (403)", async () => {
    const enumRes = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/payment-status?paymentId=1909555666", {
        method: "GET",
      }),
      BASE_ENV,
    );
    expect(enumRes.status).toBe(400);

    const crossSiteRes = await handleMercadoPagoApi(
      new Request(
        "https://adegadavila19.com.br/api/mercadopago/payment-status?paymentId=1909555666&orderId=ped-1",
        {
          method: "GET",
          headers: { "sec-fetch-site": "cross-site" },
        },
      ),
      BASE_ENV,
    );
    expect(crossSiteRes.status).toBe(403);
  });

  it("sanitiza payerEmail inválido e CPF malformado antes de enviar ao Mercado Pago", async () => {
    const captured: { sentMpBody: Record<string, unknown> | null } = { sentMpBody: null };
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.mercadopago.com/v1/payments" && init?.method === "POST") {
        captured.sentMpBody = JSON.parse(String(init.body ?? "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            id: 1909666777,
            status: "pending",
            external_reference: "ped-sanitize-1",
            point_of_interaction: { transaction_data: { qr_code: "00020101..." } },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId: "ped-sanitize-1",
          amount: 19.999,
          payerEmail: "not-a-valid-email",
          identificationType: "PASSPORT",
          identificationNumber: "123",
        }),
      }),
      BASE_ENV,
    );
    expect(res.status).toBe(200);
    const payer = captured.sentMpBody?.["payer"] as
      | { email?: string; identification?: unknown }
      | undefined;
    expect(payer?.email).toMatch(/^cliente\.[a-z0-9]+@adegadavila19\.com\.br$/);
    expect(payer?.identification).toBeUndefined();
    expect(captured.sentMpBody?.["transaction_amount"]).toBe(20);
  });
});

describe("Auditoria OWASP 007 — Headers, Redação de Segredos e SW Global", () => {
  it("aplica X-Permitted-Cross-Domain-Policies e demais headers de segurança", () => {
    const res = applySecurityHeaders(new Response("ok", { status: 200 }));
    expect(res.headers.get("x-permitted-cross-domain-policies")).toBe("none");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("strict-transport-security")).toContain("max-age=");
  });

  it("redige tokens MP (APP_USR/TEST), Supabase secrets, cookies assinados e CPF em describeError", () => {
    const err = new Error(
      "Fail APP_USR-123456 TEST-987654 sbp_secretkey123 adega_staff_session=abc.def CPF 123.456.789-00",
    );
    const desc = describeError(err);
    expect(desc).not.toContain("APP_USR-123456");
    expect(desc).not.toContain("TEST-987654");
    expect(desc).not.toContain("sbp_secretkey123");
    expect(desc).not.toContain("abc.def");
    expect(desc).not.toContain("123.456.789-00");
  });

  it("redige segredos e remove querystring de Response.url em reportLovableError", () => {
    const reported: Array<{ message: string; stack?: string; filename?: string }> = [];
    window.__lovableReportRuntimeError = (payload) => {
      reported.push(payload);
    };

    try {
      reportLovableError(new Error("Bearer supersecret123 refundToken=abcd1234 CPF 111.222.333-44"));
      expect(reported[0]?.message).not.toContain("supersecret123");
      expect(reported[0]?.message).not.toContain("abcd1234");
      expect(reported[0]?.message).not.toContain("111.222.333-44");
    } finally {
      delete window.__lovableReportRuntimeError;
    }
  });

  it("registra /sw.js globalmente em src/routes/__root.tsx para cobrir /pedidos e /motoboy abertos direto", () => {
    const rootRaw = readFileSync(resolve(process.cwd(), "src/routes/__root.tsx"), "utf8");
    expect(rootRaw).toContain('navigator.serviceWorker.register("/sw.js", { scope: "/" })');
    expect(rootRaw).toContain("window.isSecureContext");
  });
});
