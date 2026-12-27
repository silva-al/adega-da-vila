import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  upsertOverrideMock,
  deleteOverrideEqMock,
  deleteOverrideGteMock,
  selectOverridesMock,
  removeChannelMock,
  channelSubscribeMock,
  ordersSelectMock,
  ordersUpdateSelectMock,
  ordersDeleteEqMock,
} = vi.hoisted(() => ({
  upsertOverrideMock: vi.fn(),
  deleteOverrideEqMock: vi.fn(),
  deleteOverrideGteMock: vi.fn(),
  selectOverridesMock: vi.fn(),
  removeChannelMock: vi.fn(),
  channelSubscribeMock: vi.fn(),
  ordersSelectMock: vi.fn(),
  ordersUpdateSelectMock: vi.fn(),
  ordersDeleteEqMock: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => {
      if (table === "product_overrides") {
        return {
          upsert: upsertOverrideMock,
          delete: () => ({ eq: deleteOverrideEqMock, gte: deleteOverrideGteMock }),
          select: selectOverridesMock,
        };
      }
      if (table === "orders") {
        return {
          select: () => ({
            order: () => ({
              limit: ordersSelectMock,
            }),
            in: () => ({
              limit: ordersSelectMock,
            }),
            eq: () => ({
              order: () => ({
                limit: ordersSelectMock,
              }),
            }),
            or: () => ({
              order: () => ({
                limit: ordersSelectMock,
              }),
            }),
          }),
          upsert: vi.fn().mockResolvedValue({ error: null }),
          update: () => ({
            eq: () => ({
              select: ordersUpdateSelectMock,
              in: vi.fn().mockResolvedValue({ error: null }),
            }),
          }),
          delete: () => ({ eq: ordersDeleteEqMock }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
    channel: () => ({
      on: function () {
        return this;
      },
      subscribe: channelSubscribeMock,
    }),
    removeChannel: removeChannelMock,
  },
}));

import {
  ORDER_SYNC_ERROR_EVENT,
  clearCancelledOrders,
  clearDriverLiveSnapshot,
  createNewOrder,
  fetchProductOverridesFromSupabase,
  releaseOrderFromStore,
  resetAllProductOverrides,
  resetStoreStateForTests,
  setDriverLiveSnapshot,
  updateProductOverride,
  useStore,
} from "@/lib/store";

function StoreConsumer({ scope = "staff" }: { scope?: "customer" | "staff" | "catalog" }) {
  useStore(scope);
  return null;
}

describe("store.ts — sincronização Supabase, cleanup realtime e product_overrides", () => {
  beforeEach(() => {
    resetStoreStateForTests();
    upsertOverrideMock.mockReset().mockResolvedValue({ error: null });
    deleteOverrideEqMock.mockReset().mockResolvedValue({ error: null });
    deleteOverrideGteMock.mockReset().mockResolvedValue({ error: null });
    selectOverridesMock.mockReset().mockResolvedValue({ data: [], error: null });
    removeChannelMock.mockReset().mockResolvedValue("ok");
    channelSubscribeMock.mockReset().mockImplementation(() => ({ topic: "adega-orders-realtime" }));
    ordersSelectMock.mockReset().mockResolvedValue({ data: [], error: null });
    ordersUpdateSelectMock.mockReset().mockResolvedValue({ data: [{ id: "ok" }], error: null });
    ordersDeleteEqMock.mockReset().mockResolvedValue({ error: null });
  });

  afterEach(() => {
    resetStoreStateForTests();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("limpa subscription Supabase Realtime, setInterval e event listeners quando o último consumidor desmonta", () => {
    vi.useFakeTimers();
    const removeDocSpy = vi.spyOn(document, "removeEventListener");
    const removeWinSpy = vi.spyOn(window, "removeEventListener");

    const { unmount } = render(<StoreConsumer scope="staff" />);
    expect(channelSubscribeMock).toHaveBeenCalledTimes(1);

    unmount();
    vi.advanceTimersByTime(2_000);

    expect(removeChannelMock).toHaveBeenCalledTimes(1);
    expect(removeDocSpy).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
    expect(removeWinSpy).toHaveBeenCalledWith("focus", expect.any(Function));
    expect(removeWinSpy).toHaveBeenCalledWith("online", expect.any(Function));
  });

  it("fetchProductOverridesFromSupabase não ressuscita metadados removidos quando a coluna volume vem do Supabase", async () => {
    // Estado local antigo tinha brand e comboPrice em cache
    window.localStorage.setItem(
      "adega_da_vila_product_overrides_v1",
      JSON.stringify({ "1": { price: 10, brand: "Antiga", comboPrice: 50 } }),
    );
    window.dispatchEvent(
      new StorageEvent("storage", { key: "adega_da_vila_product_overrides_v1" }),
    );

    // Remoto retorna a linha atualizada com volume: null (sem brand nem comboPrice)
    selectOverridesMock.mockResolvedValueOnce({
      data: [
        {
          product_id: 1,
          name: "Brahma 300ml",
          price: 8.5,
          image: "/products/brahma-300.png",
          volume: null,
          available: true,
        },
      ],
      error: null,
    });

    fetchProductOverridesFromSupabase();
    await new Promise((r) => setTimeout(r, 0));

    const saved = JSON.parse(
      window.localStorage.getItem("adega_da_vila_product_overrides_v1") || "{}",
    ) as Record<string, { price?: number; brand?: string; comboPrice?: number }>;
    expect(saved["1"]?.price).toBe(8.5);
    expect(saved["1"]?.brand).toBeUndefined();
    expect(saved["1"]?.comboPrice).toBeUndefined();
  });

  it("resetAllProductOverrides impede que fetch concorrente ressuscite overrides enquanto delete está em andamento", async () => {
    updateProductOverride(1, { price: 12.34 });
    await new Promise((r) => setTimeout(r, 0));

    let resolveDelete!: (val: { error: null }) => void;
    deleteOverrideGteMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDelete = resolve;
      }),
    );

    resetAllProductOverrides();

    // Fetch chega antes do DELETE concluir no banco
    selectOverridesMock.mockResolvedValueOnce({
      data: [
        {
          product_id: 1,
          name: "Brahma Antiga",
          price: 12.34,
          image: "/products/brahma-300.png",
          volume: null,
          available: true,
        },
      ],
      error: null,
    });
    fetchProductOverridesFromSupabase();
    await new Promise((r) => setTimeout(r, 0));

    const saved = JSON.parse(
      window.localStorage.getItem("adega_da_vila_product_overrides_v1") || "{}",
    ) as Record<string, unknown>;
    expect(saved["1"]).toBeUndefined();

    resolveDelete({ error: null });
    await new Promise((r) => setTimeout(r, 0));
  });

  it("não dispara unhandled rejection quando queries/deletes do Supabase falham com erro de rede", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", onUnhandled);

    try {
      ordersSelectMock.mockRejectedValue(new Error("network down"));
      ordersDeleteEqMock.mockRejectedValue(new Error("network down"));

      const { unmount } = render(<StoreConsumer scope="staff" />);
      clearCancelledOrders();

      await new Promise((r) => setTimeout(r, 20));
      unmount();

      expect(unhandled).toHaveLength(0);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("reconcilia pedidos e overrides via HTTP quando Realtime reporta CHANNEL_ERROR ou TIMED_OUT", () => {
    let statusCb: ((status: string) => void) | undefined;
    channelSubscribeMock.mockImplementation((cb?: (status: string) => void) => {
      statusCb = cb;
      return { topic: "adega-orders-realtime" };
    });

    const { unmount } = render(<StoreConsumer scope="staff" />);
    const initialOrderCalls = ordersSelectMock.mock.calls.length;
    const initialOverrideCalls = selectOverridesMock.mock.calls.length;

    statusCb?.("CHANNEL_ERROR");
    expect(ordersSelectMock.mock.calls.length).toBe(initialOrderCalls + 1);
    expect(selectOverridesMock.mock.calls.length).toBe(initialOverrideCalls + 1);

    statusCb?.("TIMED_OUT");
    expect(ordersSelectMock.mock.calls.length).toBe(initialOrderCalls + 2);
    expect(selectOverridesMock.mock.calls.length).toBe(initialOverrideCalls + 2);

    unmount();
  });

  it("clearDriverLiveSnapshot notifica consumidores de useStore quando limpa GPS ativo", () => {
    let latestDriverGps: string | undefined;
    function DriverObserver() {
      const { driver } = useStore("staff");
      latestDriverGps = driver.gpsAtualizadoEm;
      return null;
    }

    setDriverLiveSnapshot(-22.86, -47.2, 12);
    const { unmount } = render(<DriverObserver />);
    expect(latestDriverGps).toBeTruthy();

    act(() => {
      clearDriverLiveSnapshot();
    });
    expect(latestDriverGps).toBeUndefined();

    unmount();
  });

  it("emite ORDER_SYNC_ERROR_EVENT quando syncUpdateOrderInSupabase falha no Supabase", async () => {
    const order = createNewOrder({
      id: "ped-sync-err-1",
      nome: "Teste Sync",
      telefone: "19999999999",
      endereco: "Rua Teste, 1",
      lat: -22.87,
      lng: -47.21,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 20,
      frete: 5,
      distanciaKm: 1,
      itens: [],
    });

    ordersUpdateSelectMock.mockResolvedValueOnce({
      data: null,
      error: { message: "permission denied for table orders" },
    });

    const events: Array<{ orderId: string; message: string }> = [];
    const onErr = (e: Event) =>
      events.push((e as CustomEvent<{ orderId: string; message: string }>).detail);
    window.addEventListener(ORDER_SYNC_ERROR_EVENT, onErr);

    try {
      expect(releaseOrderFromStore(order.id)).toBe(true);
      await new Promise((r) => setTimeout(r, 20));

      expect(events).toHaveLength(1);
      expect(events[0]?.orderId).toBe(order.id);
      expect(events[0]?.message).toContain("permission denied");
    } finally {
      window.removeEventListener(ORDER_SYNC_ERROR_EVENT, onErr);
    }
  });
});
