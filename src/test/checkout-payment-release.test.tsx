import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isAwaitingOnlinePayment,
  isOrderReadyForStorePreparation,
  isOrderReleasedForMotoboy,
  prepareCancellationPaymentState,
} from "@/lib/payments";
import type { Pedido } from "@/lib/store";
import { hmacSha256Hex } from "@/server/auth";
import {
  handleMercadoPagoApi,
  resetRateLimitForTests,
  resolveStrictCardPaymentMethod,
} from "@/server/mercadopago";
import { enforceCardRailMethodId } from "@/components/MercadoPagoCardForm";

const BASE_ENV = {
  MP_ACCESS_TOKEN: "TEST_MP_TOKEN",
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_ANON_KEY: "test-anon-key",
  AUTH_SESSION_SECRET: "super-secret-test-key-32-chars-minimum",
};

function makeOrder(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: overrides.id ?? "ped-sec-1",
    codigo: overrides.codigo ?? "#4242",
    clienteId: overrides.clienteId ?? "cli-owner-11111111",
    cliente: {
      id: "cli-owner-11111111",
      nome: "Cliente Teste",
      email: "cliente.teste@adegadavila19.com.br",
      telefone: "19999999999",
      dataNasc: "",
      endereco: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
      lat: -22.849534,
      lng: -47.199543,
      criadoEm: "2026-11-22T01:00:00.000Z",
    },
    status: overrides.status ?? "PENDENTE",
    subtotal: overrides.subtotal ?? 50,
    frete: overrides.frete ?? 5,
    total: overrides.total ?? 55,
    metodoPgto: overrides.metodoPgto ?? "PIX",
    ...(overrides.pagamento ? { pagamento: overrides.pagamento } : {}),
    itens: overrides.itens ?? [
      { productId: 1, name: "Brahma 300ml", price: 5, qty: 10, emoji: "🍺" },
    ],
    distanciaMetros: overrides.distanciaMetros ?? 1500,
    notificadoGeofence: overrides.notificadoGeofence ?? false,
    criadoEm: overrides.criadoEm ?? "2026-11-22T01:00:00.000Z",
    ...overrides,
  };
}

describe("Wave 1 — Segurança Máxima de Compra, Liberação e Estorno (PIX, Débito e Crédito)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimitForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("bloqueia liberação para /pedidos e /motoboy em PIX, Débito e Crédito enquanto pagamento não for PAGO no Mercado Pago", () => {
    for (const metodo of ["PIX", "CARTAO_DEBITO", "CARTAO_CREDITO"] as const) {
      // 1) Pendente no Mercado Pago -> BLOQUEADO
      const pendingOrder = makeOrder({
        metodoPgto: metodo,
        status: "PENDENTE",
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PENDENTE",
          externalPaymentId: "190900001",
        },
      });
      expect(isAwaitingOnlinePayment(pendingOrder)).toBe(true);
      expect(isOrderReadyForStorePreparation(pendingOrder)).toBe(false);
      expect(isOrderReleasedForMotoboy(pendingOrder)).toBe(false);

      // 2) Tentativa de bypass marcando PAGO sem externalPaymentId -> BLOQUEADO
      const forgedNoExtId = makeOrder({
        metodoPgto: metodo,
        status: "PENDENTE",
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PAGO",
        },
      });
      expect(isAwaitingOnlinePayment(forgedNoExtId)).toBe(true);
      expect(isOrderReadyForStorePreparation(forgedNoExtId)).toBe(false);

      // 3) Pago REAL com externalPaymentId -> LIBERADO para /pedidos, mas ainda BLOQUEADO no /motoboy até separar
      const paidOrder = makeOrder({
        metodoPgto: metodo,
        status: "PENDENTE",
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PAGO",
          externalPaymentId: "190900002",
          paidAt: "2026-11-22T01:05:00.000Z",
        },
      });
      expect(isAwaitingOnlinePayment(paidOrder)).toBe(false);
      expect(isOrderReadyForStorePreparation(paidOrder)).toBe(true);
      expect(isOrderReleasedForMotoboy(paidOrder)).toBe(false);

      // 4) Após a dona separar (PREPARANDO) -> LIBERADO no /motoboy
      const preparedPaid = { ...paidOrder, status: "PREPARANDO" as const };
      expect(isOrderReleasedForMotoboy(preparedPaid)).toBe(true);
    }

    // 5) Pagar na entrega -> liberado imediatamente para /pedidos (sem gateway online)
    const codOrder = makeOrder({
      metodoPgto: "PAGAR_NA_ENTREGA",
      status: "PENDENTE",
      pagamento: { gateway: "MANUAL", status: "NAO_APLICAVEL" },
    });
    expect(isOrderReadyForStorePreparation(codOrder)).toBe(true);
    expect(isOrderReleasedForMotoboy({ ...codOrder, status: "PREPARANDO" })).toBe(true);
  });

  it("rejeita adulteração de valor no servidor (anti-tampering) tanto em PIX quanto em Cartão (Crédito/Débito)", async () => {
    // Produto ID 1 custa >= R$ 2,50 cada; 10 unidades + frete mínimo R$ 5,00 nunca podem custar R$ 0,50!
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/rest/v1/product_overrides")) {
        return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
      }
      throw new Error(`Não deveria chamar Mercado Pago em pedido adulterado: ${url}`);
    }) as typeof fetch;

    const pixTampered = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId: "ped-tamper-pix-1",
          amount: 0.5,
          items: [{ productId: 1, qty: 10 }],
          deliveryDistanceKm: 1.5,
          payerName: "Atacante",
        }),
      }),
      BASE_ENV,
    );
    expect(pixTampered.status).toBe(400);

    const cardTampered = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-order", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId: "ped-tamper-card-1",
          amount: 1.0,
          items: [{ productId: 1, qty: 10 }],
          deliveryDistanceKm: 1.5,
          token: "tok_card_valid_123456",
          paymentMethodId: "visa",
          paymentTypeId: "debit_card",
          installments: 1,
          payerName: "Atacante",
        }),
      }),
      BASE_ENV,
    );
    expect(cardTampered.status).toBe(400);
  });

  it("NUNCA retorna falso ESTORNADO/notCharged quando PUT cancel falha em pagamento in_process/authorized (Débito/Crédito)", async () => {
    const orderId = "ped-debit-stuck-1";
    const paymentId = "190987855555";

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 42.0,
              status: "CANCELADO",
              cliente: {
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "ESTORNO_SOLICITADO",
                  externalPaymentId: paymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}` && !init?.method) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "in_process",
            external_reference: orderId,
            transaction_amount: 42.0,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}` && init?.method === "PUT") {
        // Antifraude bloqueou o cancelamento temporariamente!
        return new Response(JSON.stringify({ message: "payment locked during review" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId, paymentId }),
      }),
      BASE_ENV,
    );

    expect(res.status).toBe(409);
    const body = (await res.json()) as { ok: boolean; notCharged?: boolean };
    expect(body.ok).toBe(false);
    expect(body.notCharged).toBeUndefined();
  });

  it("dispara estorno automático imediato no webhook se pagamento (PIX/Débito/Crédito) aprovar após o pedido já estar CANCELADO", async () => {
    const orderId = "ped-late-approve-1";
    const paymentId = "190987866666";
    let refundTriggered = false;
    let patchedPagamentoStatus = "";
    let patchedRefundId = "";

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}` && !init?.method) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "approved",
            external_reference: orderId,
            transaction_amount: 39.9,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 39.9,
              status: "CANCELADO",
              cliente: {
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "ESTORNO_SOLICITADO",
                  externalPaymentId: paymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (
        url === `https://api.mercadopago.com/v1/payments/${paymentId}/refunds` &&
        init?.method === "POST"
      ) {
        refundTriggered = true;
        return new Response(
          JSON.stringify({ id: 555777, status: "approved", amount: 39.9 }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        const parsedPatch = JSON.parse(String(init.body ?? "{}")) as {
          cliente?: { pagamento?: { status?: string; refundId?: string } };
        };
        patchedPagamentoStatus = parsedPatch.cliente?.pagamento?.status ?? "";
        patchedRefundId = parsedPatch.cliente?.pagamento?.refundId ?? "";
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const webhookSecret = "mp-webhook-secret-test";
    const ts = String(Math.floor(Date.now() / 1000));
    const reqId = "req-late-approve-001";
    const manifest = `id:${paymentId};request-id:${reqId};ts:${ts};`;
    const v1 = await hmacSha256Hex(webhookSecret, manifest);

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
    expect(refundTriggered).toBe(true);
    expect(patchedPagamentoStatus).toBe("ESTORNADO");
    expect(patchedRefundId).toBe("555777");
  });

  it("evita duplo estorno (idempotência) quando Mercado Pago já possui refund registrado em mpInfo.refunds", async () => {
    const orderId = "ped-dup-refund-1";
    const paymentId = "190987877777";
    let refundPostCalled = false;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 50.0,
              status: "CANCELADO",
              cliente: {
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "ESTORNO_SOLICITADO",
                  externalPaymentId: paymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}` && !init?.method) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "approved",
            external_reference: orderId,
            transaction_amount: 50.0,
            refunds: [{ id: 444333, status: "approved" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/refunds") && init?.method === "POST") {
        refundPostCalled = true;
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId, paymentId }),
      }),
      BASE_ENV,
    );

    expect(res.status).toBe(200);
    const data = (await res.json()) as { ok: boolean; alreadyRefunded?: boolean; refundId?: string };
    expect(data.ok).toBe(true);
    expect(data.alreadyRefunded).toBe(true);
    expect(data.refundId).toBe("444333");
    expect(refundPostCalled).toBe(false);
  });

  it("impede sobrescrita maliciosa de cookie adega_customer_uid (anti-takeover de estorno)", async () => {
    const paymentId = "190987888888";
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.mercadopago.com/v1/payments" && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "pending",
            external_reference: "ped-atk-1",
            point_of_interaction: {
              transaction_data: { qr_code: "00020101...", qr_code_base64: "abc" },
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    // Primeiro, atacante cria um Pix legítimo e recebe seu próprio cookie adega_customer_uid
    const firstRes = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId: "ped-atk-1",
          amount: 15,
          customerUid: "cli-atacante-111111",
        }),
      }),
      BASE_ENV,
    );
    const firstCookies = firstRes.headers.getSetCookie?.() ?? [firstRes.headers.get("set-cookie") ?? ""];
    const uidCookiePair = firstCookies
      .flatMap((c) => c.split(/,(?=\s*[a-zA-Z0-9_]+=)/))
      .find((c) => c.trim().startsWith("adega_customer_uid="))
      ?.split(";")[0];
    expect(uidCookiePair).toBeTruthy();

    // Agora tenta enviar customerUid da VÍTIMA mantendo sua sessão: servidor NÃO pode assinar cookie da vítima!
    const hijackRes = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
          cookie: uidCookiePair!,
        },
        body: JSON.stringify({
          orderId: "ped-atk-2",
          amount: 15,
          customerUid: "cli-vitima-999999",
        }),
      }),
      BASE_ENV,
    );
    const hijackCookieHeader = hijackRes.headers.get("set-cookie") ?? "";
    expect(hijackCookieHeader).not.toContain("cli-vitima-999999");
  });

  it("webhook retorna 503 em falha transitória do Supabase (para o MP reenviar) e /health não vaza webhookProtected", async () => {
    const healthRes = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/health", { method: "GET" }),
      BASE_ENV,
    );
    const healthBody = (await healthRes.json()) as Record<string, unknown>;
    expect(healthBody["ok"]).toBe(true);
    expect("webhookProtected" in healthBody).toBe(false);

    const paymentId = "190987899999";
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}`) {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "approved",
            external_reference: "ped-db-down-1",
            transaction_amount: 20,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      // Simula Supabase indisponível (503)
      return new Response("Service Unavailable", { status: 503 });
    }) as typeof fetch;

    const webhookRes = await handleMercadoPagoApi(
      new Request(`https://adegadavila19.com.br/api/mercadopago/webhook?type=payment&data.id=${paymentId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "payment", data: { id: paymentId } }),
      }),
      BASE_ENV,
    );
    expect(webhookRes.status).toBe(503);
  });

  it("prepareCancellationPaymentState informa em 2ª pessoa que o reembolso está em andamento para PIX, Débito e Crédito", () => {
    for (const metodo of ["PIX", "CARTAO_DEBITO", "CARTAO_CREDITO"] as const) {
      const paid = makeOrder({
        metodoPgto: metodo,
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PAGO",
          externalPaymentId: "190900777",
        },
      });
      const cancelled = prepareCancellationPaymentState(paid);
      expect(cancelled.status).toBe("ESTORNO_SOLICITADO");
      expect(cancelled.refundMessage?.toLowerCase()).toMatch(/andamento|caminho|solicitad/);
      expect(cancelled.refundMessage?.toLowerCase()).not.toContain("do cliente");
    }

    // Pedido PENDENTE com externalPaymentId no MP deve ficar em ESTORNO_SOLICITADO enquanto o servidor verifica/cancela
    const pendingWithExt = makeOrder({
      metodoPgto: "PIX",
      pagamento: {
        gateway: "MERCADO_PAGO",
        status: "PENDENTE",
        externalPaymentId: "190900888",
      },
    });
    const cancelledPending = prepareCancellationPaymentState(pendingWithExt);
    expect(cancelledPending.status).toBe("ESTORNO_SOLICITADO");
  });

  it("valida preço mínimo de combos (isCombo) e rejeita array de itens vazio ou hijack de payment-status sem external_reference", async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/rest/v1/product_overrides")) {
        return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
      }
      if (url === "https://api.mercadopago.com/v1/payments/1909555111") {
        // Simula pagamento aprovado no MP mas SEM external_reference!
        return new Response(
          JSON.stringify({
            id: 1909555111,
            status: "approved",
            external_reference: "",
            transaction_amount: 100,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    // 1) Carrinho só de Combo (ex.: Red Label productId 56 tem comboPrice = 130.00 vs garrafa 100.00):
    // tentar pagar R$ 105,00 marcando isCombo: true deve ser bloqueado (400)!
    const comboTampered = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId: "ped-combo-tamper-1",
          amount: 105.0,
          items: [{ productId: 56, qty: 1, isCombo: true }],
          payerName: "Atacante Combo",
        }),
      }),
      BASE_ENV,
    );
    expect(comboTampered.status).toBe(400);

    // 2) Enviar items: [] vazio explicitamente para tentar pular computeMinimumCartTotal deve ser rejeitado (400)
    const emptyItemsRes = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId: "ped-empty-items-1",
          amount: 1.0,
          items: [],
          payerName: "Atacante Vazio",
        }),
      }),
      BASE_ENV,
    );
    expect(emptyItemsRes.status).toBe(400);

    // 3) Tentar usar payment-status passando orderId para um pagamento que não tem external_reference deve retornar 403
    const hijackStatusRes = await handleMercadoPagoApi(
      new Request(
        "https://adegadavila19.com.br/api/mercadopago/payment-status?paymentId=1909555111&orderId=ped-vitima-123",
        { method: "GET" },
      ),
      BASE_ENV,
    );
    expect(hijackStatusRes.status).toBe(403);
  });

  it("payment-status retorna paid: false e refunded: true quando pagamento aprova para pedido já CANCELADO (auto-estorno)", async () => {
    const orderId = "ped-poll-cancelled-1";
    const paymentId = "1909777222";
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}` && !init?.method) {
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
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 45,
              status: "CANCELADO",
              cliente: {
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "ESTORNO_SOLICITADO",
                  externalPaymentId: paymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (
        url === `https://api.mercadopago.com/v1/payments/${paymentId}/refunds` &&
        init?.method === "POST"
      ) {
        return new Response(
          JSON.stringify({ id: 998877, status: "approved", amount: 45 }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const statusRes = await handleMercadoPagoApi(
      new Request(
        `https://adegadavila19.com.br/api/mercadopago/payment-status?paymentId=${paymentId}&orderId=${orderId}`,
        { method: "GET" },
      ),
      BASE_ENV,
    );
    expect(statusRes.status).toBe(200);
    const statusBody = (await statusRes.json()) as {
      ok: boolean;
      paid: boolean;
      failed: boolean;
      refunded?: boolean;
      status: string;
    };
    expect(statusBody.ok).toBe(true);
    expect(statusBody.paid).toBe(false);
    expect(statusBody.failed).toBe(true);
    expect(statusBody.refunded).toBe(true);
    expect(statusBody.status).toBe("refunded");
  });

  it("garante cobrança estrita no Débito (debvisa/debmaster/debelo) quando clicou em Débito e no Crédito (visa/master/elo) quando clicou em Crédito", () => {
    // Clicou em Débito -> cartão múltiplo Visa/Master/Elo é forçado para trilho de Débito (debvisa/debmaster/debelo)
    expect(enforceCardRailMethodId("visa", "debit")).toEqual({
      ok: true,
      paymentMethodId: "debvisa",
      paymentTypeId: "debit_card",
    });
    expect(enforceCardRailMethodId("master", "debit")).toEqual({
      ok: true,
      paymentMethodId: "debmaster",
      paymentTypeId: "debit_card",
    });
    expect(enforceCardRailMethodId("elo", "debit")).toEqual({
      ok: true,
      paymentMethodId: "debelo",
      paymentTypeId: "debit_card",
    });
    expect(resolveStrictCardPaymentMethod("visa", "debit_card")).toEqual({
      ok: true,
      paymentMethodId: "debvisa",
      isDebit: true,
    });
    expect(resolveStrictCardPaymentMethod("master", "debit_card")).toEqual({
      ok: true,
      paymentMethodId: "debmaster",
      isDebit: true,
    });
    // Bandeira exclusiva de crédito (amex/hipercard) na aba Débito é bloqueada antes de cobrar
    expect(enforceCardRailMethodId("amex", "debit").ok).toBe(false);
    expect(resolveStrictCardPaymentMethod("hipercard", "debit_card").ok).toBe(false);

    // Clicou em Crédito -> cartão múltiplo é forçado para trilho de Crédito (visa/master/elo)
    expect(enforceCardRailMethodId("debvisa", "credit")).toEqual({
      ok: true,
      paymentMethodId: "visa",
      paymentTypeId: "credit_card",
    });
    expect(enforceCardRailMethodId("debmaster", "credit")).toEqual({
      ok: true,
      paymentMethodId: "master",
      paymentTypeId: "credit_card",
    });
    expect(resolveStrictCardPaymentMethod("debelo", "credit_card")).toEqual({
      ok: true,
      paymentMethodId: "elo",
      isDebit: false,
    });
    // Bandeira exclusiva de débito (maestro) na aba Crédito é bloqueada
    expect(enforceCardRailMethodId("maestro", "credit").ok).toBe(false);
    expect(resolveStrictCardPaymentMethod("maestro", "credit_card").ok).toBe(false);
  });
});
