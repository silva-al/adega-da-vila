import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildCustomerUidSetCookie,
  createStaffSessionToken,
  SESSION_COOKIE_NAME,
} from "@/server/auth";
import { handleDataApi } from "@/server/data";
import { handleMercadoPagoApi, resetRateLimitForTests } from "@/server/mercadopago";

const BASE_ENV = {
  MP_ACCESS_TOKEN: "TEST_MP_TOKEN",
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_ANON_KEY: "anon-key-public",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-key",
  AUTH_SESSION_SECRET: "server-recheck-secret-key-with-32-chars-min",
  ADMIN_ACCESS_PIN: "9999",
  PEDIDOS_ACCESS_PIN: "2222",
  MOTOBOY_ACCESS_PIN: "3333",
};

function makeDataReq(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    origin?: string;
  } = {},
): Request {
  const origin = options.origin ?? "https://www.adegadavila19.com.br";
  const headers = new Headers({ origin });
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  return new Request(`${origin}${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
}

describe("Recheck PIX Speed, Webhook 308 & Race Conditions", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("evita HTTP 308 no webhook PIX enviando notification_url canônica com www mesmo quando PUBLIC_APP_URL está sem www", async () => {
    const capturedBodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.mercadopago.com/v1/payments" && init?.method === "POST") {
        capturedBodies.push(JSON.parse(String(init.body ?? "{}")) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            id: 1909888001,
            status: "pending",
            external_reference: "ped-www-1",
            point_of_interaction: { transaction_data: { qr_code: "00020101..." } },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const envWithApexPublicUrl = {
      ...BASE_ENV,
      PUBLIC_APP_URL: "https://adegadavila19.com.br",
    };

    // Caso 1: request real em www.adegadavila19.com.br com PUBLIC_APP_URL apex (sem www)
    const resWww = await handleMercadoPagoApi(
      new Request("https://www.adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId: "ped-www-1", amount: 25 }),
      }),
      envWithApexPublicUrl,
    );
    expect(resWww.status).toBe(200);
    expect(capturedBodies[0]?.["notification_url"]).toBe(
      "https://www.adegadavila19.com.br/api/mercadopago/webhook",
    );

    // Caso 2: request em apex adegadavila19.com.br também canonicaliza para www (zero 308)
    const resApex = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId: "ped-www-2", amount: 25 }),
      }),
      envWithApexPublicUrl,
    );
    expect(resApex.status).toBe(200);
    expect(capturedBodies[1]?.["notification_url"]).toBe(
      "https://www.adegadavila19.com.br/api/mercadopago/webhook",
    );
  });

  it("payment-status devolve syncedToDb: false quando syncOrderPaymentToSupabase retorna order_not_found ou erro transitório, e syncedToDb: true quando grava PAGO", async () => {
    const orderId = "ped-race-sync-1";
    const paymentId = "1909888002";

    // 1) order_not_found (cliente pagou antes do POST /api/orders/create finalizar)
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}`) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "approved",
            external_reference: orderId,
            transaction_amount: 40,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const notFoundRes = await handleMercadoPagoApi(
      new Request(
        `https://www.adegadavila19.com.br/api/mercadopago/payment-status?paymentId=${paymentId}&orderId=${orderId}`,
      ),
      BASE_ENV,
    );
    expect(notFoundRes.status).toBe(200);
    const notFoundJson = (await notFoundRes.json()) as {
      ok: boolean;
      paid: boolean;
      syncedToDb?: boolean;
      syncReason?: string;
    };
    expect(notFoundJson.ok).toBe(true);
    expect(notFoundJson.paid).toBe(true);
    expect(notFoundJson.syncedToDb).toBe(false);
    expect(notFoundJson.syncReason).toBe("order_not_found");

    // 2) erro transitório de banco (503) -> syncedToDb: false
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}`) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "approved",
            external_reference: orderId,
            transaction_amount: 40,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("DB unavailable", { status: 503 });
    }) as typeof fetch;

    const dbErrRes = await handleMercadoPagoApi(
      new Request(
        `https://www.adegadavila19.com.br/api/mercadopago/payment-status?paymentId=${paymentId}&orderId=${orderId}`,
      ),
      BASE_ENV,
    );
    expect(dbErrRes.status).toBe(200);
    const dbErrJson = (await dbErrRes.json()) as {
      paid: boolean;
      syncedToDb?: boolean;
      syncReason?: string;
    };
    expect(dbErrJson.paid).toBe(true);
    expect(dbErrJson.syncedToDb).toBe(false);
    expect(dbErrJson.syncReason).toBe("select_failed");

    // 3) pedido já existe e PATCH sucede -> syncedToDb: true
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}`) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "approved",
            external_reference: orderId,
            transaction_amount: 40,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 40,
              status: "PENDENTE",
              cliente: { pagamento: { gateway: "MERCADO_PAGO", status: "PENDENTE" } },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const syncedRes = await handleMercadoPagoApi(
      new Request(
        `https://www.adegadavila19.com.br/api/mercadopago/payment-status?paymentId=${paymentId}&orderId=${orderId}`,
      ),
      BASE_ENV,
    );
    expect(syncedRes.status).toBe(200);
    const syncedJson = (await syncedRes.json()) as { paid: boolean; syncedToDb?: boolean };
    expect(syncedJson.paid).toBe(true);
    expect(syncedJson.syncedToDb).toBe(true);
  });

  it("filtra product_overrides por product_id=in.(...) no create-pix para não baixar megabytes do catálogo inteiro", async () => {
    const queriedUrls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      queriedUrls.push(url);
      if (url.includes("/rest/v1/product_overrides")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url === "https://api.mercadopago.com/v1/payments" && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: 1909888003,
            status: "pending",
            external_reference: "ped-filter-1",
            point_of_interaction: { transaction_data: { qr_code: "00020101..." } },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://www.adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId: "ped-filter-1",
          amount: 250,
          items: [
            { productId: 1, qty: 2 },
            { productId: 56, qty: 1, isCombo: true },
          ],
        }),
      }),
      BASE_ENV,
    );
    expect(res.status).toBe(200);
    const overrideUrl = queriedUrls.find((u) => u.includes("/rest/v1/product_overrides")) ?? "";
    expect(overrideUrl).toContain("product_id=in.(1,56)");
  });

  it("webhook responde 503 em falha transitória da API do MP (503) e não consulta Supabase em status pending", async () => {
    const paymentId = "1909888004";
    // 1) MP retorna 503 -> webhook devolve 503 para MP reenviar
    globalThis.fetch = vi.fn(async () => new Response("MP down", { status: 503 })) as typeof fetch;
    const retryRes = await handleMercadoPagoApi(
      new Request(
        `https://www.adegadavila19.com.br/api/mercadopago/webhook?type=payment&data.id=${paymentId}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: "payment", data: { id: paymentId } }),
        },
      ),
      BASE_ENV,
    );
    expect(retryRes.status).toBe(503);

    // 2) MP retorna status pending -> 200 sem consultar Supabase
    let supabaseCalls = 0;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("supabase.co")) {
        supabaseCalls += 1;
        return new Response("[]", { status: 200 });
      }
      return new Response(
        JSON.stringify({
          id: Number(paymentId),
          status: "pending",
          external_reference: "ped-pending-wh-1",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as typeof fetch;

    const pendingRes = await handleMercadoPagoApi(
      new Request(
        `https://www.adegadavila19.com.br/api/mercadopago/webhook?type=payment&data.id=${paymentId}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: "payment", data: { id: paymentId } }),
        },
      ),
      BASE_ENV,
    );
    expect(pendingRes.status).toBe(200);
    expect(supabaseCalls).toBe(0);
  });

  it("suporta polling rápido de payment-status (>60 req/min em Wi-Fi/CGNAT compartilhado) sem 429 prematuro", async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: 1909888005,
          status: "pending",
          external_reference: "ped-poll-fast",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    ) as typeof fetch;

    for (let i = 0; i < 70; i++) {
      const res = await handleMercadoPagoApi(
        new Request(
          "https://www.adegadavila19.com.br/api/mercadopago/payment-status?paymentId=1909888005&orderId=ped-poll-fast",
          { headers: { "x-vercel-forwarded-for": "203.0.113.55" } },
        ),
        { ...BASE_ENV, VERCEL: "1" },
      );
      expect(res.status).toBe(200);
    }
  });
});

describe("Recheck 007 — Race Condition em /api/orders/create, Bypass de Pagamento e /api/catalog/overrides", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("POST /api/orders/create NUNCA sobrescreve ou regride pedido já existente (PAGO/EM_ROTA/CANCELADO) de volta para PENDENTE", async () => {
    const ownerUid = "cli-owner-pix-race-1";
    const ownerSetCookie = await buildCustomerUidSetCookie(
      makeDataReq("/api/orders/create"),
      BASE_ENV,
      ownerUid,
    );
    const ownerCookie = ownerSetCookie!.split(";")[0]!;

    let postInsertCount = 0;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST") {
        postInsertCount += 1;
        return new Response("", { status: 201 });
      }
      if (url.includes("limit=500")) {
        return new Response(
          JSON.stringify([{ id: "ped_already_paid_1", codigo: "#0015", status: "PREPARANDO" }]),
          { status: 200 },
        );
      }
      if (url.includes("id=eq.ped_already_paid_1")) {
        return new Response(
          JSON.stringify([
            {
              id: "ped_already_paid_1",
              codigo: "#0015",
              status: "PREPARANDO",
              cliente: {
                id: ownerUid,
                pagamento: { gateway: "MERCADO_PAGO", status: "PAGO", externalPaymentId: "1909111" },
              },
            },
          ]),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const retryRes = await handleDataApi(
      makeDataReq("/api/orders/create", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          id: "ped_already_paid_1",
          codigo: "#0000",
          metodo_pgto: "PIX",
          subtotal: 40,
          frete: 5,
          total: 45,
          cliente: {
            id: ownerUid,
            nome: "Cliente",
            pagamento: { gateway: "MERCADO_PAGO", status: "PENDENTE", externalPaymentId: "1909111" },
          },
          itens: [{ productId: 1, name: "Brahma", price: 10, qty: 4 }],
        },
      }),
      BASE_ENV,
    );

    expect(retryRes.status).toBe(200);
    const retryJson = (await retryRes.json()) as {
      ok: boolean;
      codigo: string;
      alreadyExists?: boolean;
    };
    expect(retryJson.ok).toBe(true);
    expect(retryJson.codigo).toBe("#0015");
    expect(retryJson.alreadyExists).toBe(true);
    expect(postInsertCount).toBe(0);

    // Outro cliente tentando sobrescrever o mesmo orderId -> 409!
    const attackerSetCookie = await buildCustomerUidSetCookie(
      makeDataReq("/api/orders/create"),
      BASE_ENV,
      "cli-attacker-overwrite-9",
    );
    const attackerCookie = attackerSetCookie!.split(";")[0]!;
    const hijackRes = await handleDataApi(
      makeDataReq("/api/orders/create", {
        method: "POST",
        cookie: attackerCookie,
        body: {
          id: "ped_already_paid_1",
          codigo: "#0000",
          metodo_pgto: "PIX",
          subtotal: 1,
          frete: 5,
          total: 6,
          cliente: { id: "cli-attacker-overwrite-9", nome: "Atacante" },
          itens: [{ productId: 1, name: "Brahma", price: 1, qty: 1 }],
        },
      }),
      BASE_ENV,
    );
    expect(hijackRes.status).toBe(409);
    expect(postInsertCount).toBe(0);
  });

  it("POST /api/orders/create usa ignore-duplicates, bloqueia bypass gateway=MANUAL+status=PAGO e preserva PAGO somente quando verificado no Mercado Pago", async () => {
    const insertedRows: Array<{ headers: Record<string, string>; body: Record<string, unknown> }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("limit=500")) {
        return new Response(JSON.stringify([{ id: "old-1", codigo: "#0020" }]), { status: 200 });
      }
      if (url === "https://api.mercadopago.com/v1/payments/1909777001") {
        return new Response(
          JSON.stringify({
            id: 1909777001,
            status: "approved",
            external_reference: "ped_card_verified_1",
            transaction_amount: 55,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("api.mercadopago.com/v1/payments/fake-123")) {
        return new Response(JSON.stringify({ message: "not found" }), { status: 404 });
      }
      if (url.includes("/rest/v1/orders?on_conflict=id") && init?.method === "POST") {
        insertedRows.push({
          headers: (init.headers ?? {}) as Record<string, string>,
          body: JSON.parse(String(init.body ?? "{}")) as Record<string, unknown>,
        });
        return new Response("", { status: 201 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    // 1) Ataque tentando burlar anti-fraude com gateway: "MANUAL", status: "PAGO", externalPaymentId: "fake-123"
    const spoofRes = await handleDataApi(
      makeDataReq("/api/orders/create", {
        method: "POST",
        body: {
          id: "ped_spoof_manual_1",
          metodo_pgto: "PIX",
          subtotal: 50,
          frete: 5,
          total: 55,
          cliente: {
            nome: "Atacante",
            pagamento: {
              gateway: "MANUAL",
              status: "PAGO",
              externalPaymentId: "fake-123",
            },
          },
          itens: [{ productId: 1, name: "Brahma", price: 10, qty: 5 }],
        },
      }),
      BASE_ENV,
    );
    expect(spoofRes.status).toBe(200);
    expect(insertedRows[0]?.headers["Prefer"]).toContain("resolution=ignore-duplicates");
    const spoofCliente = insertedRows[0]?.body["cliente"] as {
      pagamento?: { gateway?: string; status?: string };
    };
    expect(spoofCliente.pagamento?.gateway).toBe("MERCADO_PAGO");
    expect(spoofCliente.pagamento?.status).toBe("PENDENTE");

    // 2) Pedido Cartão/PIX realmente aprovado no Mercado Pago -> salvo direto como PAGO após verificação no servidor
    const verifiedRes = await handleDataApi(
      makeDataReq("/api/orders/create", {
        method: "POST",
        body: {
          id: "ped_card_verified_1",
          metodo_pgto: "CARTAO_CREDITO",
          subtotal: 50,
          frete: 5,
          total: 55,
          cliente: {
            nome: "Cliente Real",
            pagamento: {
              gateway: "MERCADO_PAGO",
              status: "PAGO",
              externalPaymentId: "1909777001",
            },
          },
          itens: [{ productId: 1, name: "Brahma", price: 10, qty: 5 }],
        },
      }),
      BASE_ENV,
    );
    expect(verifiedRes.status).toBe(200);
    const verifiedCliente = insertedRows[1]?.body["cliente"] as {
      pagamento?: { gateway?: string; status?: string; paidAt?: string };
    };
    expect(verifiedCliente.pagamento?.gateway).toBe("MERCADO_PAGO");
    expect(verifiedCliente.pagamento?.status).toBe("PAGO");
    expect(verifiedCliente.pagamento?.paidAt).toBeTruthy();
  });

  it("POST /api/orders/update bloqueia cliente tentando trocar gateway para MANUAL ou marcar ESTORNADO em customer_payment_meta", async () => {
    const ownerUid = "cli-owner-meta-1";
    const ownerCookie = (
      await buildCustomerUidSetCookie(makeDataReq("/api/orders/update"), BASE_ENV, ownerUid)
    )!.split(";")[0]!;

    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify([
          {
            id: "ped_meta_1",
            status: "PENDENTE",
            cliente: {
              id: ownerUid,
              pagamento: { gateway: "MERCADO_PAGO", status: "PENDENTE", externalPaymentId: "12345" },
            },
          },
        ]),
        { status: 200 },
      ),
    ) as typeof fetch;

    const gatewayDowngrade = await handleDataApi(
      makeDataReq("/api/orders/update", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          orderId: "ped_meta_1",
          mode: "customer_payment_meta",
          paymentMeta: { gateway: "MANUAL", status: "NAO_APLICAVEL" },
        },
      }),
      BASE_ENV,
    );
    expect(gatewayDowngrade.status).toBe(403);

    const fakeRefund = await handleDataApi(
      makeDataReq("/api/orders/update", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          orderId: "ped_meta_1",
          mode: "customer_payment_meta",
          paymentMeta: { status: "ESTORNADO" },
        },
      }),
      BASE_ENV,
    );
    expect(fakeRefund.status).toBe(403);
  });

  it("POST /api/catalog/overrides valida URLs de imagem dentro dos sabores de combo em volume (bloqueia javascript:/svg+xml)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 201 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const adminToken = await createStaffSessionToken(BASE_ENV, "admin");
    const xssVolume = JSON.stringify({
      comboPrice: 120,
      comboBalyOptions: [{ name: "Evil", image: "javascript:alert(1)" }],
    });
    const res = await handleDataApi(
      makeDataReq("/api/catalog/overrides", {
        method: "POST",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        body: { productId: 56, name: "Red Label", price: 100, volume: xssVolume },
      }),
      BASE_ENV,
    );
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("supabase/schema.sql contém hardening de search_path, índices de cliente/rota ativa e check de metodo_pgto", () => {
    const sql = readFileSync(resolve(process.cwd(), "supabase/schema.sql"), "utf8");
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain("idx_orders_cliente_id_created_at");
    expect(sql).toContain("idx_orders_active_route_partial");
    expect(sql).toContain("orders_metodo_pgto_check");
  });
});
