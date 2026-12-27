import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADEGA_ORIGIN,
  getMapsTextDestination,
  getOrderDistanceKm,
  sortOrdersNearestToFarthest,
} from "@/lib/routeOrder";
import type { Pedido } from "@/lib/store";

const mocks = vi.hoisted(() => ({
  orders: [] as Pedido[],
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
  leafletMapRemove: vi.fn(),
  leafletFitBounds: vi.fn(),
  leafletPolylineSetLatLngs: vi.fn(),
  leafletPolyCreateCount: 0,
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

vi.mock("leaflet", () => {
  const makeLayer = () => ({
    addTo: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
    remove: vi.fn(),
    bindPopup: vi.fn().mockReturnThis(),
    setPopupContent: vi.fn().mockReturnThis(),
    setLatLng: vi.fn().mockReturnThis(),
    setOpacity: vi.fn().mockReturnThis(),
  });
  const makePolyline = () => {
    mocks.leafletPolyCreateCount += 1;
    return {
      addTo: vi.fn().mockReturnThis(),
      setLatLngs: mocks.leafletPolylineSetLatLngs,
      setStyle: vi.fn().mockReturnThis(),
    };
  };
  const mapInstance = {
    setView: vi.fn().mockReturnThis(),
    fitBounds: mocks.leafletFitBounds,
    invalidateSize: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    remove: mocks.leafletMapRemove,
  };
  const L = {
    map: vi.fn(() => mapInstance),
    tileLayer: vi.fn(() => makeLayer()),
    divIcon: vi.fn((opts) => opts),
    marker: vi.fn(() => makeLayer()),
    polyline: vi.fn(() => makePolyline()),
    latLngBounds: vi.fn((pts: [number, number][]) => ({ pts })),
  };
  return { default: L, ...L };
});

function makeOrder(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: overrides.id ?? "ord-1",
    codigo: overrides.codigo ?? "#0001",
    clienteId: "cli-1",
    status: overrides.status ?? "EM_ROTA",
    criadoEm: overrides.criadoEm ?? "2026-11-19T12:00:00.000Z",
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
      nome: "João Teste",
      email: "joao@example.com",
      telefone: "19999998888",
      dataNasc: "1995-01-01",
      endereco: "Rua A, 100 • Centro - Hortolândia/SP • CEP 13184-000",
      lat: -22.86,
      lng: -47.21,
      localizacaoPrecisa: true,
      criadoEm: "2026-11-19T12:00:00.000Z",
    },
    ...overrides,
  };
}

describe("routeOrder hardening", () => {
  it("preserves neighborhood names containing ' - ' in getMapsTextDestination", () => {
    const order = makeOrder({
      cliente: {
        ...makeOrder().cliente,
        endereco: "Rua X, 50 • Jardim São Paulo - Setor 2 - Hortolândia/SP • CEP 13184-000",
      },
    });
    expect(getMapsTextDestination(order)).toBe(
      "Rua X, 50 - Jardim São Paulo - Setor 2, Hortolândia - SP, 13184-000",
    );
  });

  it("sorts orders with NaN coordinates to the end without breaking sort order", () => {
    const badOrder = makeOrder({
      id: "bad",
      cliente: { ...makeOrder().cliente, lat: Number.NaN, lng: Number.NaN },
    });
    const nearOrder = makeOrder({
      id: "near",
      cliente: { ...makeOrder().cliente, lat: -22.871, lng: -47.214 },
    });
    const farOrder = makeOrder({
      id: "far",
      cliente: { ...makeOrder().cliente, lat: -22.85, lng: -47.2 },
    });
    const sorted = sortOrdersNearestToFarthest([badOrder, farOrder, nearOrder], ADEGA_ORIGIN);
    expect(sorted.map((o) => o.id)).toEqual(["near", "far", "bad"]);
  });

  it("computes getOrderDistanceKm relative to a custom driver origin", () => {
    const order = makeOrder({
      cliente: { ...makeOrder().cliente, lat: -22.86, lng: -47.21, localizacaoPrecisa: true },
    });
    const fromAdega = getOrderDistanceKm(order, {});
    const fromRightNextDoor = getOrderDistanceKm(order, {}, { lat: -22.86, lng: -47.21 });
    expect(fromAdega).toBeGreaterThan(1);
    expect(fromRightNextDoor).toBe(0);
  });
});

describe("LiveDeliveryMap cleanup & OSRM race protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.leafletPolyCreateCount = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("cleans up Leaflet map and aborts in-flight OSRM fetch on unmount", async () => {
    let capturedSignal: AbortSignal | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      capturedSignal = init?.signal as AbortSignal | undefined;
      return new Promise(() => {
        // stays pending until aborted
      });
    });

    const { default: LiveDeliveryMap } = await import("@/components/LiveDeliveryMap");
    const view = render(
      <LiveDeliveryMap
        driverLat={-22.87269}
        driverLng={-47.21411}
        destLat={-22.86}
        destLng={-47.21}
      />,
    );

    await waitFor(() => expect(capturedSignal).toBeDefined());
    expect(capturedSignal?.aborted).toBe(false);

    view.unmount();
    expect(capturedSignal?.aborted).toBe(true);
    expect(mocks.leafletMapRemove).toHaveBeenCalledTimes(1);
  });

  it("aborts stale OSRM fetch so an older response cannot overwrite a newer route", async () => {
    const pending: Array<{
      signal: AbortSignal;
      resolve: (res: Response) => void;
    }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      return new Promise<Response>((resolve) => {
        pending.push({ signal: init?.signal as AbortSignal, resolve });
      });
    });

    const { default: LiveDeliveryMap } = await import("@/components/LiveDeliveryMap");
    const view = render(
      <LiveDeliveryMap
        driverLat={-22.87269}
        driverLng={-47.21411}
        destLat={-22.86}
        destLng={-47.21}
      />,
    );

    await waitFor(() => expect(pending.length).toBe(1));

    // Destination switches significantly (different order) before first OSRM resolves
    view.rerender(
      <LiveDeliveryMap
        driverLat={-22.87269}
        driverLng={-47.21411}
        destLat={-22.84}
        destLng={-47.19}
      />,
    );

    await waitFor(() => expect(pending.length).toBe(2));
    expect(pending[0]!.signal.aborted).toBe(true);
    expect(pending[1]!.signal.aborted).toBe(false);

    // Resolve the second (latest) OSRM response first, then resolve the aborted stale one
    await act(async () => {
      pending[1]!.resolve(
        new Response(
          JSON.stringify({
            routes: [{ geometry: { coordinates: [[-47.21411, -22.87269], [-47.19, -22.84]] } }],
          }),
          { status: 200 },
        ),
      );
      pending[0]!.resolve(
        new Response(
          JSON.stringify({
            routes: [{ geometry: { coordinates: [[-47.21411, -22.87269], [-47.21, -22.86]] } }],
          }),
          { status: 200 },
        ),
      );
    });

    // Only the latest route should have been drawn
    expect(mocks.leafletPolyCreateCount).toBe(2); // halo + line once
    expect(mocks.leafletPolylineSetLatLngs).not.toHaveBeenCalled();
  });
});

describe("Motoboy mobile GPS, offline resilience & delivery/payment confirmation", () => {
  let watchSuccessCb: PositionCallback | null = null;
  let watchErrorCb: PositionErrorCallback | null = null;
  const clearWatchMock = vi.fn();
  const watchPositionMock = vi.fn((ok: PositionCallback, err?: PositionErrorCallback) => {
    watchSuccessCb = ok;
    watchErrorCb = err ?? null;
    return 42;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.history.replaceState(null, "", "/motoboy?aba=em_rota");
    watchSuccessCb = null;
    watchErrorCb = null;
    mocks.geocodeAppAddress.mockResolvedValue(null);

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition: watchPositionMock,
        clearWatch: clearWatchMock,
      },
    });
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("clears watchPosition on unmount, ignores NaN accuracy, and handles low_accuracy + PERMISSION_DENIED", async () => {
    mocks.orders = [makeOrder({ status: "EM_ROTA" })];
    const mod = await import("@/routes/motoboy");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    const view = render(<Comp />);

    expect(watchPositionMock).toHaveBeenCalledTimes(1);

    // 1) Good fix with NaN accuracy should not pass NaN to setDriverLiveSnapshot
    act(() => {
      watchSuccessCb?.({
        coords: {
          latitude: -22.87269,
          longitude: -47.21411,
          accuracy: Number.NaN,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });

    expect(mocks.setDriverLiveSnapshot).toHaveBeenCalledWith(-22.87269, -47.21411, undefined);
    expect(screen.getByText(/GPS ao vivo ativo/)).toBeInTheDocument();

    // 2) Low accuracy transitions to warning and allows retry
    act(() => {
      watchSuccessCb?.({
        coords: {
          latitude: -22.87269,
          longitude: -47.21411,
          accuracy: 300,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });

    expect(screen.getByText(/Sinal GPS fraco \(±300m\)/)).toBeInTheDocument();

    // 3) Permission denied shows specific message and clears snapshot
    act(() => {
      watchErrorCb?.({
        code: 1,
        message: "User denied Geolocation",
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    expect(mocks.clearDriverLiveSnapshot).toHaveBeenCalled();
    expect(screen.getByText(/Permissão de GPS negada/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Atualizar GPS/ }));
    expect(clearWatchMock).toHaveBeenCalledWith(42);
    expect(watchPositionMock).toHaveBeenCalledTimes(2);

    view.unmount();
    expect(clearWatchMock).toHaveBeenCalledTimes(2);
  });

  it("shows offline banner when connection drops and retries failed geocodes when online returns", async () => {
    mocks.geocodeAppAddress
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce({ lat: -22.861, lng: -47.211, exact: true });

    mocks.orders = [
      makeOrder({
        id: "ord-geo-retry",
        status: "EM_ROTA",
        cliente: {
          ...makeOrder().cliente,
          lat: ADEGA_ORIGIN.lat,
          lng: ADEGA_ORIGIN.lng,
          localizacaoPrecisa: false,
        },
      }),
    ];

    const mod = await import("@/routes/motoboy");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    render(<Comp />);

    await waitFor(() => expect(mocks.geocodeAppAddress).toHaveBeenCalledTimes(1));

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/Sem conexão com a internet/);

    act(() => {
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => expect(mocks.geocodeAppAddress).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(mocks.updateOrderClienteCoords).toHaveBeenCalledWith(
        "ord-geo-retry",
        -22.861,
        -47.211,
        false,
      ),
    );
  });

  it("reminds driver to collect payment on delivery and notifies when popup blocker blocks next route", async () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    mocks.orders = [
      makeOrder({
        id: "ord-1",
        codigo: "#0001",
        status: "EM_ROTA",
        metodoPgto: "PAGAR_NA_ENTREGA",
        total: 45,
        cliente: { ...makeOrder().cliente, lat: -22.871, lng: -47.214, trocoPara: 100 },
      }),
      makeOrder({
        id: "ord-2",
        codigo: "#0002",
        status: "EM_ROTA",
        cliente: { ...makeOrder().cliente, lat: -22.85, lng: -47.2 },
      }),
    ];

    const mod = await import("@/routes/motoboy");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    render(<Comp />);

    const deliverButtons = screen.getAllByRole("button", { name: /Entregue • Próxima Rota/ });
    fireEvent.click(deliverButtons[0]!);

    expect(screen.getByText(/Confirma que entregou o pedido #0001/)).toBeInTheDocument();
    expect(screen.getByText(/Confira se recebeu R\$\s*45,00/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Sim, foi entregue/ }));
    expect(mocks.updateDistance).toHaveBeenCalledWith("ord-1", 0);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/Toque em "Abrir no Maps" no pedido #0002 para abrir a próxima rota/),
    ).toBeInTheDocument();
  });
});
