import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type React from "react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGeocodeAppAddress, mockLiveMapMount, mockLiveMapUnmount } = vi.hoisted(() => ({
  mockGeocodeAppAddress: vi.fn(),
  mockLiveMapMount: vi.fn(),
  mockLiveMapUnmount: vi.fn(),
}));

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
  geocodeAppAddress: (...args: unknown[]) => mockGeocodeAppAddress(...args),
}));

vi.mock("@/lib/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/payments")>();
  return {
    ...actual,
    isMercadoPagoConfigured: true,
  };
});

vi.mock("@/components/LiveDeliveryMap", () => ({
  default: function MockLiveDeliveryMap({ destAddress }: { destAddress: string }) {
    useEffect(() => {
      mockLiveMapMount(destAddress);
      return () => {
        mockLiveMapUnmount(destAddress);
      };
      // Intencionalmente com [] para garantir que unmount/remount só ocorra via key={trackingOrder.id}
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return <div data-testid="mock-live-delivery-map">{destAddress}</div>;
  },
}));

import AgeVerificationModal from "@/components/AgeVerificationModal";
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
  customerName: "Cliente Teste",
  customerPhone: "(19) 99999-8888",
  cep: "13183-354",
  street: "Rua do Ancis",
  addressNumber: "182",
  complement: "",
  referencePoint: "",
  neighborhood: "Jardim Boa Esperança",
  cityUf: "Hortolândia/SP",
  customAddress: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
};

describe("Auditoria Loja — AgeVerificationModal e src/routes/index.tsx", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useRealTimers();
    mockGeocodeAppAddress.mockReset();
    mockGeocodeAppAddress.mockResolvedValue(null);
    mockLiveMapMount.mockReset();
    mockLiveMapUnmount.mockReset();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/");
    document.body.style.overflow = "";
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("open-meteo")) {
        return new Response(
          JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }
      return new Response(JSON.stringify({ ok: true, paid: false }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
    document.body.style.overflow = "";
    for (const id of getMyOrderIds()) {
      deleteOrder(id);
    }
    vi.restoreAllMocks();
  });

  it("AgeVerificationModal: trava scroll, foca botão principal, bloqueia Escape e mantém focus trap com Tab/Shift+Tab", () => {
    document.body.style.overflow = "auto";
    const onConfirm = vi.fn();
    const { unmount } = render(<AgeVerificationModal onConfirm={onConfirm} />);

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby", "age-gate-title");
    expect(dialog).toHaveAttribute("aria-describedby", "age-gate-desc");
    expect(document.body.style.overflow).toBe("hidden");

    const confirmBtn = screen.getByRole("button", { name: /SIM, TENHO 18 ANOS OU MAIS/i });
    const denyBtn = screen.getByRole("button", { name: /NÃO TENHO 18 ANOS/i });
    expect(document.activeElement).toBe(confirmBtn);

    // Escape não fecha e não confirma
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onConfirm).not.toHaveBeenCalled();

    // Shift+Tab no primeiro botão volta para o último
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(denyBtn);

    // Tab no último botão volta para o primeiro
    fireEvent.keyDown(document, { key: "Tab", shiftKey: false });
    expect(document.activeElement).toBe(confirmBtn);

    // Negar exibe alerta legal sem confirmar
    fireEvent.click(denyBtn);
    expect(screen.getByRole("alert")).toHaveTextContent(/Acesso restrito a maiores de 18 anos/i);
    expect(onConfirm).not.toHaveBeenCalled();

    // Confirmar aciona callback
    fireEvent.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);

    // Desmontar restaura overflow original do body
    unmount();
    expect(document.body.style.overflow).toBe("auto");
  });

  it(
    "Checkout: trava duplo clique em Confirmar Pedido (Pagar na Entrega) durante verifyCheckoutAddressAsync",
    async () => {
      window.localStorage.setItem("adega_age_verified_18", "true");
      const firstProduct = PRODUCTS[0]!;
      window.localStorage.setItem("adega_cart_v1", JSON.stringify({ [firstProduct.id]: 2 }));
      window.localStorage.setItem("adega_address_v2", JSON.stringify(SAVED_ADDRESS_FIXTURE));
      window.history.replaceState({}, "", "/?sacola=1");

      let resolveGeo:
        | ((val: { lat: number; lng: number; exact: boolean } | null) => void)
        | null = null;
      mockGeocodeAppAddress.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveGeo = resolve;
          }),
      );

      render(<IndexPage />);

      const cartDialog = await screen.findByRole("dialog", { name: "Sua Sacola" });
      const payOnDeliveryBtn = within(cartDialog).getByRole("button", {
        name: /^Pagar na entrega$/i,
      });
      fireEvent.click(payOnDeliveryBtn);

      const submitBtn = within(cartDialog).getByRole("button", {
        name: /Confirmar Pedido \(Pagar na Entrega:/i,
      });

      // Dois cliques rápidos antes do geocode resolver
      fireEvent.click(submitBtn);
      fireEvent.click(submitBtn);

      expect(submitBtn).toBeDisabled();
      expect(submitBtn).toHaveTextContent(/Confirmando pedido/i);
      expect(mockGeocodeAppAddress).toHaveBeenCalledTimes(1);

      // Resolve o geocode e garante criação única do pedido
      await act(async () => {
        resolveGeo?.({ lat: -22.849534, lng: -47.199543, exact: true });
        await Promise.resolve();
      });

      await waitFor(() => {
        expect(getMyOrderIds().length).toBe(1);
      });
    },
    20000,
  );

  it(
    "Subtotal e sanitização do carrinho: calcula em centavos inteiros sem drift de float e descarta inválidos",
    async () => {
      window.localStorage.setItem("adega_age_verified_18", "true");
      // 0.1 + 0.2 em float puro gera 0.30000000000000004
      window.localStorage.setItem(
        "adega_combo_cart_v1",
        JSON.stringify([
          {
            uid: "combo-float-1",
            productId: PRODUCTS[0]!.id,
            name: "Combo Float A",
            image: PRODUCTS[0]!.image,
            price: 0.1,
            qty: 1,
            details: "Teste A",
          },
          {
            uid: "combo-float-2",
            productId: PRODUCTS[0]!.id,
            name: "Combo Float B",
            image: PRODUCTS[0]!.image,
            price: 0.2,
            qty: 1,
            details: "Teste B",
          },
          {
            uid: "combo-invalid",
            productId: PRODUCTS[0]!.id,
            name: "Inválido",
            image: "",
            price: -5,
            qty: 2,
            details: "Negativo",
          },
        ]),
      );
      window.localStorage.setItem(
        "adega_cart_v1",
        JSON.stringify({ "-1": 5, [PRODUCTS[0]!.id]: 0 }),
      );
      window.history.replaceState({}, "", "/?sacola=1");

      render(<IndexPage />);

      const cartDialog = await screen.findByRole("dialog", { name: "Sua Sacola" });
      expect(within(cartDialog).getByText(/Subtotal \(2 itens\)/i)).toBeInTheDocument();
      expect(within(cartDialog).getByText(/R\$\s*0,30/)).toBeInTheDocument();
      expect(within(cartDialog).queryByText(/Inválido/i)).not.toBeInTheDocument();
    },
    20000,
  );

  it(
    "PIX expiresAt: exibe contagem regressiva, mostra aviso ao vencer e interrompe polling",
    async () => {
      vi.useFakeTimers();
      const baseNow = new Date("2026-12-27T12:00:00.000Z").getTime();
      vi.setSystemTime(baseNow);

      window.localStorage.setItem("adega_age_verified_18", "true");
      window.localStorage.setItem("adega_cart_v1", JSON.stringify({ [PRODUCTS[0]!.id]: 1 }));
      window.localStorage.setItem("adega_address_v2", JSON.stringify(SAVED_ADDRESS_FIXTURE));
      window.localStorage.setItem(
        "adega_pending_pix_v1",
        JSON.stringify({
          orderId: "ped-pix-exp-1",
          orderCode: "#EXP1",
          mpPaymentId: "99887766",
          qrCode: "00020101021226580014br.gov.bcb.pix",
          qrCodeBase64: "",
          amount: 25,
          expiresAt: new Date(baseNow + 5_000).toISOString(),
        }),
      );
      window.history.replaceState({}, "", "/?sacola=1");

      const paymentStatusSignals: Array<AbortSignal | undefined> = [];
      globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/mercadopago/payment-status")) {
          paymentStatusSignals.push(init?.signal ?? undefined);
          return new Response(JSON.stringify({ ok: true, paid: false }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }) as typeof fetch;

      render(<IndexPage />);

      // Avança microtasks iniciais de hidratação e polling
      await act(async () => {
        await Promise.resolve();
      });

      const cartDialog = screen.getByRole("dialog", { name: "Sua Sacola" });
      expect(within(cartDialog).getByText(/Expira em 00:05/i)).toBeInTheDocument();
      expect(paymentStatusSignals.length).toBeGreaterThanOrEqual(1);
      expect(paymentStatusSignals[0]).toBeInstanceOf(AbortSignal);

      // Avança além do vencimento (6s)
      await act(async () => {
        vi.advanceTimersByTime(6_000);
        await Promise.resolve();
      });

      expect(within(cartDialog).getByRole("alert")).toHaveTextContent(
        /Este código Pix expirou/i,
      );
      expect(
        within(cartDialog).getByRole("button", { name: /Gerar novo QR Code Pix/i }),
      ).toBeInTheDocument();

      const callsAtExpiry = paymentStatusSignals.length;

      // Avança mais 15s e confirma que o polling parou completamente após expiração
      await act(async () => {
        vi.advanceTimersByTime(15_000);
        await Promise.resolve();
      });

      expect(paymentStatusSignals.length).toBe(callsAtExpiry);
    },
    25000,
  );

  it(
    "Polling PIX: AbortController cancela requisição in-flight e ignora resposta atrasada após trocar forma de pagamento",
    async () => {
      window.localStorage.setItem("adega_age_verified_18", "true");
      window.localStorage.setItem("adega_cart_v1", JSON.stringify({ [PRODUCTS[0]!.id]: 1 }));
      window.localStorage.setItem("adega_address_v2", JSON.stringify(SAVED_ADDRESS_FIXTURE));

      const order = createNewOrder({
        id: "ped-pix-abort-1",
        nome: "Cliente Teste",
        telefone: "19999998888",
        endereco: SAVED_ADDRESS_FIXTURE.customAddress,
        lat: -22.849534,
        lng: -47.199543,
        subtotal: 20,
        frete: 5,
        metodoPgto: "PIX",
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PENDENTE",
          externalPaymentId: "88776655",
        },
        itens: [
          {
            productId: PRODUCTS[0]!.id,
            name: PRODUCTS[0]!.name,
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
          mpPaymentId: "88776655",
          qrCode: "00020101021226580014br.gov.bcb.pix",
          qrCodeBase64: "",
          amount: 25,
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        }),
      );
      window.history.replaceState({}, "", "/?sacola=1");

      let capturedSignal: AbortSignal | undefined;
      let resolveDelayedStatus: ((res: Response) => void) | null = null;

      globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/mercadopago/payment-status")) {
          capturedSignal = init?.signal ?? undefined;
          return new Promise<Response>((resolve) => {
            resolveDelayedStatus = resolve;
          });
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({ current: { rain: 0, precipitation: 0, weather_code: 0 } }),
            {
              status: 200,
              headers: { "content-type": "application/json" },
            },
          ),
        );
      }) as typeof fetch;

      render(<IndexPage />);

      await waitFor(() => {
        expect(capturedSignal).toBeDefined();
      });
      expect(capturedSignal?.aborted).toBe(false);

      // Cliente troca para "Pagar na entrega" enquanto o poll ainda está em voo
      const cartDialog = screen.getByRole("dialog", { name: "Sua Sacola" });
      fireEvent.click(
        within(cartDialog).getByRole("button", { name: /^Pagar na entrega$/i }),
      );

      await waitFor(() => {
        expect(capturedSignal?.aborted).toBe(true);
      });

      // Resposta atrasada chega indicando paid: true — NÃO deve confirmar pedido nem exibir toast de Pix pago
      await act(async () => {
        resolveDelayedStatus?.(
          new Response(JSON.stringify({ ok: true, paid: true }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        );
        await Promise.resolve();
      });

      expect(screen.queryByText(/Pagamento Pix confirmado/i)).not.toBeInTheDocument();
    },
    20000,
  );

  it(
    "LiveDeliveryMap no modal de rastreio reinicia instância ao trocar de pedido (key={trackingOrder.id})",
    async () => {
      window.localStorage.setItem("adega_age_verified_18", "true");

      const order1 = createNewOrder({
        id: "ped-track-1",
        nome: "Cliente Teste",
        telefone: "19999998888",
        endereco: "Rua A, 100 • Centro - Hortolândia/SP",
        lat: -22.85,
        lng: -47.2,
        subtotal: 20,
        frete: 5,
        metodoPgto: "PAGAR_NA_ENTREGA",
        itens: [
          {
            productId: PRODUCTS[0]!.id,
            name: PRODUCTS[0]!.name,
            price: 20,
            qty: 1,
            emoji: "🍺",
          },
        ],
        distanciaKm: 1.0,
      });
      const order2 = createNewOrder({
        id: "ped-track-2",
        nome: "Cliente Teste",
        telefone: "19999998888",
        endereco: "Rua B, 200 • Vila Nova - Hortolândia/SP",
        lat: -22.86,
        lng: -47.21,
        subtotal: 30,
        frete: 5,
        metodoPgto: "PAGAR_NA_ENTREGA",
        itens: [
          {
            productId: PRODUCTS[0]!.id,
            name: PRODUCTS[0]!.name,
            price: 30,
            qty: 1,
            emoji: "🍺",
          },
        ],
        distanciaKm: 1.5,
      });
      rememberMyOrderId(order1.id);
      rememberMyOrderId(order2.id);

      window.history.replaceState({}, "", "/?pedidos=1");
      render(<IndexPage />);

      // Abre rastreio do primeiro pedido na lista de Meus Pedidos
      const trackButtons = await screen.findAllByRole("button", { name: /Acompanhar no mapa/i });
      expect(trackButtons.length).toBeGreaterThanOrEqual(2);

      fireEvent.click(trackButtons[0]!);
      const firstMap = await screen.findByTestId("mock-live-delivery-map");
      const firstAddress = firstMap.textContent ?? "";
      expect(mockLiveMapMount).toHaveBeenCalledWith(firstAddress);

      // Mantém o modal aberto e remove o pedido atual para trocar trackingOrder diretamente —
      // só com key={trackingOrder.id} o LiveDeliveryMap desmonta e remonta do zero
      const activeId = firstAddress.includes("Rua A") ? order1.id : order2.id;
      act(() => {
        deleteOrder(activeId);
      });

      await waitFor(() => {
        expect(mockLiveMapUnmount).toHaveBeenCalledWith(firstAddress);
      });
      const secondMap = await screen.findByTestId("mock-live-delivery-map");
      expect(secondMap.textContent).not.toBe(firstAddress);
      expect(mockLiveMapMount).toHaveBeenCalledWith(secondMap.textContent);
      expect(mockLiveMapMount).toHaveBeenCalledTimes(2);
    },
    20000,
  );
});
