import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADEGA_ORIGIN } from "@/lib/routeOrder";
import type { Pedido } from "@/lib/store";

const mocks = vi.hoisted(() => ({
  orders: [] as Pedido[],
  release: vi.fn(() => true),
  accept: vi.fn(() => undefined as Pedido | undefined),
  updateDistance: vi.fn(),
  reopen: vi.fn(),
  cancel: vi.fn(),
  deleteOrder: vi.fn(),
  clearCancelled: vi.fn(),
  retryRefund: vi.fn(),
  setDriverLiveSnapshot: vi.fn(),
  clearDriverLiveSnapshot: vi.fn(),
  updateActiveDeliveriesDriverLocation: vi.fn(),
  updateOrderClienteCoords: vi.fn(),
  geocodeAppAddress: vi.fn(),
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

vi.mock("@/components/StaffAuthGate", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  fetchStaffSessionStatus: vi.fn(),
}));
vi.mock("@/lib/staffSession", () => ({ getInitialStaffSessionFn: vi.fn() }));
vi.mock("@/lib/notifications", () => ({
  playOrderAlertSound: vi.fn(),
  sendBrowserNotification: vi.fn(),
}));
vi.mock("@/lib/geocode", () => ({
  geocodeAppAddress: mocks.geocodeAppAddress,
}));

vi.mock("@/lib/store", async (orig) => {
  const actual = await orig<typeof import("@/lib/store")>();
  return {
    ...actual,
    useStore: () => ({
      orders: mocks.orders,
      driver: { nome: "Marcos", veiculo: "Honda CG 160" },
      products: actual.PRODUCTS,
    }),
    releaseOrderFromStore: mocks.release,
    acceptOrderForDelivery: mocks.accept,
    updateOrderDistance: mocks.updateDistance,
    resetGeofenceCacheForOrder: mocks.reopen,
    cancelOrderDelivery: mocks.cancel,
    deleteOrder: mocks.deleteOrder,
    clearCancelledOrders: mocks.clearCancelled,
    retryOrderRefund: mocks.retryRefund,
    setDriverLiveSnapshot: mocks.setDriverLiveSnapshot,
    clearDriverLiveSnapshot: mocks.clearDriverLiveSnapshot,
    updateActiveDeliveriesDriverLocation: mocks.updateActiveDeliveriesDriverLocation,
    updateOrderClienteCoords: mocks.updateOrderClienteCoords,
  };
});

function makeOrder(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: overrides.id ?? "ops-ord-1",
    codigo: overrides.codigo ?? "#0100",
    clienteId: "cli-1",
    status: overrides.status ?? "EM_ROTA",
    criadoEm: overrides.criadoEm ?? "2026-12-27T12:00:00.000Z",
    notificadoGeofence: false,
    metodoPgto: "PAGAR_NA_ENTREGA",
    pagamento: { status: "NAO_APLICAVEL", gateway: "MANUAL" },
    subtotal: 40,
    frete: 5,
    total: 45,
    distanciaMetros: 1200,
    itens: [{ productId: 1, name: "Heineken", price: 10, qty: 4, emoji: "🍺" }],
    cliente: {
      id: "cli-1",
      nome: "Maria Ops",
      email: "maria@example.com",
      telefone: "19999998888",
      dataNasc: "1995-01-01",
      endereco: "Rua B, 200 • Centro - Hortolândia/SP • CEP 13184-000",
      lat: -22.86,
      lng: -47.21,
      localizacaoPrecisa: true,
      criadoEm: "2026-12-27T12:00:00.000Z",
    },
    ...overrides,
  };
}

describe("ops post-migration recheck (/motoboy & /pedidos)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.orders = [];
    mocks.release.mockImplementation(() => true);
    mocks.geocodeAppAddress.mockResolvedValue(null);
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition: vi.fn(() => 1),
        clearWatch: vi.fn(),
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("motoboy displays error alert on ORDER_SYNC_ERROR_EVENT and avoids duplicate delivery on rapid double-tap", { timeout: 15000 }, async () => {
    window.history.replaceState(null, "", "/motoboy?aba=em_rota");
    const openSpy = vi.spyOn(window, "open").mockReturnValue({} as Window);
    mocks.orders = [
      makeOrder({ id: "ops-deliv-1", codigo: "#0101", status: "EM_ROTA" }),
      makeOrder({ id: "ops-deliv-2", codigo: "#0102", status: "EM_ROTA" }),
    ];

    const { ORDER_SYNC_ERROR_EVENT } = await import("@/lib/store");
    const mod = await import("@/routes/motoboy");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    render(<Comp />);

    const deliverButtons = screen.getAllByRole("button", { name: /Entregue • Próxima Rota/ });
    fireEvent.click(deliverButtons[0]!);

    const confirmBtn = screen.getByRole("button", { name: /Sim, foi entregue/ });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(mocks.updateDistance).toHaveBeenCalledTimes(1);
    expect(mocks.updateDistance).toHaveBeenCalledWith("ops-deliv-1", 0);
    expect(openSpy).toHaveBeenCalledTimes(1);

    // Simula falha ao sincronizar no servidor (/api/orders/update)
    fireEvent(
      window,
      new CustomEvent(ORDER_SYNC_ERROR_EVENT, {
        detail: { orderId: "ops-deliv-1", message: "Sessão expirada (401)" },
      }),
    );

    expect(
      screen.getByText(/Falha ao sincronizar entrega: Sessão expirada \(401\)/),
    ).toBeInTheDocument();

    // Após erro no servidor para ops-deliv-1, o botão volta a aceitar nova tentativa
    fireEvent.click(screen.getAllByRole("button", { name: /Entregue • Próxima Rota/ })[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Sim, foi entregue/ }));
    expect(mocks.updateDistance).toHaveBeenCalledTimes(2);
  });

  it("motoboy completes in-flight geocode even if orders array updates while fetching", { timeout: 15000 }, async () => {
    window.history.replaceState(null, "", "/motoboy?aba=em_rota");
    let resolveGeo!: (val: { lat: number; lng: number; exact: boolean } | null) => void;
    mocks.geocodeAppAddress.mockImplementation(
      () =>
        new Promise((res) => {
          resolveGeo = res;
        }),
    );

    const baseOrder = makeOrder({
      id: "ops-geo-1",
      codigo: "#0103",
      status: "EM_ROTA",
      cliente: {
        ...makeOrder().cliente,
        lat: ADEGA_ORIGIN.lat,
        lng: ADEGA_ORIGIN.lng,
        localizacaoPrecisa: false,
      },
    });
    mocks.orders = [baseOrder];

    const mod = await import("@/routes/motoboy");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    const view = render(<Comp />);

    await waitFor(() => expect(mocks.geocodeAppAddress).toHaveBeenCalledTimes(1));

    // Simula tick de GPS atualizando orders antes da resposta do geocode
    mocks.orders = [
      {
        ...baseOrder,
        entregador: {
          id: "drv-1",
          nome: "Marcos",
          veiculo: "CG",
          cnh: "123456",
          placa: "ABC-1234",
          disponivel: true,
          backgroundGeoAtivo: true,
          antiGpsFakeOk: true,
          lat: -22.87,
          lng: -47.21,
          gpsAtualizadoEm: new Date().toISOString(),
        },
      },
    ];
    view.rerender(<Comp />);

    await act(async () => {
      resolveGeo({ lat: -22.8615, lng: -47.2125, exact: true });
    });

    await waitFor(() =>
      expect(mocks.updateOrderClienteCoords).toHaveBeenCalledWith(
        "ops-geo-1",
        -22.8615,
        -47.2125,
        false,
      ),
    );
  });

  it("pedidos shows offline alert and unlocks releasingIds on ORDER_SYNC_ERROR_EVENT", { timeout: 15000 }, async () => {
    mocks.orders = [makeOrder({ id: "ops-ped-1", codigo: "#0104", status: "PENDENTE" })];

    const { ORDER_SYNC_ERROR_EVENT } = await import("@/lib/store");
    const mod = await import("@/routes/pedidos");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    render(<Comp />);

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/Sem conexão com a internet/);

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("#0104"));
    fireEvent.click(screen.getByRole("checkbox"));
    const sendBtn = screen.getByRole("button", { name: /^Enviar para o Motoboy$/ });
    fireEvent.click(sendBtn);
    expect(mocks.release).toHaveBeenCalledTimes(1);

    fireEvent(
      window,
      new CustomEvent(ORDER_SYNC_ERROR_EVENT, {
        detail: { orderId: "ops-ped-1", message: "Erro 502" },
      }),
    );

    expect(screen.getByText(/Falha ao sincronizar pedido: Erro 502/)).toBeInTheDocument();

    // Reabre o card, confere novamente e confirma que releasingIdsRef não ficou travado após o erro de sync
    fireEvent.click(screen.getByText("#0104"));
    fireEvent.click(screen.getByRole("checkbox"));
    const retryBtn = screen.getByRole("button", { name: /^Enviar para o Motoboy$/ });
    expect(retryBtn).not.toBeDisabled();
    fireEvent.click(retryBtn);
    expect(mocks.release).toHaveBeenCalledTimes(2);
  });
});
