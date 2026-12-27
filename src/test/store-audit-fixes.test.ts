import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptOrderForDelivery,
  anonymizePhoneLGPD,
  brl,
  calculateDistanceMeters,
  cancelOrderDelivery,
  checkGeofenceAndNotify,
  createNewOrder,
  deleteOrder,
  releaseOrderFromStore,
  resetActiveDeliveriesOriginToAdega,
  resetStoreStateForTests,
  sanitizeImageUrl,
  setDriverLiveSnapshot,
  updateOrderClienteCoords,
  updateOrderDistance,
  updateProductOverride,
} from "@/lib/store";

describe("store.ts — auditoria e correções cirúrgicas (núcleo)", () => {
  beforeEach(() => {
    resetStoreStateForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("arredonda valores monetários corretamente em centavos sem NaN ou -R$ 0,00", () => {
    expect(brl(1.005)).toMatch(/1,01/);
    expect(brl(35.855)).toMatch(/35,86/);
    expect(brl(Number.NaN)).toMatch(/0,00/);
    expect(brl(-0)).not.toContain("-");
    expect(brl(-0.001)).not.toContain("-");
  });

  it("createNewOrder mantém subtotal + frete === total exato em centavos, sanitiza NaN/Infinity e clona itens", () => {
    const items = [{ productId: 1, name: "Brahma", price: 10.004, qty: 1, emoji: "🍺" }];
    const order = createNewOrder({
      id: "ped-money-1",
      nome: "Maria",
      telefone: "19999999999",
      endereco: "Rua Teste, 10",
      lat: -22.87,
      lng: -47.21,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 10.004,
      frete: 5.004,
      distanciaKm: 1.5,
      itens: items,
      trocoPara: Number.POSITIVE_INFINITY,
    });

    expect(order.subtotal).toBe(10);
    expect(order.frete).toBe(5);
    expect(order.total).toBe(15);
    expect(order.subtotal + order.frete).toBe(order.total);
    expect(order.cliente.trocoPara).toBeUndefined();

    // Mutar o array/objeto original não deve mutar o pedido salvo na store
    items[0]!.price = 999;
    items.push({ productId: 2, name: "Extra", price: 50, qty: 1, emoji: "🍺" });
    expect(order.itens).toHaveLength(1);
    expect(order.itens[0]?.price).toBe(10);

    const invalidNumOrder = createNewOrder({
      id: "ped-money-2",
      nome: "João",
      telefone: "19999999999",
      endereco: "Rua Teste, 20",
      lat: -22.87,
      lng: -47.21,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: Number.NaN,
      frete: -5,
      distanciaKm: Number.NaN,
      itens: [],
    });

    expect(invalidNumOrder.subtotal).toBe(0);
    expect(invalidNumOrder.frete).toBe(0);
    expect(invalidNumOrder.total).toBe(0);
    expect(invalidNumOrder.distanciaMetros).toBe(0);
  });

  it("updateProductOverride arredonda centavos corretamente (.xx5 half-up)", () => {
    updateProductOverride(1, { price: 1.005, comboPrice: 35.855 });
    const saved = JSON.parse(
      window.localStorage.getItem("adega_da_vila_product_overrides_v1") || "{}",
    ) as Record<string, { price?: number; comboPrice?: number }>;
    expect(saved["1"]?.price).toBe(1.01);
    expect(saved["1"]?.comboPrice).toBe(35.86);
  });

  it("anonymizePhoneLGPD extrai DDD corretamente para telefones de 10 e 12 dígitos (com DDI 55)", () => {
    expect(anonymizePhoneLGPD("1938881234")).toBe("(19) 9****-1234");
    expect(anonymizePhoneLGPD("551938881234")).toBe("(19) 9****-1234");
    expect(anonymizePhoneLGPD("19999881234")).toBe("(19) 9****-1234");
    expect(anonymizePhoneLGPD("5519999881234")).toBe("(19) 9****-1234");
  });

  it("calculateDistanceMeters protege contra NaN e pontos antípodas", () => {
    expect(calculateDistanceMeters(Number.NaN, -47.2, -22.87, -47.21)).toBe(0);
    expect(Number.isFinite(calculateDistanceMeters(0, 0, 0, 180))).toBe(true);
  });

  it("sanitizeImageUrl rejeita URLs protocol-relative (//) e path traversal (..)", () => {
    expect(sanitizeImageUrl("//evil.example/img.png")).toBeNull();
    expect(sanitizeImageUrl("/products/../secret.png")).toBeNull();
    expect(sanitizeImageUrl("/products/brahma-300.png?v=8")).toBe("/products/brahma-300.png?v=8");
    expect(sanitizeImageUrl("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
  });

  it("resiste a JSON 'null' ou array corrompido em localStorage sem lançar TypeError", () => {
    window.localStorage.setItem("adega_da_vila_pending_mutations_v1", "null");
    window.localStorage.setItem("adega_da_vila_pending_deletes_v1", "[]");
    window.localStorage.setItem("adega_da_vila_pending_inserts_v1", "123");
    window.localStorage.setItem("adega_da_vila_product_overrides_v1", "null");

    expect(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: "adega_da_vila_pending_mutations_v1" }),
      );
    }).not.toThrow();
  });

  it("updateOrderDistance e checkGeofenceAndNotify rejeitam NaN e não revivem pedido CANCELADO", () => {
    const order = createNewOrder({
      id: "ped-geo-guard-1",
      nome: "Carlos Silva",
      telefone: "19999881234",
      endereco: "Rua Teste, 50",
      lat: -22.87,
      lng: -47.21,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 20,
      frete: 5,
      distanciaKm: 1.2,
      itens: [],
    });
    releaseOrderFromStore(order.id);
    acceptOrderForDelivery(order.id);

    expect(updateOrderDistance(order.id, Number.NaN)).toBeNull();
    expect(checkGeofenceAndNotify(order.id, Number.NaN)).toBeNull();
    expect(checkGeofenceAndNotify(order.id, -10)).toBeNull();

    // Float é arredondado para inteiro
    const log = updateOrderDistance(order.id, 423.7);
    expect(log?.distanciaMetros).toBe(424);

    // Pedido cancelado nunca pode ser reativado por checkGeofenceAndNotify
    const order2 = createNewOrder({
      id: "ped-geo-guard-2",
      nome: "Ana",
      telefone: "19999881234",
      endereco: "Rua Teste, 60",
      lat: -22.87,
      lng: -47.21,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 20,
      frete: 5,
      distanciaKm: 1.2,
      itens: [],
    });
    cancelOrderDelivery(order2.id);
    expect(checkGeofenceAndNotify(order2.id, 200)).toBeNull();
  });

  it("updateOrderClienteCoords e setDriverLiveSnapshot ignoram coordenadas inválidas ou accuracy NaN", () => {
    const order = createNewOrder({
      id: "ped-coords-1",
      nome: "Lucas",
      telefone: "19999881234",
      endereco: "Rua Teste, 70",
      lat: -22.87,
      lng: -47.21,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 20,
      frete: 5,
      distanciaKm: 1.2,
      itens: [],
    });
    releaseOrderFromStore(order.id);

    updateOrderClienteCoords(order.id, Number.NaN, -47.2, true);
    updateOrderClienteCoords(order.id, 95, -47.2, true);

    setDriverLiveSnapshot(-22.87, -47.21, Number.NaN);
    const accepted = acceptOrderForDelivery(order.id);
    expect(accepted?.cliente.lat).toBe(-22.87);
    expect(accepted?.cliente.lng).toBe(-47.21);
    expect(accepted?.entregador?.gpsAccuracyMetros).toBeUndefined();
  });

  it("resetActiveDeliveriesOriginToAdega limpa cache geofence e reverte PROXIMO_500M mesmo com pendingMutation recente", () => {
    const order = createNewOrder({
      id: "ped-reset-origin-1",
      nome: "Pedro",
      telefone: "19999881234",
      endereco: "Rua Teste, 80",
      lat: -22.85,
      lng: -47.20,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 30,
      frete: 5,
      distanciaKm: 2.5,
      itens: [],
    });
    releaseOrderFromStore(order.id);
    acceptOrderForDelivery(order.id);

    // Entra no geofence <= 500m (cria pendingMutation PROXIMO_500M e redisCache)
    const firstLog = updateOrderDistance(order.id, 300);
    expect(firstLog).not.toBeNull();

    // Reseta saída para Adega: deve voltar para EM_ROTA e limpar redisCache
    resetActiveDeliveriesOriginToAdega();

    const saved = JSON.parse(
      window.localStorage.getItem("adega_da_vila_state_v1") || "{}",
    ) as { orders?: Array<{ id: string; status: string }>; redisCache?: Record<string, string> };
    const storedOrder = saved.orders?.find((o) => o.id === order.id);
    expect(storedOrder?.status).toBe("EM_ROTA");
    expect(saved.redisCache?.[`geofence_notified:${order.id}`]).toBeUndefined();

    // Ao se aproximar novamente <= 500m, deve disparar a notificação de geofence outra vez
    const secondLog = updateOrderDistance(order.id, 350);
    expect(secondLog).not.toBeNull();
  });

  it("deleteOrder remove também a chave geofence do redisCache", () => {
    const order = createNewOrder({
      id: "ped-delete-cache-1",
      nome: "Fernanda",
      telefone: "19999881234",
      endereco: "Rua Teste, 90",
      lat: -22.85,
      lng: -47.20,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 25,
      frete: 5,
      distanciaKm: 1.5,
      itens: [],
    });
    releaseOrderFromStore(order.id);
    acceptOrderForDelivery(order.id);
    updateOrderDistance(order.id, 250);

    deleteOrder(order.id);
    const saved = JSON.parse(
      window.localStorage.getItem("adega_da_vila_state_v1") || "{}",
    ) as { redisCache?: Record<string, string> };
    expect(saved.redisCache?.[`geofence_notified:${order.id}`]).toBeUndefined();
  });

  it("handleExternalSync não descarta o segundo evento storage dentro da janela de 80ms (trailing sync)", () => {
    vi.useFakeTimers();

    // Evento 1: chega logo antes de STORAGE_KEY ser atualizado
    window.dispatchEvent(
      new StorageEvent("storage", { key: "adega_da_vila_pending_inserts_v1" }),
    );

    // 5ms depois, a outra aba salva o override e dispara storage event
    vi.advanceTimersByTime(5);
    window.localStorage.setItem(
      "adega_da_vila_product_overrides_v1",
      JSON.stringify({ "1": { price: 14.9 } }),
    );
    window.dispatchEvent(
      new StorageEvent("storage", { key: "adega_da_vila_product_overrides_v1" }),
    );

    // Avança além do throttle (80ms) para executar o trailing sync
    vi.advanceTimersByTime(100);

    // Verifica que memoryState incorporou o override sem exigir reload
    updateProductOverride(2, { price: 19.9 });
    const saved = JSON.parse(
      window.localStorage.getItem("adega_da_vila_product_overrides_v1") || "{}",
    ) as Record<string, { price?: number }>;
    expect(saved["1"]?.price).toBe(14.9);
    expect(saved["2"]?.price).toBe(19.9);
  });
});
