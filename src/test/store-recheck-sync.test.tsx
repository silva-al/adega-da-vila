import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  channelSubscribeMock,
  removeChannelMock,
  selectOverridesMock,
} = vi.hoisted(() => ({
  channelSubscribeMock: vi.fn(),
  removeChannelMock: vi.fn(),
  selectOverridesMock: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => {
      if (table === "product_overrides") {
        return {
          select: selectOverridesMock,
          upsert: vi.fn().mockResolvedValue({ error: null }),
          delete: () => ({
            eq: vi.fn().mockResolvedValue({ error: null }),
            gte: vi.fn().mockResolvedValue({ error: null }),
          }),
        };
      }
      throw new Error(`Unexpected direct Supabase table call in server-API mode: ${table}`);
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
  PRODUCT_SYNC_ERROR_EVENT,
  PRODUCT_SYNC_OK_EVENT,
  createNewOrder,
  ensureOrderPersistedOnServer,
  resetAllProductOverrides,
  resetStoreStateForTests,
  setUseServerDataApiForTests,
  updateOrderPaymentStatus,
  updateProductOverride,
  useStore,
} from "@/lib/store";

function StoreConsumer({ scope = "staff" }: { scope?: "customer" | "staff" | "catalog" }) {
  useStore(scope);
  return null;
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function setVisibilityState(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
}

describe("store.ts — auditoria pós-migração (/api/orders/*, /api/catalog/*, polling 3s, PIX pendingInserts)", () => {
  beforeEach(() => {
    resetStoreStateForTests();
    setUseServerDataApiForTests(true);
    setVisibilityState("visible");
    selectOverridesMock.mockReset().mockResolvedValue({ data: [], error: null });
    channelSubscribeMock.mockReset().mockImplementation(() => ({ topic: "adega-orders-realtime" }));
    removeChannelMock.mockReset().mockResolvedValue("ok");
  });

  afterEach(() => {
    resetStoreStateForTests();
    setVisibilityState("visible");
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("faz polling de pedidos a cada 3s para scope=staff com aba visível e desacelera para 15s quando oculta", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(jsonRes({ ok: true, orders: [] })));

    const { unmount } = render(<StoreConsumer scope="staff" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    const listCalls = () =>
      fetchSpy.mock.calls.filter(([url]) => String(url).startsWith("/api/orders/list")).length;

    expect(listCalls()).toBe(1);

    // 3s com aba visível -> deve disparar novo poll
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(listCalls()).toBe(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(listCalls()).toBe(3);

    // Aba oculta -> NÃO deve pollar a cada 3s; apenas após 15s
    setVisibilityState("hidden");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_000);
    });
    expect(listCalls()).toBe(3);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });
    expect(listCalls()).toBe(4);

    unmount();
  });

  it("faz polling de 3s para cliente com pedido ativo e reduz para 15s (e pausa oculto) quando não há pedido ativo", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() =>
        Promise.resolve(jsonRes({ ok: true, orders: [], routeQueueStops: [] })),
      );

    const { unmount } = render(<StoreConsumer scope="customer" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    const listCalls = () =>
      fetchSpy.mock.calls.filter(([url]) => String(url).startsWith("/api/orders/list")).length;

    expect(listCalls()).toBe(1);

    // Sem pedido ativo + aba visível -> não polla em 3s/6s/9s, apenas em 15s
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_000);
    });
    expect(listCalls()).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });
    expect(listCalls()).toBe(2);

    // Sem pedido ativo + aba oculta -> não polla nem após 30s
    setVisibilityState("hidden");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(listCalls()).toBe(2);

    // Cria pedido ativo + volta aba visível -> passa a pollar a cada 3s
    setVisibilityState("visible");
    fetchSpy.mockImplementation((url) => {
      if (String(url) === "/api/orders/create") {
        return Promise.resolve(jsonRes({ ok: true, id: "ped-active-poll", codigo: "#0001" }));
      }
      return Promise.resolve(jsonRes({ ok: true, orders: [], routeQueueStops: [] }));
    });

    act(() => {
      createNewOrder({
        id: "ped-active-poll",
        nome: "Cliente Ativo",
        telefone: "19999881234",
        endereco: "Rua Teste, 100",
        lat: -22.87,
        lng: -47.21,
        metodoPgto: "PIX",
        subtotal: 25,
        frete: 5,
        distanciaKm: 1.5,
        itens: [{ productId: 1, name: "Brahma", price: 25, qty: 1, emoji: "🍺" }],
      });
    });

    const beforeFast = listCalls();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(listCalls()).toBeGreaterThanOrEqual(beforeFast + 1);

    unmount();
  });

  it("faz retry automático rápido em POST /api/orders/create após 502/rede e resolve ensureOrderPersistedOnServer", async () => {
    vi.useFakeTimers();
    let createAttempts = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (String(url) === "/api/orders/create") {
        createAttempts += 1;
        if (createAttempts === 1) {
          return Promise.resolve(jsonRes({ ok: false, error: "Bad Gateway" }, 502));
        }
        return Promise.resolve(jsonRes({ ok: true, id: "ped-retry-1", codigo: "#0042" }));
      }
      return Promise.resolve(jsonRes({ ok: true, orders: [] }));
    });

    let latestCodigo = "";
    function Observer() {
      const { orders } = useStore("customer");
      latestCodigo = orders.find((o) => o.id === "ped-retry-1")?.codigo ?? "";
      return null;
    }
    const { unmount } = render(<Observer />);

    act(() => {
      createNewOrder({
        id: "ped-retry-1",
        nome: "João Retry",
        telefone: "19999881234",
        endereco: "Rua Retry, 12",
        lat: -22.87,
        lng: -47.21,
        metodoPgto: "PIX",
        subtotal: 30,
        frete: 5,
        distanciaKm: 1.2,
        itens: [{ productId: 1, name: "Brahma", price: 30, qty: 1, emoji: "🍺" }],
      });
    });

    const persistedPromise = ensureOrderPersistedOnServer("ped-retry-1");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    const persisted = await persistedPromise;

    expect(persisted).toBe(true);
    expect(createAttempts).toBe(2);
    expect(latestCodigo).toBe("#0042");

    const pendingInserts = JSON.parse(
      window.localStorage.getItem("adega_da_vila_pending_inserts_v1") || "{}",
    ) as Record<string, number>;
    expect(pendingInserts["ped-retry-1"]).toBeUndefined();

    unmount();
  });

  it("não dispara POST /api/orders/create duplicado enquanto o insert inicial ainda está em voo", async () => {
    vi.useFakeTimers();
    let resolveCreate!: (res: Response) => void;
    let createCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (String(url) === "/api/orders/create") {
        createCalls += 1;
        return new Promise<Response>((resolve) => {
          resolveCreate = resolve;
        });
      }
      return Promise.resolve(jsonRes({ ok: true, orders: [], routeQueueStops: [] }));
    });

    const { unmount } = render(<StoreConsumer scope="customer" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    act(() => {
      createNewOrder({
        id: "ped-dedup-1",
        nome: "Cliente Dedup",
        telefone: "19999881234",
        endereco: "Rua Dedup, 5",
        lat: -22.87,
        lng: -47.21,
        metodoPgto: "PIX",
        subtotal: 20,
        frete: 5,
        distanciaKm: 1,
        itens: [{ productId: 1, name: "Brahma", price: 20, qty: 1, emoji: "🍺" }],
      });
    });

    // Polling de 3s roda antes do create terminar -> não deve enfileirar 2º POST /api/orders/create
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_100);
    });
    expect(createCalls).toBe(1);

    resolveCreate(jsonRes({ ok: true, id: "ped-dedup-1", codigo: "#0001" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(createCalls).toBe(1);

    unmount();
  });

  it("quando PIX confirma PAGO mas pedido ainda estava em pendingInserts, envia /api/orders/create e re-sincroniza /api/mercadopago/payment-status", async () => {
    vi.useFakeTimers();
    let createCalls = 0;
    const paymentStatusUrls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      const urlStr = String(url);
      if (urlStr === "/api/orders/create") {
        createCalls += 1;
        // Falha nas 3 tentativas iniciais do createNewOrder para deixar o pedido em pendingInserts
        if (createCalls <= 3) {
          return Promise.resolve(jsonRes({ ok: false, error: "Temporary 503" }, 503));
        }
        return Promise.resolve(jsonRes({ ok: true, id: "ped-pix-pending-1", codigo: "#0007" }));
      }
      if (urlStr.startsWith("/api/mercadopago/payment-status")) {
        paymentStatusUrls.push(urlStr);
        return Promise.resolve(jsonRes({ ok: true, paid: true, status: "approved" }));
      }
      return Promise.resolve(jsonRes({ ok: true, orders: [], routeQueueStops: [] }));
    });

    createNewOrder({
      id: "ped-pix-pending-1",
      nome: "Cliente Pix",
      telefone: "19999881234",
      endereco: "Rua Pix, 99",
      lat: -22.87,
      lng: -47.21,
      metodoPgto: "PIX",
      pagamento: {
        gateway: "MERCADO_PAGO",
        status: "PENDENTE",
        externalPaymentId: "99887766",
      },
      subtotal: 40,
      frete: 5,
      distanciaKm: 1.4,
      itens: [{ productId: 1, name: "Brahma", price: 40, qty: 1, emoji: "🍺" }],
    });

    // Deixa esgotar as 3 tentativas iniciais do createNewOrder -> pedido permanece em pendingInserts
    await vi.advanceTimersByTimeAsync(5_000);
    expect(createCalls).toBe(3);

    // Agora o cliente confirma pagamento PIX -> updateOrderPaymentStatus deve criar no servidor e chamar payment-status
    updateOrderPaymentStatus("ped-pix-pending-1", {
      status: "PAGO",
      paidAt: new Date().toISOString(),
    });

    await vi.advanceTimersByTimeAsync(1_000);

    expect(createCalls).toBe(4);
    expect(paymentStatusUrls).toHaveLength(1);
    expect(paymentStatusUrls[0]).toContain("paymentId=99887766");
    expect(paymentStatusUrls[0]).toContain("orderId=ped-pix-pending-1");
  });

  it("callServerDataApi omite keepalive para payloads > 32KB e faz fallback sem keepalive quando TypeError ocorre", async () => {
    const seenInits: Array<{ url: string; keepalive?: boolean | undefined }> = [];
    let smallCalls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
      const urlStr = String(url);
      seenInits.push({ url: urlStr, keepalive: init?.keepalive });
      if (urlStr === "/api/catalog/overrides" && init?.keepalive === true) {
        smallCalls += 1;
        if (smallCalls === 1) {
          return Promise.reject(new TypeError("Failed to fetch with keepalive"));
        }
      }
      return Promise.resolve(jsonRes({ ok: true, productId: 1 }));
    });

    let okCount = 0;
    const onOk = () => {
      okCount += 1;
    };
    window.addEventListener(PRODUCT_SYNC_OK_EVENT, onOk);

    try {
      // 1) Payload pequeno (<32KB): tenta keepalive, cai no TypeError e faz fallback sem keepalive
      updateProductOverride(1, { price: 9.9 });
      await new Promise((r) => setTimeout(r, 20));
      expect(okCount).toBe(1);
      expect(seenInits[0]?.keepalive).toBe(true);
      expect(seenInits[1]?.keepalive).toBeUndefined();

      // 2) Payload grande (>32KB): NÃO deve setar keepalive
      const largeBase64Image = `data:image/png;base64,${"A".repeat(40_000)}`;
      updateProductOverride(2, { image: largeBase64Image });
      await new Promise((r) => setTimeout(r, 20));
      expect(okCount).toBe(2);
      const largeCall = seenInits[seenInits.length - 1];
      expect(largeCall?.url).toBe("/api/catalog/overrides");
      expect(largeCall?.keepalive).toBeUndefined();
    } finally {
      window.removeEventListener(PRODUCT_SYNC_OK_EVENT, onOk);
    }
  });

  it("reporta mensagem amigável de sessão expirada em 401/403 e tamanho excedido em 413 no /api/catalog/overrides", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonRes({ ok: false, error: "Autenticação de equipe obrigatória." }, 401),
      )
      .mockResolvedValueOnce(
        jsonRes({ ok: false, error: "Payload excede o tamanho máximo." }, 413),
      )
      .mockResolvedValueOnce(
        jsonRes({ ok: false, error: "Autenticação de equipe obrigatória." }, 401),
      );

    const errors: string[] = [];
    const onError = (e: Event) => errors.push((e as CustomEvent<string>).detail);
    window.addEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);

    try {
      updateProductOverride(1, { price: 11.5 });
      await new Promise((r) => setTimeout(r, 20));
      expect(errors[0]).toMatch(/sessão administrativa expirada|faça login novamente/i);

      updateProductOverride(2, { price: 12.5 });
      await new Promise((r) => setTimeout(r, 20));
      expect(errors[1]).toMatch(/tamanho máximo|imagem menor/i);

      resetAllProductOverrides();
      await new Promise((r) => setTimeout(r, 20));
      expect(errors[2]).toMatch(/sessão administrativa expirada|faça login novamente/i);

      // 401 e 413 não devem fazer retries inúteis
      expect(fetchSpy).toHaveBeenCalledTimes(3);
    } finally {
      window.removeEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);
    }
  });

  it("serializa edições consecutivas do mesmo produto no /admin para evitar overwrite fora de ordem", async () => {
    const orderLog: number[] = [];
    let releaseFirst!: () => void;

    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { price?: number };
      const price = Number(body.price ?? 0);
      orderLog.push(price);
      if (price === 10) {
        return new Promise<Response>((resolve) => {
          releaseFirst = () => resolve(jsonRes({ ok: true, productId: 1 }));
        });
      }
      return Promise.resolve(jsonRes({ ok: true, productId: 1 }));
    });

    updateProductOverride(1, { price: 10 });
    updateProductOverride(1, { price: 15 });

    await new Promise((r) => setTimeout(r, 10));
    // A segunda edição não deve sair antes da primeira terminar
    expect(orderLog).toEqual([10]);

    releaseFirst();
    await new Promise((r) => setTimeout(r, 20));
    expect(orderLog).toEqual([10, 15]);
  });

  it("faz retry transitório em falha de rede no /api/catalog/overrides e exibe erro amigável se persistir", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Failed to fetch"));

    const errors: string[] = [];
    const onError = (e: Event) => errors.push((e as CustomEvent<string>).detail);
    window.addEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);

    try {
      updateProductOverride(1, { price: 14.9 });
      await vi.advanceTimersByTimeAsync(1_000);

      // 1ª tentativa (keepalive + fallback sem keepalive) + 1 retry após 500ms (keepalive + fallback) = 4 chamadas
      expect(fetchSpy).toHaveBeenCalledTimes(4);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(/sem conexão com o servidor/i);
    } finally {
      window.removeEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);
    }
  });
});
