import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StaffAuthGate from "@/components/StaffAuthGate";
import { prepareCancellationPaymentState } from "@/lib/payments";
import {
  getOrCreateCustomerUid,
  getUniqueCustomerEmail,
  isOrderOwnedByCurrentCustomer,
  resetStoreStateForTests,
  type Pedido,
} from "@/lib/store";
import { applySecurityHeaders } from "@/server";
import { handleMercadoPagoApi, resetRateLimitForTests } from "@/server/mercadopago";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const BASE_ENV = {
  MP_ACCESS_TOKEN: "TEST_MP_TOKEN",
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_ANON_KEY: "test-anon-key",
};

describe("StaffAuthGate sem aviso amarelo indesejado", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    try {
      window.sessionStorage.clear();
    } catch {
      // ignore
    }
    vi.restoreAllMocks();
  });

  it("abre o painel limpo sem exibir banner de aviso quando PIN não está configurado", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          role: "pedidos",
          authConfigured: false,
          authenticated: true,
          sessionRole: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <StaffAuthGate role="pedidos" title="Separar Pedidos" subtitle="Adega">
        <div>Conteúdo do Painel</div>
      </StaffAuthGate>,
    );

    await waitFor(() => {
      expect(screen.getByText("Conteúdo do Painel")).toBeInTheDocument();
    });

    expect(screen.queryByText(/Aviso de segurança/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/PEDIDOS_ACCESS_PIN/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/STAFF_ACCESS_PIN/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/AUTH_SESSION_SECRET/i)).not.toBeInTheDocument();
  });

  it("continua exigindo PIN quando a autenticação de equipe está configurada", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          role: "pedidos",
          authConfigured: true,
          authenticated: false,
          sessionRole: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    render(
      <StaffAuthGate role="pedidos" title="Separar Pedidos" subtitle="Adega">
        <div>Conteúdo Restrito</div>
      </StaffAuthGate>,
    );

    await waitFor(() => {
      expect(screen.getByText("Desbloquear Painel")).toBeInTheDocument();
    });
    expect(screen.queryByText("Conteúdo Restrito")).not.toBeInTheDocument();
  });

  it("falha de forma segura (fail-closed) se /api/auth/session retornar erro de rede ou HTTP 500", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ ok: false }), {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
    );

    render(
      <StaffAuthGate role="admin" title="Painel Admin" subtitle="Adega">
        <div>Conteúdo Sensível Admin</div>
      </StaffAuthGate>,
    );

    await waitFor(() => {
      expect(screen.getByText("Tentar novamente")).toBeInTheDocument();
    });
    expect(screen.queryByText("Conteúdo Sensível Admin")).not.toBeInTheDocument();
  });
});

describe("Segurança CSP e integridade de cancelamento/estorno", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimitForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    try {
      window.sessionStorage.clear();
    } catch {
      // ignore
    }
    vi.restoreAllMocks();
  });

  it("CSP de produção permite Photon (photon.komoot.io) e APIs oficiais em connect-src", () => {
    const res = applySecurityHeaders(new Response("ok", { status: 200 }));
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("https://photon.komoot.io");
    expect(csp).toContain("https://nominatim.openstreetmap.org");
    expect(csp).toContain("https://api.mercadopago.com");
    expect(csp).toContain("https://*.supabase.co");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("prepareCancellationPaymentState nunca regride um pagamento já ESTORNADO", () => {
    const order = {
      id: "ped-estornado-1",
      codigo: "#9999",
      clienteId: "usr-1",
      cliente: {
        id: "usr-1",
        nome: "Teste",
        email: "teste@adegadavila19.com.br",
        telefone: "19999999999",
        dataNasc: "",
        endereco: "Rua Teste, 10",
        lat: -22.87,
        lng: -47.21,
        criadoEm: new Date().toISOString(),
      },
      entregadorId: "drv-1",
      status: "CANCELADO",
      subtotal: 10,
      frete: 5,
      total: 15,
      metodoPgto: "PIX",
      pagamento: {
        gateway: "MERCADO_PAGO",
        status: "ESTORNADO",
        externalPaymentId: "123456",
        refundId: "999",
      },
      itens: [],
      distanciaMetros: 500,
      notificadoGeofence: false,
      criadoEm: new Date().toISOString(),
    } as Pedido;

    const next = prepareCancellationPaymentState(order);
    expect(next.status).toBe("ESTORNADO");
    expect(next.refundId).toBe("999");
  });

  it("se um Pix ainda estava pending mas acabou de ser pago antes do PUT cancel, executa estorno real", async () => {
    const orderId = "ped-race-pix-1";
    const paymentId = "190987799999";
    let getCount = 0;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 12.5,
              status: "CANCELADO",
              cliente: {
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "NAO_APLICAVEL",
                  externalPaymentId: paymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}` && !init?.method) {
        getCount += 1;
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: getCount === 1 ? "pending" : "approved",
            external_reference: orderId,
            transaction_amount: 12.5,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${paymentId}` && init?.method === "PUT") {
        // Simula pagamento aprovado no milissegundo anterior (MP rejeita cancelamento)
        return new Response(JSON.stringify({ message: "cannot cancel approved payment" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }
      if (
        url === `https://api.mercadopago.com/v1/payments/${paymentId}/refunds` &&
        init?.method === "POST"
      ) {
        return new Response(
          JSON.stringify({ id: 888444, status: "approved", amount: 12.5 }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const res = await handleMercadoPagoApi(
      new Request("https://www.adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId, paymentId }),
      }),
      BASE_ENV,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; refundId?: string; notCharged?: boolean };
    expect(body.ok).toBe(true);
    expect(body.notCharged).toBeUndefined();
    expect(body.refundId).toBe("888444");
  });

  it("gera cliente único (cli-<uuid>) e isola estritamente pedidos entre clientes diferentes", () => {
    resetStoreStateForTests();
    const uidA = getOrCreateCustomerUid();
    expect(uidA).toMatch(/^cli-[a-zA-Z0-9_-]{8,}$/);
    expect(getOrCreateCustomerUid()).toBe(uidA);
    const emailA = getUniqueCustomerEmail(uidA);
    expect(emailA).toMatch(/^cliente\.[a-z0-9]+@adegadavila19\.com\.br$/);

    const ownOrder = { id: "ped-a1", clienteId: uidA, cliente: { id: uidA } } as Pedido;
    const otherOrder = { id: "ped-b1", clienteId: "cli-outro-cliente-999", cliente: { id: "cli-outro-cliente-999" } } as Pedido;

    expect(isOrderOwnedByCurrentCustomer(ownOrder, [])).toBe(true);
    expect(isOrderOwnedByCurrentCustomer(otherOrder, [])).toBe(false);

    // Simula segundo cliente entrando no link em outro aparelho
    resetStoreStateForTests();
    const uidB = getOrCreateCustomerUid();
    expect(uidB).not.toBe(uidA);
    expect(getUniqueCustomerEmail(uidB)).not.toBe(emailA);
    expect(isOrderOwnedByCurrentCustomer(ownOrder, [])).toBe(false);
  });

  it("estorna na hora Cartão de Crédito/Débito em in_process (cancela autorização) e faz retry em 503 no /refunds", async () => {
    const debitOrderId = "ped-debito-inprocess-1";
    const debitPaymentId = "190987800111";

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: debitOrderId,
              total: 35.0,
              status: "CANCELADO",
              cliente: {
                id: "cli-cliente-debito-1",
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "ESTORNO_SOLICITADO",
                  externalPaymentId: debitPaymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${debitPaymentId}` && !init?.method) {
        return new Response(
          JSON.stringify({
            id: Number(debitPaymentId),
            status: "in_process",
            external_reference: debitOrderId,
            transaction_amount: 35.0,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${debitPaymentId}` && init?.method === "PUT") {
        return new Response(JSON.stringify({ id: Number(debitPaymentId), status: "cancelled" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const debitCancelRes = await handleMercadoPagoApi(
      new Request("https://www.adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId: debitOrderId, paymentId: debitPaymentId }),
      }),
      BASE_ENV,
    );
    expect(debitCancelRes.status).toBe(200);
    const debitCancelJson = (await debitCancelRes.json()) as {
      ok: boolean;
      notCharged?: boolean;
      cancelledBeforeCapture?: boolean;
      status?: string;
    };
    expect(debitCancelJson.ok).toBe(true);
    expect(debitCancelJson.notCharged).toBe(true);
    expect(debitCancelJson.cancelledBeforeCapture).toBe(true);
    expect(debitCancelJson.status).toBe("cancelled");

    // Agora testa Cartão de Crédito approved com 1 falha transitória 503 -> retry automático com sucesso!
    const creditOrderId = "ped-credito-retry-1";
    const creditPaymentId = "190987800222";
    let refundPostAttempts = 0;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: creditOrderId,
              total: 89.9,
              status: "CANCELADO",
              cliente: {
                id: "cli-cliente-credito-1",
                pagamento: {
                  gateway: "MERCADO_PAGO",
                  status: "ESTORNO_SOLICITADO",
                  externalPaymentId: creditPaymentId,
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === `https://api.mercadopago.com/v1/payments/${creditPaymentId}` && !init?.method) {
        return new Response(
          JSON.stringify({
            id: Number(creditPaymentId),
            status: "approved",
            external_reference: creditOrderId,
            transaction_amount: 89.9,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (
        url === `https://api.mercadopago.com/v1/payments/${creditPaymentId}/refunds` &&
        init?.method === "POST"
      ) {
        refundPostAttempts += 1;
        if (refundPostAttempts === 1) {
          return new Response(JSON.stringify({ message: "temporary lock" }), {
            status: 503,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ id: 991122, status: "approved", amount: 89.9 }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;

    const creditRefundRes = await handleMercadoPagoApi(
      new Request("https://www.adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId: creditOrderId, paymentId: creditPaymentId }),
      }),
      BASE_ENV,
    );
    expect(creditRefundRes.status).toBe(200);
    const creditJson = (await creditRefundRes.json()) as { ok: boolean; refundId?: string };
    expect(creditJson.ok).toBe(true);
    expect(creditJson.refundId).toBe("991122");
    expect(refundPostAttempts).toBe(2);
  });
});

describe("Estorno automático PIX/Cartão no Mercado Pago", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetRateLimitForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    try {
      window.sessionStorage.clear();
    } catch {
      // ignore
    }
    vi.restoreAllMocks();
  });

  it("create-pix retorna refundToken + cookie HttpOnly e permite estorno imediato pelo cliente", async () => {
    const orderId = "ped-1795305320603";
    const paymentId = "190987710586";

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.mercadopago.com/v1/payments" && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: Number(paymentId),
            status: "pending",
            status_detail: "pending_waiting_transfer",
            external_reference: orderId,
            point_of_interaction: {
              transaction_data: {
                qr_code: "000201010212...",
                qr_code_base64: "iVBORw0KGgo=",
              },
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 9.69,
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
            transaction_amount: 9.69,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (
        url === `https://api.mercadopago.com/v1/payments/${paymentId}/refunds` &&
        init?.method === "POST"
      ) {
        return new Response(
          JSON.stringify({ id: 3531814835, status: "approved", amount: 9.69 }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${init?.method ?? "GET"} ${url}`);
    });
    globalThis.fetch = fetchMock as typeof fetch;

    // 1. Cria Pix
    const createRes = await handleMercadoPagoApi(
      new Request("https://www.adegadavila19.com.br/api/mercadopago/create-pix", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId, amount: 9.69, payerName: "Cliente Teste" }),
      }),
      BASE_ENV,
    );

    expect(createRes.status).toBe(200);
    const setCookie = createRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("adega_customer_refunds=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Domain=.adegadavila19.com.br");

    const createData = (await createRes.json()) as {
      ok: boolean;
      mpPaymentId: string;
      refundToken: string;
    };
    expect(createData.ok).toBe(true);
    expect(createData.refundToken).toBeTruthy();

    // 2. Estorna usando o refundToken salvo pelo cliente
    const refundRes1 = await handleMercadoPagoApi(
      new Request("https://www.adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.adegadavila19.com.br",
        },
        body: JSON.stringify({
          orderId,
          paymentId: createData.mpPaymentId,
          refundToken: createData.refundToken,
        }),
      }),
      BASE_ENV,
    );
    expect(refundRes1.status).toBe(200);
    const refundJson1 = (await refundRes1.json()) as { ok: boolean; refundId?: string };
    expect(refundJson1.ok).toBe(true);
    expect(refundJson1.refundId).toBe("3531814835");

    // 3. Estorna SEM refundToken no body, usando apenas o cookie HttpOnly (ex: localStorage limpo / troca www -> apex)
    const cookiePair = setCookie.split(";")[0] ?? "";
    const refundRes2 = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
          cookie: cookiePair,
        },
        body: JSON.stringify({
          orderId,
          paymentId: createData.mpPaymentId,
        }),
      }),
      { ...BASE_ENV, STAFF_ACCESS_PIN: "9999" },
    );
    expect(refundRes2.status).toBe(200);
  });

  it("permite estorno pelo motoboy quando PIN não está configurado e Supabase+MP confirmam pedido CANCELADO", async () => {
    const orderId = "ped-motoboy-cancel-1";
    const paymentId = "190987710999";

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://example.supabase.co/rest/v1/orders?id=eq.") && !init?.method) {
        return new Response(
          JSON.stringify([
            {
              id: orderId,
              total: 25.0,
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
            transaction_amount: 25.0,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (
        url === `https://api.mercadopago.com/v1/payments/${paymentId}/refunds` &&
        init?.method === "POST"
      ) {
        return new Response(
          JSON.stringify({ id: 777123, status: "approved", amount: 25.0 }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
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
    const data = (await res.json()) as { ok: boolean; refundId?: string };
    expect(data.ok).toBe(true);
    expect(data.refundId).toBe("777123");
  });

  it("bloqueia estorno de pedido já ENTREGUE (409) e exige auth quando STAFF_ACCESS_PIN está ativo (401)", async () => {
    const orderId = "ped-entregue-1";
    const paymentId = "190987710111";

    // 1. Com STAFF_ACCESS_PIN configurado e sem token/cookie -> 401
    const unauthRes = await handleMercadoPagoApi(
      new Request("https://adegadavila19.com.br/api/mercadopago/refund", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://adegadavila19.com.br",
        },
        body: JSON.stringify({ orderId, paymentId }),
      }),
      { ...BASE_ENV, STAFF_ACCESS_PIN: "1234" },
    );
    expect(unauthRes.status).toBe(401);

    // 2. Pedido já ENTREGUE -> 409 mesmo sem PIN
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify([
          {
            id: orderId,
            status: "ENTREGUE",
            cliente: { pagamento: { externalPaymentId: paymentId, status: "PAGO" } },
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    ) as typeof fetch;

    const deliveredRes = await handleMercadoPagoApi(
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
    expect(deliveredRes.status).toBe(409);
  });
});
