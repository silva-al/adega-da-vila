import { createFileRoute } from "@tanstack/react-router";
import {
  Bike,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Package,
  Send,
  Store,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  brl,
  releaseOrderFromStore,
  useStore,
  type Pedido,
} from "@/lib/store";
import { isOrderReadyForStorePreparation } from "@/lib/payments";

export const Route = createFileRoute("/pedidos")({
  head: () => ({
    meta: [
      { title: "Separar Pedidos • Adega da Vila" },
      {
        name: "description",
        content:
          "Painel da Adega da Vila para separar os pedidos e enviar para o motoboy.",
      },
    ],
  }),
  component: SepararPedidosPage,
});

function formatPaymentLabel(order: Pedido): string {
  if (order.pagamento?.status === "PAGO") {
    const tipo =
      order.metodoPgto === "PIX"
        ? "Pix"
        : order.metodoPgto === "CARTAO_DEBITO"
          ? "Débito"
          : "Crédito";
    return `Pago Online (${tipo})`;
  }
  if (order.metodoPgto === "PAGAR_NA_ENTREGA") {
    return "Cobrar na Entrega (Maquininha / Dinheiro)";
  }
  if (order.metodoPgto === "PIX") {
    return "Pix";
  }
  return order.metodoPgto === "CARTAO_DEBITO"
    ? "Cartão de Débito"
    : "Cartão de Crédito";
}

function SepararPedidosPage() {
  const { orders } = useStore();
  const [toast, setToast] = useState<string | null>(null);
  const [checkedItemsByOrder, setCheckedItemsByOrder] = useState<
    Record<string, Record<number, boolean>>
  >({});

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  // Mostra apenas os pedidos que estão aguardando a dona da adega separar (status === "PENDENTE")
  const paraSeparar = useMemo(
    () =>
      orders.filter(
        (o) => o.status === "PENDENTE" && isOrderReadyForStorePreparation(o),
      ),
    [orders],
  );

  const toggleItemChecked = (orderId: string, itemIdx: number) => {
    setCheckedItemsByOrder((prev) => {
      const currentOrder = prev[orderId] ?? {};
      return {
        ...prev,
        [orderId]: {
          ...currentOrder,
          [itemIdx]: !currentOrder[itemIdx],
        },
      };
    });
  };

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      {/* Header limpo: apenas Separar Pedidos */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Adega da Vila"
              className="h-10 w-10 rounded-full border border-primary/40 object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
                  Separar Pedidos • Adega
                </h1>
                <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-black text-black">
                  {paraSeparar.length}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Confira o pedido e o endereço e clique em Enviar para o Motoboy
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/motoboy"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-300 transition hover:border-emerald-400"
            >
              <Bike className="h-3.5 w-3.5" />
              <span>Motoboy</span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold transition hover:border-primary"
            >
              <Store className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Loja</span>
            </a>
          </div>
        </div>
      </header>

      {toast && (
        <div className="mx-auto mt-3 max-w-2xl px-4">
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        {paraSeparar.length === 0 ? (
          <div className="rounded-3xl border bg-card p-10 text-center">
            <Package className="mx-auto mb-2.5 h-9 w-9 text-muted-foreground/60" />
            <p className="text-sm font-bold text-foreground">
              Nenhum pedido para separar no momento.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Assim que um cliente finalizar um pedido, ele aparece aqui com os itens e o endereço para você separar e enviar ao motoboy.
            </p>
          </div>
        ) : (
          paraSeparar.map((order) => {
            const checkedMap = checkedItemsByOrder[order.id] ?? {};

            return (
              <article
                key={order.id}
                className="rounded-3xl border border-amber-500/60 bg-card p-4 shadow-md ring-1 ring-amber-500/20"
              >
                {/* Cabeçalho: Código, Cliente e Valor */}
                <div className="flex items-start justify-between gap-2 border-b pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-black text-primary">{order.codigo}</span>
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                        {formatPaymentLabel(order)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-extrabold text-foreground">
                      {order.cliente.nome}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="block text-base font-black text-primary">
                      {brl(order.total)}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground">
                      Frete {brl(order.frete)}
                    </span>
                  </div>
                </div>

                {/* Endereço do Cliente */}
                <div className="mt-3 rounded-2xl border bg-background/80 p-3 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="text-[10px] font-extrabold tracking-wider text-muted-foreground uppercase">
                        Endereço de Entrega
                      </p>
                      <p className="mt-0.5 text-xs font-bold leading-snug text-foreground">
                        {order.cliente.endereco}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Itens do Pedido para Separar */}
                <div className="mt-3 rounded-2xl border bg-background/60 p-3 text-xs">
                  <p className="mb-2 text-[10px] font-extrabold tracking-wider text-muted-foreground uppercase">
                    Pedido para separar
                  </p>
                  <div className="space-y-1.5">
                    {order.itens.map((it, idx) => {
                      const isChecked = Boolean(checkedMap[idx]);
                      return (
                        <button
                          key={`${order.id}-${it.productId}-${idx}`}
                          type="button"
                          onClick={() => toggleItemChecked(order.id, idx)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                            isChecked
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                              : "bg-card text-foreground hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[11px] font-black ${
                                isChecked
                                  ? "border-emerald-400 bg-emerald-500 text-black"
                                  : "border-muted-foreground/40 bg-background"
                              }`}
                            >
                              {isChecked ? "✓" : ""}
                            </span>
                            <span
                              className={`text-xs font-extrabold ${
                                isChecked ? "line-through opacity-80" : ""
                              }`}
                            >
                              {it.qty}x {it.name}
                            </span>
                          </div>
                          <span className="shrink-0 font-semibold text-muted-foreground">
                            {brl(it.price * it.qty)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Botão direto: Enviar para o Motoboy */}
                <button
                  type="button"
                  onClick={() => {
                    releaseOrderFromStore(order.id);
                    notify(`Pedido ${order.codigo} enviado para o Motoboy!`);
                  }}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-black text-black shadow-lg transition hover:brightness-110 active:scale-95"
                >
                  <Send className="h-4 w-4" />
                  <span>Enviar para o Motoboy</span>
                </button>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}
