import { beforeEach, describe, expect, it } from "vitest";
import {
  countMotoboyLoad,
  ingestRemoteDriverRow,
  isSystemDriverOrderRow,
  resetDriversForTests,
  setMotoboyActive,
  SYSTEM_DRIVER_ID_PREFIX,
  SYSTEM_DRIVER_STATUS,
  upsertMotoboySlot,
} from "@/lib/drivers";
import {
  acceptOrderForDelivery,
  autoAssignOrderToMotoboy,
  createNewOrder,
  releaseOrderFromStore,
  resetStoreStateForTests,
  setCurrentMotoboy,
  updateActiveDeliveriesDriverLocation,
  updateOrderDistance,
} from "@/lib/store";

describe("Multi-Motoboy — Divisão Automática de Rotas, Lotes e Cerca de 500m", () => {
  beforeEach(() => {
    resetStoreStateForTests();
    resetDriversForTests();
  });

  it("cadastra Motoboy 1 e Motoboy 2 e agrupa automaticamente entregas por bairro/região sem sobrecarregar nenhum", async () => {
    const mb1 = await upsertMotoboySlot(1, "João");
    const mb2 = await upsertMotoboySlot(2, "Pedro");
    expect(mb1?.nome).toBe("João");
    expect(mb2?.nome).toBe("Pedro");

    // 4 pedidos pagos prontos na loja: 2 no Jardim Amanda (sudoeste) e 2 no Jardim Rosolen (leste), intercalados
    const amanda1 = createNewOrder({
      nome: "Cliente Amanda 1",
      telefone: "19991111111",
      endereco: "Av. Santana, 800 - Jardim Amanda",
      lat: -22.8851,
      lng: -47.2245,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 40,
      frete: 5,
      distanciaKm: 2.8,
      itens: [{ productId: 1, name: "Brahma 300ml", price: 2.59, qty: 12, emoji: "🍺" }],
    });

    const rosolen1 = createNewOrder({
      nome: "Cliente Rosolen 1",
      telefone: "19992222222",
      endereco: "Av. da Emancipação, 1500 - Jardim Rosolen",
      lat: -22.8667,
      lng: -47.1984,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 50,
      frete: 7,
      distanciaKm: 3.9,
      itens: [{ productId: 2, name: "Skol 300ml", price: 2.59, qty: 12, emoji: "🍺" }],
    });

    const amanda2 = createNewOrder({
      nome: "Cliente Amanda 2",
      telefone: "19993333333",
      endereco: "Rua Washington Luís, 210 - Jardim Amanda",
      lat: -22.8862,
      lng: -47.2258,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 35,
      frete: 5,
      distanciaKm: 3.0,
      itens: [{ productId: 19, name: "Spaten 350ml", price: 4.69, qty: 6, emoji: "🍺" }],
    });

    const rosolen2 = createNewOrder({
      nome: "Cliente Rosolen 2",
      telefone: "19994444444",
      endereco: "Rua Orlando Pavan, 320 - Jardim Rosolen",
      lat: -22.8655,
      lng: -47.1969,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 60,
      frete: 7,
      distanciaKm: 4.1,
      itens: [{ productId: 37, name: "Corona 350ml", price: 5.82, qty: 10, emoji: "🍺" }],
    });

    // Dona da adega clica em "Enviar para o Motoboy" nos 4 pedidos em sequência
    expect(releaseOrderFromStore(amanda1.id)).toBe(true);
    expect(releaseOrderFromStore(rosolen1.id)).toBe(true);
    expect(releaseOrderFromStore(amanda2.id)).toBe(true);
    expect(releaseOrderFromStore(rosolen2.id)).toBe(true);

    // Verifica que os 2 pedidos do Jd. Amanda ficaram juntos no mesmo motoboy, e os 2 do Jd. Rosolen no outro (2 e 2)!
    setCurrentMotoboy({ id: mb1!.id, nome: mb1!.nome });
    const acceptedAmanda1 = acceptOrderForDelivery(amanda1.id);
    const acceptedAmanda2 = acceptOrderForDelivery(amanda2.id);
    const blockedRosolen1OnMb1 = acceptOrderForDelivery(rosolen1.id);

    expect(acceptedAmanda1?.entregador?.id).toBe(mb1!.id);
    expect(acceptedAmanda2?.entregador?.id).toBe(mb1!.id);
    expect(blockedRosolen1OnMb1).toBeUndefined();

    setCurrentMotoboy({ id: mb2!.id, nome: mb2!.nome });
    const acceptedRosolen1 = acceptOrderForDelivery(rosolen1.id);
    const acceptedRosolen2 = acceptOrderForDelivery(rosolen2.id);

    expect(acceptedRosolen1?.entregador?.id).toBe(mb2!.id);
    expect(acceptedRosolen2?.entregador?.id).toBe(mb2!.id);
    expect(countMotoboyLoad([acceptedAmanda1!, acceptedAmanda2!, acceptedRosolen1!, acceptedRosolen2!], mb1!.id)).toBe(2);
    expect(countMotoboyLoad([acceptedAmanda1!, acceptedAmanda2!, acceptedRosolen1!, acceptedRosolen2!], mb2!.id)).toBe(2);
  });

  it("prioriza o motoboy disponível na Adega quando o outro já saiu para a rua e isola GPS + cerca de 500m", async () => {
    const mb1 = (await upsertMotoboySlot(1, "João"))!;
    const mb2 = (await upsertMotoboySlot(2, "Pedro"))!;

    const pedidoRua = createNewOrder({
      nome: "Cliente Centro",
      telefone: "19995555555",
      endereco: "Rua Luiz Camilo de Camargo, 350 - Centro",
      lat: -22.8583,
      lng: -47.2202,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 45,
      frete: 5,
      distanciaKm: 3.1,
      itens: [{ productId: 1, name: "Brahma 300ml", price: 2.59, qty: 10, emoji: "🍺" }],
    });

    releaseOrderFromStore(pedidoRua.id);
    setCurrentMotoboy({ id: mb1.id, nome: mb1.nome });
    acceptOrderForDelivery(pedidoRua.id);
    // Motoboy 1 já está longe na rua (a ~1.8 km da Adega)
    updateActiveDeliveriesDriverLocation(-22.8595, -47.2195, 12);

    // Chega um novo pedido na loja -> deve ir direto para o Motoboy 2 (Pedro), que está livre na Adega!
    const novoNaLoja = createNewOrder({
      nome: "Cliente Novo",
      telefone: "19996666666",
      endereco: "Rua Pastor Hugo Gegembauer, 100 - Parque Ortolândia",
      lat: -22.861,
      lng: -47.218,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 38,
      frete: 5,
      distanciaKm: 2.2,
      itens: [{ productId: 2, name: "Skol 300ml", price: 2.59, qty: 8, emoji: "🍺" }],
    });

    releaseOrderFromStore(novoNaLoja.id);

    setCurrentMotoboy({ id: mb2.id, nome: mb2.nome });
    const acceptedByMb2 = acceptOrderForDelivery(novoNaLoja.id);
    expect(acceptedByMb2?.entregador?.id).toBe(mb2.id);
    expect(acceptedByMb2?.entregador?.nome).toBe("Pedro");

    // Quando Pedro entra na cerca de 500m do cliente dele, notifica com o nome "Pedro"
    const waLog = updateOrderDistance(novoNaLoja.id, 320);
    expect(waLog).not.toBeNull();
    expect(waLog?.mensagem).toContain("Pedro");
    expect(waLog?.distanciaMetros).toBe(320);
  });

  it("redistribui pedido PREPARANDO apenas se o motoboy for pausado pela loja (sem roubar quando está ativo no Maps)", async () => {
    const mb1 = (await upsertMotoboySlot(1, "João"))!;
    const mb2 = (await upsertMotoboySlot(2, "Pedro"))!;

    const pedido = createNewOrder({
      nome: "Cliente Fiel",
      telefone: "19997777777",
      endereco: "Rua Agnaldo Roberto Zanre, 120 - Parque São Miguel",
      lat: -22.8745,
      lng: -47.2155,
      metodoPgto: "PAGAR_NA_ENTREGA",
      subtotal: 30,
      frete: 5,
      distanciaKm: 0.6,
      itens: [{ productId: 1, name: "Brahma 300ml", price: 2.59, qty: 6, emoji: "🍺" }],
    });

    releaseOrderFromStore(pedido.id, { preferredMotoboyId: mb1.id });
    // Mesmo sem heartbeat recente (ex.: João está com Google Maps aberto), continua com João!
    expect(autoAssignOrderToMotoboy(pedido.id, true)?.id).toBe(mb1.id);

    // Se a dona pausar João no turno, transfere automaticamente para Pedro!
    await setMotoboyActive(mb1.id, false);
    expect(autoAssignOrderToMotoboy(pedido.id, true)?.id).toBe(mb2.id);
  });

  it("identifica e isola registros de sistema __DRIVER__ para nunca aparecerem como pedidos", () => {
    const sysRow = {
      id: `${SYSTEM_DRIVER_ID_PREFIX}mb-slot-1-abc`,
      codigo: "MB1",
      status: SYSTEM_DRIVER_STATUS,
      entregador: { id: "mb-slot-1-abc", slot: 1, nome: "João", ativo: true },
    };
    expect(isSystemDriverOrderRow(sysRow)).toBe(true);
    ingestRemoteDriverRow(sysRow);
  });
});
