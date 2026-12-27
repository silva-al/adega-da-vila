import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => ({
    options: opts,
    useLoaderData: () => null,
  }),
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/notifications", () => ({
  playOrderAlertSound: vi.fn(),
  sendBrowserNotification: vi.fn(),
  sendCustomerNotification: vi.fn(),
}));

vi.mock("@/lib/geocode", () => ({
  geocodeAppAddress: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/payments")>();
  return {
    ...actual,
    isMercadoPagoConfigured: true,
  };
});

import {
  PRODUCTS,
  createNewOrder,
  deleteOrder,
  getMyOrderIds,
  rememberMyOrderId,
} from "@/lib/store";
import { Route as IndexRoute } from "@/routes/index";

const IndexPage = IndexRoute.options.component as React.ComponentType;

const SAVED_ADDRESS_FIXTURE = {
  customerName: "Cliente Pix",
  customerPhone: "(19) 99999-7777",
  cep: "13183-354",
  street: "Rua do Ancis",
  addressNumber: "182",
  complement: "",
  referencePoint: "",
  neighborhood: "Jardim Boa Esperança",
  cityUf: "Hortolândia/SP",
  customAddress: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
};

function setDocumentVisibility(hidden: boolean) {
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hidden,
  });
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => (hidden ? "hidden" : "visible"),
  });
}

function setupPendingPixFixture(baseNow: number, idSuffix: string) {
  const product = PRODUCTS[0]!;
  window.localStorage.setItem("adega_age_verified_18", "true");
  window.localStorage.setItem("adega_cart_v1", JSON.stringify({ [product.id]: 1 }));
  window.localStorage.setItem("adega_address_v2", JSON.stringify(SAVED_ADDRESS_FIXTURE));

  const order = createNewOrder({
    id: `ped-pix-${idSuffix}`,
    nome: SAVED_ADDRESS_FIXTURE.customerName,
    telefone: SAVED_ADDRESS_FIXTURE.customerPhone,
    endereco: SAVED_ADDRESS_FIXTURE.customAddress,
    lat: -22.849534,
    lng: -47.199543,
    subtotal: 20,
    frete: 5,
    metodoPgto: "PIX",
    pagamento: {
      gateway: "MERCADO_PAGO",
      status: "PENDENTE",
      externalPaymentId: `mp-${idSuffix}`,
    },
    itens: [
      {
        productId: product.id,
        name: product.name,
        price: 20,
        qty: 1,
        emoji: "🍺",
      },
    ],
    distanciaKm: 1.0,
  });
  rememberMyOrderId(order.id);

  window.localStorage.setItem(
    "adega_pending_pix_v1",
    JSON.stringify({
      orderId: order.id,
      orderCode: order.codigo,
      mpPaymentId: `mp-${idSuffix}`,
      qrCode: "00020101021226580014br.gov.bcb.pix",
      qrCodeBase64: "",
      amount: 25,
      expiresAt: new Date(baseNow + 30 * 60_000).toISOString(),
    }),
  );
  window.history.replaceState({}, "", "/?sacola=1");
  return order;
}

describe("Recheck Loja — Confirmação rápida de PIX no celular e sincronização", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useRealTimers();
    setDocumentVisibility(false);
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    setDocumentVisibility(false);
    globalThis.fetch = originalFetch;
    for (const id of getMyOrderIds()) {
      deleteOrder(id);
    }
    vi.restoreAllMocks();
  });

  it(
    "pausa polling quando aba vai para segundo plano (app do banco) e confirma IMEDIATAMENTE ao voltar via visibilitychange",
    async () => {
      vi.useFakeTimers();
      const baseNow = new Date("2026-12-27T14:00:00.000Z").getTime();
      vi.setSystemTime(baseNow);

      const order = setupPendingPixFixture(baseNow, "vis-1");

      let statusCalls = 0;
      let shouldBePaid = false;
      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/mercadopago/payment-status")) {
          statusCalls += 1;
          return new Response(
            JSON.stringify({ ok: true, paid: shouldBePaid, syncedToDb: shouldBePaid }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch;

      render(<IndexPage />);

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(1);

      // Cliente sai do navegador para pagar no app do banco
      act(() => {
        setDocumentVisibility(true);
        document.dispatchEvent(new Event("visibilitychange"));
      });

      const callsWhenHidden = statusCalls;
      await act(async () => {
        vi.advanceTimersByTime(10_000);
        await Promise.resolve();
      });
      // Enquanto oculto, NÃO desperdiça bateria nem rate limit
      expect(statusCalls).toBe(callsWhenHidden);

      // Cliente pagou no app do banco e voltou para o navegador
      shouldBePaid = true;
      await act(async () => {
        setDocumentVisibility(false);
        document.dispatchEvent(new Event("visibilitychange"));
        for (let i = 0; i < 8; i++) {
          await Promise.resolve();
        }
      });

      // Verificou IMEDIATAMENTE (sem avançar nenhum timer!) e confirmou na tela
      expect(statusCalls).toBe(callsWhenHidden + 1);
      expect(screen.getByText(/PEDIDO CONFIRMADO/i)).toBeInTheDocument();
      expect(screen.getByText(order.codigo)).toBeInTheDocument();
    },
    20000,
  );

  it(
    "usa polling adaptativo (2000ms nos primeiros 2 min, depois 3000ms) e dispara imediatamente em focus/online",
    async () => {
      vi.useFakeTimers();
      const baseNow = new Date("2026-12-27T14:10:00.000Z").getTime();
      vi.setSystemTime(baseNow);

      setupPendingPixFixture(baseNow, "adapt-1");

      let statusCalls = 0;
      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/mercadopago/payment-status")) {
          statusCalls += 1;
          return new Response(JSON.stringify({ ok: true, paid: false }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch;

      render(<IndexPage />);

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(1);

      // 2000ms dentro dos primeiros 2 minutos dispara nova consulta
      await act(async () => {
        vi.advanceTimersByTime(2_000);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(2);

      // Evento focus dispara imediatamente sem aguardar o próximo ciclo
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(3);

      // Avança além de 2 minutos para testar desaceleração para 3000ms
      await act(async () => {
        vi.setSystemTime(baseNow + 125_000);
        vi.advanceTimersByTime(2_000);
        await Promise.resolve();
        await Promise.resolve();
      });
      const callsAfterTwoMin = statusCalls;

      // Com 2000ms ainda não deve ter disparado (agora o intervalo é 3000ms)
      await act(async () => {
        vi.advanceTimersByTime(2_000);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(callsAfterTwoMin);

      // Com mais 1000ms (total 3000ms) dispara
      await act(async () => {
        vi.advanceTimersByTime(1_000);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(callsAfterTwoMin + 1);
    },
    20000,
  );

  it(
    "confirma UI imediatamente quando paid=true mesmo com syncedToDb=false e re-sincroniza em background até syncedToDb=true",
    async () => {
      vi.useFakeTimers();
      const baseNow = new Date("2026-12-27T14:20:00.000Z").getTime();
      vi.setSystemTime(baseNow);

      setupPendingPixFixture(baseNow, "resync-1");

      let statusCalls = 0;
      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/mercadopago/payment-status")) {
          statusCalls += 1;
          const syncedToDb = statusCalls >= 2;
          return new Response(
            JSON.stringify({ ok: true, paid: true, syncedToDb }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch;

      render(<IndexPage />);

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      // UI confirmou IMEDIATAMENTE na 1ª resposta mesmo com syncedToDb: false
      expect(statusCalls).toBe(1);
      expect(screen.getByText(/PEDIDO CONFIRMADO/i)).toBeInTheDocument();

      // Re-sincronização em background roda após o primeiro backoff e conclui com syncedToDb: true
      await act(async () => {
        vi.advanceTimersByTime(2_000);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(2);

      // Depois de syncedToDb: true, para de chamar em background
      await act(async () => {
        vi.advanceTimersByTime(20_000);
        await Promise.resolve();
      });
      expect(statusCalls).toBe(2);
    },
    20000,
  );

  it(
    "botão 'Já paguei • Verificar agora' dá feedback imediato, não trava quando ainda pendente e confirma ao aprovar",
    async () => {
      const baseNow = Date.now();
      setupPendingPixFixture(baseNow, "manual-1");

      let callNum = 0;
      let resolveManualCheck: ((res: Response) => void) | null = null;

      globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/mercadopago/payment-status")) {
          callNum += 1;
          if (callNum === 1) {
            return Promise.resolve(
              new Response(JSON.stringify({ ok: true, paid: false }), {
                status: 200,
                headers: { "content-type": "application/json" },
              }),
            );
          }
          if (callNum === 2) {
            return new Promise<Response>((resolve) => {
              resolveManualCheck = resolve;
            });
          }
          return Promise.resolve(
            new Response(JSON.stringify({ ok: true, paid: true, syncedToDb: true }), {
              status: 200,
              headers: { "content-type": "application/json" },
            }),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        );
      }) as typeof fetch;

      render(<IndexPage />);

      const cartDialog = await screen.findByRole("dialog", { name: "Sua Sacola" });
      const checkBtn = within(cartDialog).getByRole("button", {
        name: /Já paguei.*Verificar agora/i,
      });

      fireEvent.click(checkBtn);
      expect(checkBtn).toBeDisabled();
      expect(checkBtn).toHaveTextContent(/Verificando pagamento/i);

      // Resolve primeira verificação manual ainda como pendente: botão deve destravar e mostrar feedback
      await act(async () => {
        resolveManualCheck?.(
          new Response(JSON.stringify({ ok: true, paid: false }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(checkBtn).not.toBeDisabled();
      expect(within(cartDialog).getByRole("status")).toHaveTextContent(
        /ainda não identificado|continuamos verificando/i,
      );

      // Segundo clique manual: banco já aprovou -> confirma imediatamente
      fireEvent.click(checkBtn);
      expect(await screen.findByText(/PEDIDO CONFIRMADO/i)).toBeInTheDocument();
    },
    20000,
  );

  it(
    "awaitingOnlineOrdersKey (fora da sacola): dispara verificação imediata em pageshow/online e confirma pedido",
    async () => {
      vi.useFakeTimers();
      const baseNow = new Date("2026-12-27T14:30:00.000Z").getTime();
      vi.setSystemTime(baseNow);

      const product = PRODUCTS[0]!;
      window.localStorage.setItem("adega_age_verified_18", "true");
      const order = createNewOrder({
        id: "ped-online-wake-1",
        nome: SAVED_ADDRESS_FIXTURE.customerName,
        telefone: SAVED_ADDRESS_FIXTURE.customerPhone,
        endereco: SAVED_ADDRESS_FIXTURE.customAddress,
        lat: -22.849534,
        lng: -47.199543,
        subtotal: 20,
        frete: 5,
        metodoPgto: "PIX",
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PENDENTE",
          externalPaymentId: "mp-online-wake-1",
        },
        itens: [
          {
            productId: product.id,
            name: product.name,
            price: 20,
            qty: 1,
            emoji: "🍺",
          },
        ],
        distanciaKm: 1.0,
      });
      rememberMyOrderId(order.id);
      window.history.replaceState({}, "", "/");

      let statusCalls = 0;
      let paidNow = false;
      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/mercadopago/payment-status")) {
          statusCalls += 1;
          return new Response(
            JSON.stringify({ ok: true, paid: paidNow, syncedToDb: paidNow }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch;

      render(<IndexPage />);

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(statusCalls).toBe(1);

      // Volta conectividade (online) ou pageshow com pagamento já aprovado -> dispara imediatamente
      paidNow = true;
      await act(async () => {
        window.dispatchEvent(new Event("online"));
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(statusCalls).toBe(2);
      expect(screen.getByText(/Pagamento confirmado! Pedido/i)).toBeInTheDocument();
    },
    20000,
  );
});
