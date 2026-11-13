import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bike,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  RotateCcw,
  Store,
  Trash2,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  acceptOrderForDelivery,
  brl,
  cancelOrderDelivery,
  clearCancelledOrders,
  deleteOrder,
  resetGeofenceCacheForOrder,
  updateOrderDistance,
  useStore,
  type Pedido,
} from "@/lib/store";

export const Route = createFileRoute("/motoboy")({
  head: () => ({
    meta: [
      { title: "App do Motoboy • Adega da Vila" },
      {
        name: "description",
        content: "Painel exclusivo de entregas com rota direta no Google Maps para motoboys.",
      },
    ],
  }),
  component: MotoboyPage,
});

function stripComplementForMaps(address: string): string {
  return address
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*•\s*/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*,+/g, ",")
    .trim();
}

function buildMapsDirectionsUrl(order: Pedido): string {
  const rawAddr = order.cliente.endereco?.trim();
  const cleanAddr = rawAddr ? stripComplementForMaps(rawAddr) : "";
  const destination = cleanAddr
    ? cleanAddr
    : `${order.cliente.lat},${order.cliente.lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;
}

function MotoboyPage() {
  const { orders, driver } = useStore();
  const [tab, setTab] = useState<"novos" | "em_rota" | "entregues">("novos");
  const [toast, setToast] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const { novos, emRota, entregues } = useMemo(() => {
    const n: Pedido[] = [];
    const r: Pedido[] = [];
    const e: Pedido[] = [];
    for (const o of orders) {
      if (o.status === "PENDENTE" || o.status === "PREPARANDO") n.push(o);
      else if (o.status === "EM_ROTA" || o.status === "PROXIMO_500M") r.push(o);
      else e.push(o);
    }
    return { novos: n, emRota: r, entregues: e };
  }, [orders]);

  const activeList = tab === "novos" ? novos : tab === "em_rota" ? emRota : entregues;
  const cancelledCount = entregues.filter((o) => o.status === "CANCELADO").length;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="min-h-screen bg-background pb-12 text-foreground">
      {/* Header exclusivo do Motoboy */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/40">
              <Bike className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
                  App do Motoboy
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Online
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {driver.nome} • {driver.veiculo} ({driver.placa})
              </p>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-xs font-bold text-muted-foreground transition hover:border-primary hover:text-foreground"
          >
            <Store className="h-3.5 w-3.5 text-primary" />
            <span>Loja</span>
          </Link>
        </div>

        {/* Abas de status */}
        <div className="mx-auto grid max-w-2xl grid-cols-3 gap-2 px-4 pb-3">
          <button
            type="button"
            onClick={() => setTab("novos")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold transition ${
              tab === "novos"
                ? "border-primary bg-primary text-primary-foreground shadow"
                : "bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Novos</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                tab === "novos" ? "bg-black/20" : "bg-primary/15 text-primary"
              }`}
            >
              {novos.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("em_rota")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold transition ${
              tab === "em_rota"
                ? "border-primary bg-primary text-primary-foreground shadow"
                : "bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Em Rota</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                tab === "em_rota" ? "bg-black/20" : "bg-amber-500/15 text-amber-400"
              }`}
            >
              {emRota.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("entregues")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold transition ${
              tab === "entregues"
                ? "border-primary bg-primary text-primary-foreground shadow"
                : "bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Entregues</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                tab === "entregues" ? "bg-black/20" : "bg-emerald-500/15 text-emerald-400"
              }`}
            >
              {entregues.length}
            </span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="mx-auto mt-3 max-w-2xl px-4">
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300">
            {toast}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-2xl space-y-3.5 px-4 pt-4">
        {tab === "entregues" && cancelledCount > 0 && (
          <div className="flex items-center justify-between rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs">
            <span className="font-bold text-destructive">
              {cancelledCount} {cancelledCount === 1 ? "pedido cancelado" : "pedidos cancelados"}
            </span>
            <button
              type="button"
              onClick={() => {
                clearCancelledOrders();
                notify("Pedidos cancelados excluídos da tela.");
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-destructive px-3 py-1.5 text-[11px] font-extrabold text-destructive-foreground transition hover:brightness-110"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Limpar cancelados</span>
            </button>
          </div>
        )}

        {activeList.length === 0 ? (
          <div className="rounded-3xl border bg-card p-8 text-center">
            <Bike className="mx-auto mb-2 h-8 w-8 text-muted-foreground/60" />
            <p className="text-sm font-bold text-foreground">
              {tab === "novos"
                ? "Nenhum pedido novo aguardando aceite."
                : tab === "em_rota"
                  ? "Nenhuma entrega em rota no momento."
                  : "Nenhuma entrega concluída ainda."}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Assim que o cliente finalizar o pedido com o CEP, ele aparece aqui automaticamente.
            </p>
          </div>
        ) : (
          activeList.map((order) => {
            const mapsUrl = buildMapsDirectionsUrl(order);
            const isNew = order.status === "PENDENTE" || order.status === "PREPARANDO";
            const isActive = order.status === "EM_ROTA" || order.status === "PROXIMO_500M";
            const isDelivered = order.status === "ENTREGUE";
            const isCancelled = order.status === "CANCELADO";
            const phoneDigits = order.cliente.telefone.replace(/\D/g, "");

            return (
              <article
                key={order.id}
                className={`rounded-3xl border bg-card p-4 shadow-sm transition ${
                  isNew
                    ? "border-primary/60 ring-1 ring-primary/20"
                    : isActive
                      ? "border-amber-500/40"
                      : "border-border/60 opacity-90"
                }`}
              >
                {/* Cabeçalho do pedido */}
                <div className="flex items-start justify-between gap-2 border-b pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-black text-primary">{order.codigo}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          isNew
                            ? "bg-primary/15 text-primary"
                            : order.status === "PROXIMO_500M"
                              ? "bg-amber-500/20 text-amber-300"
                              : isActive
                                ? "bg-sky-500/15 text-sky-300"
                                : isCancelled
                                  ? "bg-destructive/15 text-destructive"
                                  : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {isNew
                          ? "Novo Pedido"
                          : order.status === "PROXIMO_500M"
                            ? "Chegando (<500m)"
                            : isActive
                              ? "Em Rota"
                              : isCancelled
                                ? "Cancelada"
                                : "Entregue"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-foreground">{order.cliente.nome}</p>
                  </div>

                  <div className="text-right">
                    <span className="block text-base font-black text-foreground">
                      {brl(order.total)}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">
                      {order.metodoPgto === "CARTAO_CREDITO" ? "Cartão" : order.metodoPgto}
                    </span>
                  </div>
                </div>

                {/* Endereço GPS do cliente */}
                <div className="mt-3 rounded-2xl border bg-background/80 p-3">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-snug text-foreground">
                        {order.cliente.endereco}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Distância: {order.distanciaMetros >= 1000
                          ? `${(order.distanciaMetros / 1000).toFixed(1)} km`
                          : `${order.distanciaMetros} m`}{" "}
                        • Frete {brl(order.frete)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Itens do pedido para conferência */}
                <div className="mt-3 space-y-1 rounded-2xl border bg-background/50 p-3 text-xs">
                  <p className="mb-1 text-[10px] font-extrabold tracking-wider text-muted-foreground uppercase">
                    Itens para levar
                  </p>
                  {order.itens.map((it, idx) => (
                    <div key={`${order.id}-${it.productId}-${idx}`} className="flex justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {it.qty}x {it.name}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {brl(it.price * it.qty)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Ações rápidas do Motoboy */}
                <div className="mt-3.5 space-y-2">
                  {isNew && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          acceptOrderForDelivery(order.id);
                          setTab("em_rota");
                          notify(`Pedido ${order.codigo} aceito! Rota liberada no Maps.`);
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-xs font-extrabold text-primary-foreground shadow transition hover:brightness-110 active:scale-95"
                      >
                        <PackageCheck className="h-4 w-4" />
                        <span>Aceitar Corrida</span>
                      </button>

                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => {
                          acceptOrderForDelivery(order.id);
                          setTab("em_rota");
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-xs font-extrabold text-black shadow transition hover:brightness-110 active:scale-95"
                      >
                        <Navigation className="h-4 w-4" />
                        <span>Aceitar e Abrir Maps</span>
                      </a>
                    </div>
                  )}

                  {isActive && (
                    <>
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 py-3.5 text-sm font-black text-white shadow-md transition hover:brightness-110 active:scale-95"
                      >
                        <Navigation className="h-4 w-4" />
                        <span>Abrir Rota no Maps (GPS)</span>
                      </a>

                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={`https://wa.me/${phoneDigits}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-center gap-1.5 rounded-xl border bg-background py-2.5 text-xs font-bold text-foreground transition hover:border-primary"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                          <span>WhatsApp Cliente</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            updateOrderDistance(order.id, 350);
                            notify(`Cliente do pedido ${order.codigo} avisado que você está chegando!`);
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>Chegando (&lt;500m)</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          updateOrderDistance(order.id, 0);
                          setTab("entregues");
                          notify(`Entrega ${order.codigo} finalizada!`);
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-xs font-black text-black shadow transition hover:brightness-110 active:scale-95"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Confirmar Entrega (Entregue)</span>
                      </button>
                    </>
                  )}

                  {(isNew || isActive) && (
                    <div className="pt-1">
                      {confirmCancelId === order.id ? (
                        <div className="flex items-center gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-2">
                          <span className="flex-1 text-[11px] font-bold text-destructive">
                            Confirmar cancelamento desta entrega?
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="rounded-xl border bg-background px-3 py-1.5 text-[11px] font-bold text-foreground"
                          >
                            Não
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              cancelOrderDelivery(order.id);
                              setConfirmCancelId(null);
                              setTab("entregues");
                              notify(`Entrega ${order.codigo} cancelada.`);
                            }}
                            className="rounded-xl bg-destructive px-3 py-1.5 text-[11px] font-extrabold text-destructive-foreground"
                          >
                            Sim, cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(order.id)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-destructive/35 bg-destructive/10 py-2.5 text-xs font-extrabold text-destructive transition hover:bg-destructive/20"
                        >
                          <XCircle className="h-4 w-4" />
                          <span>Cancelar Entrega</span>
                        </button>
                      )}
                    </div>
                  )}

                  {(isDelivered || isCancelled) && (
                    <div
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                        isCancelled
                          ? "border-destructive/30 bg-destructive/10"
                          : "border-emerald-500/30 bg-emerald-500/10"
                      }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 font-bold ${
                          isCancelled ? "text-destructive" : "text-emerald-400"
                        }`}
                      >
                        {isCancelled ? (
                          <>
                            <XCircle className="h-4 w-4" /> Entrega cancelada
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Entrega concluída
                          </>
                        )}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            resetGeofenceCacheForOrder(order.id);
                            setTab("em_rota");
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                        >
                          <RotateCcw className="h-3 w-3" /> Reabrir rota
                        </button>
                        {isCancelled && (
                          <button
                            type="button"
                            onClick={() => {
                              deleteOrder(order.id);
                              notify(`Pedido ${order.codigo} excluído.`);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-destructive/15 px-2 py-1 text-[11px] font-bold text-destructive transition hover:bg-destructive/25"
                          >
                            <Trash2 className="h-3 w-3" /> Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}

