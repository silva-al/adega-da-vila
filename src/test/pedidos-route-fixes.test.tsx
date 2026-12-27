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

const h = vi.hoisted(() => ({
  orders: [] as unknown[],
  release: vi.fn(() => true),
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
    cancelOrderDelivery: h.cancel,
    deleteOrder: h.deleteOrder,
  };
});

function makeOrder(over: Record<string, unknown>) {
  return {
    id: "o1",
    codigo: "#0001",
    clienteId: "c1",
    cliente: {
      id: "c1",
      nome: "João Teste",
      email: "",
      telefone: "(19) 99999-8888",
      dataNasc: "",
      endereco: "Rua B, 200",
      lat: -22.85,
      lng: -47.2,
      criadoEm: "",
    },
    status: "PENDENTE",
    subtotal: 30.3,
    frete: 4.6,
    total: 34.9,
    metodoPgto: "PAGAR_NA_ENTREGA",
    pagamento: { status: "NAO_APLICAVEL", gateway: "MANUAL" },
    itens: [{ productId: 1, name: "Heineken", price: 10.1, qty: 3, emoji: "" }],
    distanciaMetros: 1200,
    notificadoGeofence: false,
    criadoEm: new Date().toISOString(),
    ...over,
  };
}

async function renderPedidos() {
  const mod = await import("@/routes/pedidos");
  const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
  return { Comp, ...render(<Comp />) };
}

beforeEach(() => {
  vi.clearAllMocks();
  h.orders = [];
  h.release.mockImplementation(() => true);
});

describe("/pedidos correções cirúrgicas", () => {
  it("evita duplo disparo e toast falso de erro em clique duplo rápido ao liberar pedido", async () => {
    h.orders = [makeOrder({ id: "dbl-1", codigo: "#0010" })];
    await renderPedidos();

    fireEvent.click(screen.getByText("#0010"));
    fireEvent.click(screen.getByRole("checkbox"));

    const sendBtn = screen.getByRole("button", { name: /^Enviar para o Motoboy$/ });
    fireEvent.click(sendBtn);
    fireEvent.click(sendBtn);

    expect(h.release).toHaveBeenCalledTimes(1);
    expect(h.release).toHaveBeenCalledWith("dbl-1");
    expect(screen.getByText(/Pedido #0010 enviado para o Motoboy!/)).toBeInTheDocument();
    expect(screen.queryByText(/não pôde ser enviado/)).not.toBeInTheDocument();
  });

  it("evita duplo disparo ao confirmar cancelamento", async () => {
    h.orders = [makeOrder({ id: "dbl-canc", codigo: "#0011" })];
    await renderPedidos();

    fireEvent.click(screen.getByText("#0011"));
    fireEvent.click(screen.getByRole("button", { name: /Cancelar \/ Excluir Pedido/ }));

    const confirmBtn = screen.getByRole("button", { name: /Sim, cancelar/ });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(h.deleteOrder).toHaveBeenCalledTimes(1);
    expect(h.deleteOrder).toHaveBeenCalledWith("dbl-canc");
  });

  it("oculta pedido Mercado Pago ainda pendente e exibe opção de estorno quando PAGO", async () => {
    h.orders = [
      makeOrder({
        id: "mp-ext",
        codigo: "#0012",
        metodoPgto: "PIX",
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PENDENTE",
          externalPaymentId: "mp_pay_999",
        },
      }),
    ];
    const { Comp, rerender } = await renderPedidos();
    expect(screen.queryByText("#0012")).not.toBeInTheDocument();

    h.orders = [
      makeOrder({
        id: "mp-paid",
        codigo: "#0013",
        metodoPgto: "PIX",
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "PAGO",
          externalPaymentId: "mp_pay_1000",
        },
      }),
    ];
    rerender(<Comp />);
    fireEvent.click(screen.getByText("#0013"));
    expect(screen.getByRole("button", { name: /Cancelar Pedido \(Estornar\)/ })).toBeInTheDocument();
  });

  it("calcula troco e subtotal de item sem erro de ponto flutuante e limpa estado quando pedido sai da fila", async () => {
    const base = makeOrder({ id: "float-1", codigo: "#0014", total: 34.9 });
    h.orders = [
      {
        ...base,
        cliente: { ...base.cliente, trocoPara: 50 },
      },
    ];
    const { Comp, rerender } = await renderPedidos();

    fireEvent.click(screen.getByText("#0014"));
    expect(screen.getAllByText(/R\$\s*15,10/).length).toBeGreaterThan(0);
    expect(screen.getByText(/R\$\s*30,30/)).toBeInTheDocument();

    // Marca item e remove o pedido externamente (ex: cancelado em outra aba)
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByText("1/1 conferidos")).toBeInTheDocument();

    h.orders = [];
    rerender(<Comp />);
    expect(screen.getByText(/Nenhum pedido para separar no momento/)).toBeInTheDocument();

    // Se por algum motivo voltar para PENDENTE, não deve reaproveitar checkbox antigo marcado
    h.orders = [
      {
        ...base,
        cliente: { ...base.cliente, trocoPara: 50 },
      },
    ];
    rerender(<Comp />);
    expect(screen.getByText("0/1 conf.")).toBeInTheDocument();
  });

  it("alerta somente novos pedidos após janela de aquecimento inicial em /pedidos", async () => {
    const notif = await import("@/lib/notifications");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.orders = [];
    const { Comp, rerender } = await renderPedidos();

    h.orders = [makeOrder({ id: "old-p", codigo: "#0015" })];
    rerender(<Comp />);
    expect(notif.playOrderAlertSound).not.toHaveBeenCalled();
    expect(notif.sendBrowserNotification).not.toHaveBeenCalled();

    vi.advanceTimersByTime(6500);
    h.orders = [
      makeOrder({ id: "old-p", codigo: "#0015" }),
      makeOrder({ id: "new-p", codigo: "#0016" }),
    ];
    rerender(<Comp />);

    expect(notif.playOrderAlertSound).toHaveBeenCalledTimes(1);
    expect(notif.sendBrowserNotification).toHaveBeenCalledTimes(1);
    expect(vi.mocked(notif.sendBrowserNotification).mock.calls[0]![0]).toContain("#0016");
    vi.useRealTimers();
  });

  it("exibe alerta ao operador quando ORDER_SYNC_ERROR_EVENT é disparado", async () => {
    const { ORDER_SYNC_ERROR_EVENT } = await import("@/lib/store");
    await renderPedidos();

    fireEvent(
      window,
      new CustomEvent(ORDER_SYNC_ERROR_EVENT, {
        detail: { orderId: "o1", message: "Falha de rede no Supabase" },
      }),
    );

    expect(
      screen.getByText(/Falha ao sincronizar pedido: Falha de rede no Supabase/),
    ).toBeInTheDocument();
  });
});
