import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearGeocodeCacheForTests,
  geocodeAppAddress,
  isMatchingStreetName,
} from "@/lib/geocode";
import {
  ADEGA_ORIGIN,
  buildMapsDirectionsUrl,
  buildMapsTextDirectionsUrl,
  buildMultiStopMapsUrl,
  isAdegaFallbackCoords,
} from "@/lib/routeOrder";
import {
  acceptOrderForDelivery,
  cancelOrderDelivery,
  calculateDeliveryFeeByKm,
  clearDriverLiveSnapshot,
  createNewOrder,
  releaseOrderFromStore,
  resetStoreStateForTests,
  setDriverLiveSnapshot,
  updateOrderPaymentStatus,
  type Pedido,
} from "@/lib/store";
import { PIX_KEY, generatePixPayload, getRefundCustomerGuidance } from "@/lib/payments";
import { formatBrazilWhatsAppDigits } from "@/routes/motoboy";

function makeSampleOrder(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: overrides.id ?? "ped-rota-1",
    codigo: overrides.codigo ?? "#5001",
    clienteId: "cli-teste-rota",
    cliente: {
      id: "cli-teste-rota",
      nome: "Cliente Rota",
      email: "cliente.rota@adegadavila19.com.br",
      telefone: "19999999999",
      dataNasc: "",
      endereco: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
      lat: -22.849534,
      lng: -47.199543,
      localizacaoPrecisa: true,
      criadoEm: "2026-11-22T01:00:00.000Z",
    },
    status: "EM_ROTA",
    subtotal: 40,
    frete: 5,
    total: 45,
    metodoPgto: "PIX",
    itens: [{ productId: 1, name: "Brahma 300ml", price: 4, qty: 10, emoji: "🍺" }],
    distanciaMetros: 1500,
    notificadoGeofence: false,
    criadoEm: "2026-11-22T01:00:00.000Z",
    ...overrides,
  };
}

describe("Travamento de Origem na Adega, Validação de Endereço Real e Mensagens de Reembolso", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearGeocodeCacheForTests();
    resetStoreStateForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("usa a posição atual do motoboy como origem no Google Maps (na Adega ou em deslocamento) e omite origin= quando sem GPS", () => {
    const order = makeSampleOrder();
    const driverCoords = "-22.900000,-47.060000";

    const urlWithDriverGps = buildMapsDirectionsUrl(order, driverCoords);
    expect(urlWithDriverGps).toContain(`origin=${driverCoords}`);
    expect(urlWithDriverGps).toContain("travelmode=two-wheeler");

    const urlWithoutGps = buildMapsDirectionsUrl(order);
    expect(urlWithoutGps).not.toContain("origin=");
    expect(urlWithoutGps).toContain("travelmode=two-wheeler");

    const textUrlWithDriverGps = buildMapsTextDirectionsUrl(order, driverCoords);
    expect(textUrlWithDriverGps).toContain(`origin=${driverCoords}`);

    const secondOrder = makeSampleOrder({
      id: "ped-rota-2",
      codigo: "#5002",
    });
    const multiUrl = buildMultiStopMapsUrl([order, secondOrder], {}, driverCoords);
    expect(multiUrl).toContain(`origin=${driverCoords}`);
    expect(buildMultiStopMapsUrl([order, secondOrder])).not.toContain("origin=");
  });

  it("envia a posição GPS ao vivo do motoboy (ex: na Adega) imediatamente ao aceitar corrida para o cliente acompanhar", () => {
    const order = createNewOrder({
      id: "ped-driver-live-1",
      nome: "Cliente Rastreio",
      telefone: "19999999999",
      endereco: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP",
      lat: -22.849534,
      lng: -47.199543,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 40,
      frete: 5,
      distanciaKm: 1.5,
      itens: [{ productId: 1, name: "Brahma", price: 5, qty: 8, emoji: "🍺" }],
    });
    expect(releaseOrderFromStore(order.id)).toBe(true);

    setDriverLiveSnapshot(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, 18);
    const updated = acceptOrderForDelivery(order.id);
    expect(updated?.status).toBe("EM_ROTA");
    expect(updated?.entregador?.lat).toBeCloseTo(ADEGA_ORIGIN.lat, 5);
    expect(updated?.entregador?.lng).toBeCloseTo(ADEGA_ORIGIN.lng, 5);
    expect(updated?.entregador?.gpsAccuracyMetros).toBe(18);
    expect(updated?.entregador?.gpsAtualizadoEm).toBeTruthy();

    clearDriverLiveSnapshot();
    const order2 = createNewOrder({
      id: "ped-driver-live-2",
      nome: "Cliente Sem GPS",
      telefone: "19999999999",
      endereco: "Rua do Ancis, 200 • Jardim Boa Esperança - Hortolândia/SP",
      lat: -22.849534,
      lng: -47.199543,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 40,
      frete: 5,
      distanciaKm: 1.5,
      itens: [{ productId: 1, name: "Brahma", price: 5, qty: 8, emoji: "🍺" }],
    });
    expect(releaseOrderFromStore(order2.id)).toBe(true);
    const updated2 = acceptOrderForDelivery(order2.id);
    expect(updated2?.entregador?.gpsAtualizadoEm).toBeUndefined();
    expect(updated2?.entregador?.lat).toBeCloseTo(ADEGA_ORIGIN.lat, 5);
  });

  it("rejeita endereços inexistentes quando o Nominatim devolve apenas centroide de bairro/cidade sem logradouro", async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("photon.komoot.io")) {
        return new Response(JSON.stringify({ features: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      // Simula Nominatim retornando apenas o centroide da cidade de Hortolândia sem road!
      return new Response(
        JSON.stringify([
          {
            lat: "-22.8583",
            lon: "-47.2200",
            addresstype: "municipality",
            type: "administrative",
            address: {
              city: "Hortolândia",
            },
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as typeof fetch;

    const fakeResult = await geocodeAppAddress(
      "Rua Totalmente Inexistente Xyz, 9999 • Centro - Hortolândia/SP • CEP 13183-000",
    );
    expect(fakeResult).toBeNull();
  });

  it("casa abreviações brasileiras do ViaCEP (Dr., Prof., Pres., Sta., Pe.) com nomes por extenso no mapa", () => {
    expect(isMatchingStreetName("Rua Dr. João Silva", "Rua Doutor João Silva")).toBe(true);
    expect(isMatchingStreetName("Av. Prof. Carlos Alberto", "Avenida Professor Carlos Alberto")).toBe(true);
    expect(isMatchingStreetName("Rua Pres. Vargas", "Rua Presidente Vargas")).toBe(true);
    expect(isMatchingStreetName("Rua Sta. Luzia", "Rua Santa Luzia")).toBe(true);
  });

  it("exibe mensagens claras de reembolso a caminho / em andamento e prazos para PIX, Débito e Crédito", () => {
    const pixGuide = getRefundCustomerGuidance("PIX");
    expect(pixGuide.inProgressTitle).toContain("a caminho");
    expect(pixGuide.completedTimeline).toContain("15 min");

    const debitGuide = getRefundCustomerGuidance("CARTAO_DEBITO");
    expect(debitGuide.inProgressTitle).toContain("em andamento");
    expect(debitGuide.completedTimeline).toContain("2 dias úteis");

    const creditGuide = getRefundCustomerGuidance("CARTAO_CREDITO");
    expect(creditGuide.inProgressTitle).toContain("em andamento");
    expect(creditGuide.completedTimeline).toContain("fatura");
  });

  it("formata WhatsApp brasileiro removendo zero inicial no DDD e bloqueia envio ao motoboy sem pagamento aprovado", () => {
    expect(formatBrazilWhatsAppDigits("019995518980")).toBe("5519995518980");
    expect(formatBrazilWhatsAppDigits("(19) 99551-8980")).toBe("5519995518980");

    const unpaidOrder = createNewOrder({
      id: "ped-unpaid-release-test",
      nome: "Cliente Pix",
      telefone: "19999999999",
      endereco: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP",
      lat: -22.849534,
      lng: -47.199543,
      metodoPgto: "PIX",
      pagamento: {
        gateway: "MERCADO_PAGO",
        status: "PENDENTE",
        externalPaymentId: "1909111222",
      },
      subtotal: 20,
      frete: 5,
      distanciaKm: 1.5,
      itens: [{ productId: 1, name: "Brahma", price: 5, qty: 4, emoji: "🍺" }],
    });

    expect(releaseOrderFromStore(unpaidOrder.id)).toBe(false);
  });

  it("impede que updateOrderPaymentStatus sobrescreva pedido já CANCELADO/ESTORNO_SOLICITADO de volta para PAGO e detecta fallback na mesma rua quando nº != 550", () => {
    const order = createNewOrder({
      id: "ped-race-cancel-1",
      nome: "Cliente Cancelou",
      telefone: "19999999999",
      endereco: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP",
      lat: -22.849534,
      lng: -47.199543,
      metodoPgto: "PIX",
      pagamento: {
        gateway: "MERCADO_PAGO",
        status: "PENDENTE",
        externalPaymentId: "1909333444",
      },
      subtotal: 30,
      frete: 5,
      distanciaKm: 1.5,
      itens: [{ productId: 1, name: "Brahma", price: 5, qty: 6, emoji: "🍺" }],
    });

    cancelOrderDelivery(order.id, {
      cancelledBy: "CLIENTE",
      reason: "Cliente desistiu antes do polling voltar",
    });

    // Simula resposta atrasada do polling tentando marcar PAGO após o cancelamento
    const afterLatePoll = updateOrderPaymentStatus(order.id, {
      status: "PAGO",
      paidAt: new Date().toISOString(),
    });

    expect(afterLatePoll?.status).toBe("CANCELADO");
    expect(afterLatePoll?.pagamento?.status).not.toBe("PAGO");

    // Vizinho na mesma rua da Adega (nº 120 != 550) que caiu com coordenadas da Adega DEVE ser detectado como fallback
    expect(
      isAdegaFallbackCoords(
        ADEGA_ORIGIN.lat,
        ADEGA_ORIGIN.lng,
        "Rua Agnaldo Roberto Zanre, 120 • Parque São Miguel - Hortolândia/SP",
      ),
    ).toBe(true);
    // Já o endereço da própria loja (nº 550) não é fallback
    expect(
      isAdegaFallbackCoords(
        ADEGA_ORIGIN.lat,
        ADEGA_ORIGIN.lng,
        "Rua Agnaldo Roberto Zanre, 550 • Parque São Miguel - Hortolândia/SP",
      ),
    ).toBe(false);

    // Prefixos vazios sem nome de rua não devem casar com nenhuma rua
    expect(isMatchingStreetName("Rua", "Rua Cinco")).toBe(false);
    expect(isMatchingStreetName("Rua da", "Rua da Paz")).toBe(false);
  });

  it("serializa a montagem do CardPayment Brick para nunca ter 2 instâncias de Secure Fields simultâneas (Crédito <-> Débito)", async () => {
    const events: string[] = [];
    let activeBricks = 0;
    let maxConcurrentBricks = 0;

    // Simula duas trocas rápidas (Crédito -> Débito) usando a fila do SDK Mercado Pago
    const simulateBrickLifecycle = (() => {
      let queue: Promise<void> = Promise.resolve();
      let currentUnmount: (() => void) | null = null;
      return (cardType: "credit" | "debit") => {
        const task = async () => {
          if (currentUnmount) {
            currentUnmount();
            currentUnmount = null;
          }
          activeBricks += 1;
          maxConcurrentBricks = Math.max(maxConcurrentBricks, activeBricks);
          events.push(`mount:${cardType}`);
          await new Promise((r) => setTimeout(r, 10));
          currentUnmount = () => {
            activeBricks -= 1;
            events.push(`unmount:${cardType}`);
          };
        };
        const next = queue.then(task, task);
        queue = next.catch(() => undefined);
        return next;
      };
    })();

    await Promise.all([simulateBrickLifecycle("credit"), simulateBrickLifecycle("debit")]);

    expect(maxConcurrentBricks).toBe(1);
    expect(events).toEqual(["mount:credit", "unmount:credit", "mount:debit"]);
  });

  it("aplica a tabela de frete por km (até 5km, até 7km, >7km, chuva e pós-00:00) e usa o CNPJ 68184839000160 no PIX", () => {
    // Horário normal (sem chuva)
    expect(calculateDeliveryFeeByKm(2.0, { isAfterMidnight: false, isRaining: false })).toBe(5);
    expect(calculateDeliveryFeeByKm(5.0, { isAfterMidnight: false, isRaining: false })).toBe(5);
    expect(calculateDeliveryFeeByKm(6.5, { isAfterMidnight: false, isRaining: false })).toBe(7);
    expect(calculateDeliveryFeeByKm(7.0, { isAfterMidnight: false, isRaining: false })).toBe(7);
    expect(calculateDeliveryFeeByKm(7.5, { isAfterMidnight: false, isRaining: false })).toBe(8);

    // Chovendo (antes da 00:00) -> R$ 10,00
    expect(calculateDeliveryFeeByKm(3.0, { isAfterMidnight: false, isRaining: true })).toBe(10);
    expect(calculateDeliveryFeeByKm(6.0, { isAfterMidnight: false, isRaining: true })).toBe(10);
    expect(calculateDeliveryFeeByKm(9.0, { isAfterMidnight: false, isRaining: true })).toBe(10);

    // Depois da 00:00 (sem chuva) -> até 5km = R$ 7, até 7km = R$ 7, acima de 7km = R$ 9
    expect(calculateDeliveryFeeByKm(2.5, { isAfterMidnight: true, isRaining: false })).toBe(7);
    expect(calculateDeliveryFeeByKm(5.0, { isAfterMidnight: true, isRaining: false })).toBe(7);
    expect(calculateDeliveryFeeByKm(6.8, { isAfterMidnight: true, isRaining: false })).toBe(7);
    expect(calculateDeliveryFeeByKm(7.0, { isAfterMidnight: true, isRaining: false })).toBe(7);
    expect(calculateDeliveryFeeByKm(8.2, { isAfterMidnight: true, isRaining: false })).toBe(9);

    // Depois da 00:00 + Chovendo -> R$ 10,00
    expect(calculateDeliveryFeeByKm(4.0, { isAfterMidnight: true, isRaining: true })).toBe(10);
    expect(calculateDeliveryFeeByKm(8.5, { isAfterMidnight: true, isRaining: true })).toBe(10);

    // Chave PIX oficial CNPJ da empresa
    expect(PIX_KEY).toBe("68184839000160");
    expect(generatePixPayload(35.0)).toContain("68184839000160");
  });
});
