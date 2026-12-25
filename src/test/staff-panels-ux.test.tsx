import { fireEvent, render, screen } from "@testing-library/react";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("@/lib/geocode", () => ({ geocodeAppAddress: vi.fn().mockResolvedValue(null) }));

const h = vi.hoisted(() => ({
  orders: [] as unknown[],
  release: vi.fn(() => true),
  accept: vi.fn(() => undefined as unknown),
  updateDistance: vi.fn(),
  reopen: vi.fn(),
  cancel: vi.fn(),
  deleteOrder: vi.fn(),
}));

vi.mock("@/lib/store", async (orig) => {
  const actual = await orig<typeof import("@/lib/store")>();
  return {
    ...actual,
    useStore: () => ({
      orders: h.orders,
      driver: { nome: "Moto", veiculo: "CG" },
      products: actual.PRODUCTS,
    }),
    releaseOrderFromStore: h.release,
    acceptOrderForDelivery: h.accept,
    updateOrderDistance: h.updateDistance,
    resetGeofenceCacheForOrder: h.reopen,
    cancelOrderDelivery: h.cancel,
    deleteOrder: h.deleteOrder,
    setDriverLiveSnapshot: vi.fn(),
    clearDriverLiveSnapshot: vi.fn(),
    updateActiveDeliveriesDriverLocation: vi.fn(),
    updateOrderClienteCoords: vi.fn(),
  };
});

function makeOrder(over: Record<string, unknown>) {
  return {
    id: "o1",
    codigo: "#A1",
    clienteId: "c1",
    cliente: {
      id: "c1",
      nome: "Maria Silva",
      email: "",
      telefone: "(11) 98888-7777",
      dataNasc: "",
      endereco: "Rua A, 10",
      lat: -23.5,
      lng: -46.6,
      criadoEm: "",
    },
    status: "PENDENTE",
    subtotal: 20,
    frete: 5,
    total: 25,
    metodoPgto: "PAGAR_NA_ENTREGA",
    pagamento: { status: "NAO_APLICAVEL", gateway: "MANUAL" },
    itens: [
      { productId: 1, name: "Heineken", price: 10, qty: 1, emoji: "" },
      { productId: 2, name: "Skol", price: 10, qty: 1, emoji: "" },
    ],
    distanciaMetros: 1200,
    notificadoGeofence: false,
    criadoEm: new Date(Date.now() - 12 * 60000).toISOString(),
    ...over,
  };
}

async function renderRoute(path: "pedidos" | "motoboy") {
  const mod =
    path === "pedidos" ? await import("@/routes/pedidos") : await import("@/routes/motoboy");
  const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
  return render(<Comp />);
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("/pedidos", () => {
  it("ordena FIFO, mostra tempo/WhatsApp, exibe detalhes exatos do produto e bloqueia envio até conferir 100% dos itens", async () => {
    h.orders = [
      makeOrder({ id: "new", codigo: "#NOVO", criadoEm: new Date().toISOString() }),
      makeOrder({ id: "old", codigo: "#VELHO" }),
    ];
    await renderRoute("pedidos");

    const codes = screen.getAllByText(/^#(NOVO|VELHO)$/).map((el) => el.textContent);
    expect(codes).toEqual(["#VELHO", "#NOVO"]);
    expect(screen.getByText("há 12 min")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /98888-7777/ })[0]).toHaveAttribute(
      "href",
      "https://wa.me/5511988887777",
    );
    // Mostra detalhes exatos do produto (foto, descrição e selo retornável)
    expect(screen.getAllByText(/Litrinho retornável trincando/i).length).toBeGreaterThan(0);

    // Enquanto faltam itens para conferir, o botão fica bloqueado (disabled)
    const blockedBtn = screen.getAllByRole("button", {
      name: /Confira os 2 itens acima para liberar/i,
    })[0]!;
    expect(blockedBtn).toBeDisabled();
    fireEvent.click(blockedBtn);
    expect(h.release).not.toHaveBeenCalled();

    // Conferindo 1 de 2 -> ainda bloqueado
    const boxes = screen.getAllByRole("checkbox").slice(0, 2);
    fireEvent.click(boxes[0]!);
    expect(
      screen.getByRole("button", { name: /Confira o item acima para liberar/i }),
    ).toBeDisabled();

    // Conferindo todos (2/2) -> libera o botão verde Enviar para o Motoboy
    fireEvent.click(boxes[1]!);
    expect(screen.getByText("2/2 conferidos")).toBeInTheDocument();
    const readyBtn = screen.getByRole("button", { name: /^Enviar para o Motoboy$/ });
    expect(readyBtn).not.toBeDisabled();
    fireEvent.click(readyBtn);
    expect(h.release).toHaveBeenCalledWith("old");
  });

  it("permite cancelar/excluir pedido com confirmação (exclui direto sem pgto online e estorna no Mercado Pago)", async () => {
    h.orders = [
      makeOrder({ id: "cash", codigo: "#CASH", metodoPgto: "PAGAR_NA_ENTREGA" }),
      makeOrder({
        id: "paid",
        codigo: "#PIX1",
        metodoPgto: "PIX",
        pagamento: { gateway: "MERCADO_PAGO", status: "PAGO", externalPaymentId: "mp_123" },
        criadoEm: new Date().toISOString(),
      }),
    ];
    await renderRoute("pedidos");

    // 1) Pedido Pagar na Entrega -> exclui após confirmação
    fireEvent.click(screen.getByRole("button", { name: /Cancelar \/ Excluir Pedido/ }));
    expect(h.deleteOrder).not.toHaveBeenCalled();
    expect(screen.getByText(/Cancelar e excluir o pedido #CASH\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Não$/ }));
    expect(screen.queryByText(/Cancelar e excluir o pedido #CASH\?/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Cancelar \/ Excluir Pedido/ }));
    fireEvent.click(screen.getByRole("button", { name: /Sim, cancelar/ }));
    expect(h.deleteOrder).toHaveBeenCalledWith("cash");

    // 2) Pedido Pago Online (Mercado Pago) -> cancela e dispara estorno automático
    fireEvent.click(screen.getByRole("button", { name: /Cancelar Pedido \(Estornar\)/ }));
    expect(h.cancel).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Cancelar #PIX1 e estornar pagamento ao cliente\?/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sim, cancelar/ }));
    expect(h.cancel).toHaveBeenCalledWith("paid", {
      cancelledBy: "LOJA",
      reason: "Cancelado pela Adega a pedido do cliente",
    });
  });
});

describe("alerta de nova entrega", () => {
  it("não notifica pedidos que já existiam ao abrir (carga inicial), só os novos depois", async () => {
    const notif = await import("@/lib/notifications");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.orders = [];
    const view = await renderRoute("motoboy");
    // cache/servidor chegam logo depois com pedido já existente
    h.orders = [makeOrder({ id: "velho", status: "PREPARANDO" })];
    const mod = await import("@/routes/motoboy");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    view.rerender(<Comp />);
    expect(notif.sendBrowserNotification).not.toHaveBeenCalled();

    vi.advanceTimersByTime(7000);
    h.orders = [
      makeOrder({ id: "velho", status: "PREPARANDO" }),
      makeOrder({ id: "novo", codigo: "#B2", status: "PREPARANDO" }),
    ];
    view.rerender(<Comp />);
    expect(notif.sendBrowserNotification).toHaveBeenCalledTimes(1);
    expect(vi.mocked(notif.sendBrowserNotification).mock.calls[0]![0]).toContain("#B2");
    vi.useRealTimers();
  });
});

describe("/motoboy", () => {
  it("mostra erro quando aceitar falha", async () => {
    h.orders = [makeOrder({ status: "PREPARANDO" })];
    await renderRoute("motoboy");
    fireEvent.click(screen.getByRole("button", { name: /Aceitar Corrida/ }));
    expect(screen.getByText(/Não foi possível aceitar #A1/)).toBeInTheDocument();
  });

  it("Confirmar Entrega exige segundo toque", async () => {
    window.history.replaceState(null, "", "/motoboy?aba=em_rota");
    h.orders = [makeOrder({ status: "EM_ROTA" })];
    await renderRoute("motoboy");
    fireEvent.click(screen.getByRole("button", { name: /Confirmar Entrega/ }));
    expect(h.updateDistance).not.toHaveBeenCalled();
    expect(screen.getByText(/Confirma que entregou o pedido #A1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Ainda não entreguei/ }));
    expect(screen.queryByText(/Confirma que entregou/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Confirmar Entrega/ }));
    fireEvent.click(screen.getByRole("button", { name: /Sim, foi entregue/ }));
    expect(h.updateDistance).toHaveBeenCalledWith("o1", 0);
  });

  it("Reabrir rota exige confirmação", async () => {
    window.history.replaceState(null, "", "/motoboy?aba=entregues");
    h.orders = [makeOrder({ status: "ENTREGUE" })];
    await renderRoute("motoboy");
    fireEvent.click(screen.getByRole("button", { name: /Reabrir rota/ }));
    expect(h.reopen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Não$/ }));
    fireEvent.click(screen.getByRole("button", { name: /Reabrir rota/ }));
    fireEvent.click(screen.getByRole("button", { name: /Sim, reabrir/ }));
    expect(h.reopen).toHaveBeenCalledWith("o1");
  });

  it("exibe valor de troco calculado em /pedidos e /motoboy e oculta cancelados sem estorno pendente", async () => {
    const baseOrder = makeOrder({
      id: "troco1",
      codigo: "#TR1",
      total: 25,
    });
    h.orders = [
      {
        ...baseOrder,
        status: "PENDENTE",
        cliente: { ...baseOrder.cliente, trocoPara: 100 },
      },
    ];
    const pedidosView = await renderRoute("pedidos");
    expect(screen.getByText(/Cliente pediu troco para/i)).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s*75,00/).length).toBeGreaterThan(0);
    pedidosView.unmount();

    window.history.replaceState(null, "", "/motoboy?aba=em_rota");
    h.orders = [
      {
        ...baseOrder,
        status: "EM_ROTA",
        cliente: { ...baseOrder.cliente, trocoPara: 100 },
      },
      makeOrder({
        id: "canc-cash",
        codigo: "#CANC1",
        status: "CANCELADO",
        metodoPgto: "PAGAR_NA_ENTREGA",
      }),
    ];
    await renderRoute("motoboy");
    expect(screen.getAllByText(/R\$\s*75,00/).length).toBeGreaterThan(0);
    // Aba Entregues deve contar 0 (cancelado sem estorno online some de tudo)
    expect(screen.getByRole("tab", { name: /Entregues/ })).toHaveTextContent("0");
  });
});
