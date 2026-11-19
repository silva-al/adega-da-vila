import { createFileRoute } from "@tanstack/react-router";
import {
  Bell,
  Bike,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  Store,
  Trash2,
  XCircle,
} from "lucide-react";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  brl,
  cancelOrderDelivery,
  clearCancelledOrders,
  deleteOrder,
  getMyOrderIds,
  releaseOrderFromStore,
  useStore,
  type Pedido,
} from "@/lib/store";
import {
  isAwaitingOnlinePayment,
  isOrderReadyForStorePreparation,
} from "@/lib/payments";
import {
  ADEGA_ORIGIN,
  haversineMeters,
  sortOrdersNearestToFarthest,
} from "@/lib/routeOrder";

const LiveDeliveryMap = lazy(() => import("@/components/LiveDeliveryMap"));

export const Route = createFileRoute("/pedidos")({
  head: () => ({
    meta: [
      { title: "Pedidos & Separação • Adega da Vila" },
      {
        name: "description",
        content:
          "Acompanhamento de pedidos do cliente e painel de separação e liberação da Adega da Vila.",
      },
    ],
  }),
  component: PedidosPage,
});

type ViewMode = "cliente" | "loja";
type StoreTab = "separar" | "liberados" | "historico";

function getInitialViewMode(): ViewMode {
  if (typeof window === "undefined") return "cliente";
  const params = new URLSearchParams(window.location.search);
  const modo = (params.get("modo") ?? params.get("painel") ?? "").toLowerCase();
  if (modo === "loja" || modo === "adega" || modo === "separar" || modo === "admin") {
    return "loja";
  }
  return "cliente";
}

function getInitialOrderId(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return params.get("pedido") || null;
}

function formatPaymentBadgeLabel(order: Pedido): string {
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
    return "Pagar na Entrega (Maquininha / Dinheiro)";
  }
  if (order.metodoPgto === "PIX") {
    return "Pix (Aguardando confirmação)";
  }
  return order.metodoPgto === "CARTAO_DEBITO"
    ? "Cartão de Débito"
    : "Cartão de Crédito";
}

function PedidosPage() {
  const { orders } = useStore();
  const [viewMode, setViewMode] = useState<ViewMode>("cliente");
  const [storeTab, setStoreTab] = useState<StoreTab>("separar");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [myOrderIds, setMyOrderIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [checkedItemsByOrder, setCheckedItemsByOrder] = useState<
    Record<string, Record<number, boolean>>
  >({});
  const [notifSupported, setNotifSupported] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>("default");
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());
  const prevOrdersStatusRef = useRef<Map<string, Pedido["status"]>>(new Map());

  useEffect(() => {
    setViewMode(getInitialViewMode());
    setSelectedOrderId(getInitialOrderId());
    setMyOrderIds(getMyOrderIds());

    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifSupported(true);
      setNotifPermission(window.Notification.permission);
    }

    const timer = window.setInterval(() => setNowTickMs(Date.now()), 3000);
    return () => window.clearInterval(timer);
  }, []);

  const setModeWithUrl = (nextMode: ViewMode) => {
    setViewMode(nextMode);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextMode === "loja") {
      url.searchParams.set("modo", "loja");
    } else {
      url.searchParams.delete("modo");
    }
    window.history.replaceState(window.history.state, "", url.toString());
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const requestNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setNotifPermission(perm);
    } catch {
      // ignore
    }
  };

  // Notifica o cliente em tempo real quando o dono da adega separa e libera o pedido
  useEffect(() => {
    for (const o of orders) {
      const prevStatus = prevOrdersStatusRef.current.get(o.id);
      if (prevStatus === "PENDENTE" && o.status === "PREPARANDO") {
        notify(`✅ Pedido ${o.codigo} foi separado e liberado pela Adega para o motoboy!`);
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          window.Notification.permission === "granted"
        ) {
          try {
            new window.Notification(`🍺 Pedido ${o.codigo} separado e liberado!`, {
              body: "A Adega já separou suas bebidas e liberou seu pedido para o motoboy sair.",
              icon: "/logo.png",
            });
          } catch {
            // ignore
          }
        }
      }
      prevOrdersStatusRef.current.set(o.id, o.status);
    }
  }, [orders]);

  const activeRouteOrders = useMemo(
    () =>
      sortOrdersNearestToFarthest(
        orders.filter((o) => o.status === "EM_ROTA" || o.status === "PROXIMO_500M"),
        ADEGA_ORIGIN,
      ),
    [orders],
  );

  // Pedidos do cliente (filtra pelos IDs salvos no aparelho ou pelo ?pedido= na URL)
  const customerOrders = useMemo(() => {
    const mine = orders.filter(
      (o) =>
        o.id === selectedOrderId ||
        myOrderIds.includes(o.id) ||
        myOrderIds.length === 0,
    );
    return mine.length > 0 ? mine : orders;
  }, [orders, myOrderIds, selectedOrderId]);

  const focusedOrder = useMemo(() => {
    if (selectedOrderId) {
      const found = customerOrders.find((o) => o.id === selectedOrderId);
      if (found) return found;
    }
    const active = customerOrders.find(
      (o) => o.status !== "ENTREGUE" && o.status !== "CANCELADO",
    );
    return active ?? customerOrders[0] ?? null;
  }, [customerOrders, selectedOrderId]);

  // Listas do painel de Separação da Adega (Loja)
  const { paraSeparar, liberadosMotoboy, historicoLoja } = useMemo(() => {
    const separar: Pedido[] = [];
    const liberados: Pedido[] = [];
    const hist: Pedido[] = [];

    for (const o of orders) {
      if (o.status === "PENDENTE") {
        if (isOrderReadyForStorePreparation(o)) {
          separar.push(o);
        }
      } else if (
        o.status === "PREPARANDO" ||
        o.status === "EM_ROTA" ||
        o.status === "PROXIMO_500M"
      ) {
        liberados.push(o);
      } else {
        hist.push(o);
      }
    }
    return {
      paraSeparar: separar,
      liberadosMotoboy: liberados,
      historicoLoja: hist,
    };
  }, [orders]);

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

  const getDriverLiveInfo = (order: Pedido) => {
    const isRoute = order.status === "EM_ROTA" || order.status === "PROXIMO_500M";
    const gpsAt = order.entregador?.gpsAtualizadoEm
      ? Date.parse(order.entregador.gpsAtualizadoEm)
      : NaN;
    const secsAgo = Number.isFinite(gpsAt)
      ? Math.max(0, Math.round((nowTickMs - gpsAt) / 1000))
      : 9999;
    const isLive =
      isRoute &&
      Number.isFinite(gpsAt) &&
      secsAgo <= 300 &&
      typeof order.entregador?.lat === "number" &&
      typeof order.entregador?.lng === "number";

    const driverLat = isLive ? order.entregador!.lat : ADEGA_ORIGIN.lat;
    const driverLng = isLive ? order.entregador!.lng : ADEGA_ORIGIN.lng;
    const distMeters = Math.round(
      haversineMeters(driverLat, driverLng, order.cliente.lat, order.cliente.lng),
    );
    const etaMin = Math.max(2, Math.round((distMeters / 1000) * 2.4) + 2);
    const arrivingClose =
      order.status === "PROXIMO_500M" && (isLive || distMeters <= 500);

    return {
      driverLat,
      driverLng,
      distMeters,
      etaMin,
      isLive,
      secsAgo,
      arrivingClose,
    };
  };

  return (
    <div className="min-h-screen bg-background pb-20 text-foreground">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2.5 px-4 py-3">
          <div className="flex items-center gap-3">
            <a href="/" className="shrink-0">
              <img
                src="/logo.png"
                alt="Adega da Vila"
                className="h-10 w-10 rounded-full border border-primary/40 object-cover"
              />
            </a>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight">
                  {viewMode === "cliente"
                    ? "Meus Pedidos • Adega da Vila"
                    : "Painel da Adega • Separação"}
                </h1>
                {viewMode === "loja" && paraSeparar.length > 0 && (
                  <span className="animate-pulse rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-black">
                    {paraSeparar.length} para separar
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {viewMode === "cliente"
                  ? "Acompanhe a separação na adega e a entrega do motoboy ao vivo"
                  : "Separe os itens do pedido e clique em Liberar para enviar ao motoboy"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Alternador Visão do Cliente vs Painel da Adega */}
            <div className="inline-flex rounded-xl border bg-card p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setModeWithUrl("cliente")}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  viewMode === "cliente"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Visão do Cliente
              </button>
              <button
                type="button"
                onClick={() => setModeWithUrl("loja")}
                className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${
                  viewMode === "loja"
                    ? "bg-amber-500 text-black font-black"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                <span>Separar (Adega)</span>
                {paraSeparar.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                      viewMode === "loja"
                        ? "bg-black/20 text-black"
                        : "bg-amber-500 text-black"
                    }`}
                  >
                    {paraSeparar.length}
                  </span>
                )}
              </button>
            </div>

            <a
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold transition hover:border-primary"
            >
              <Store className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Cardápio</span>
            </a>

            {viewMode === "loja" && (
              <a
                href="/motoboy"
                className="inline-flex items-center gap-1 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold transition hover:border-primary"
              >
                <Bike className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Motoboy</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div className="mx-auto mt-3 max-w-3xl px-4">
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300">
            {toast}
          </div>
        </div>
      )}

      {/* ==================== MODO 1: TELA DE PEDIDOS DO CLIENTE ==================== */}
      {viewMode === "cliente" && (
        <main className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
          {notifSupported && notifPermission !== "granted" && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-amber-200">
                {notifPermission === "denied"
                  ? "Notificações bloqueadas no navegador — libere no cadeado da URL para receber aviso quando a Adega liberar seu pedido."
                  : "Ative as notificações para receber aviso assim que a Adega separar seu pedido e quando o motoboy estiver chegando!"}
              </span>
              {notifPermission !== "denied" && (
                <button
                  type="button"
                  onClick={() => void requestNotifications()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-[11px] font-black text-black transition hover:brightness-110"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>Ativar avisos</span>
                </button>
              )}
            </div>
          )}

          {customerOrders.length === 0 ? (
            <div className="rounded-3xl border bg-card p-8 text-center">
              <Package className="mx-auto mb-2 h-9 w-9 text-muted-foreground/60" />
              <p className="text-sm font-bold text-foreground">
                Você ainda não tem pedidos ativos hoje.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Escolha suas bebidas geladas no cardápio e acompanhe a separação e entrega aqui em tempo real.
              </p>
              <a
                href="/"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-extrabold text-primary-foreground shadow transition hover:brightness-110"
              >
                <Store className="h-4 w-4" />
                <span>Ir para o Cardápio</span>
              </a>
            </div>
          ) : (
            <>
              {/* Seletor rápido caso o cliente tenha mais de 1 pedido */}
              {customerOrders.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {customerOrders.map((o) => {
                    const isSelected = focusedOrder?.id === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setSelectedOrderId(o.id)}
                        className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left text-xs font-bold transition ${
                          isSelected
                            ? "border-primary bg-primary/15 text-primary"
                            : "bg-card text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold">Pedido {o.codigo}</span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">
                            {o.status === "PENDENTE"
                              ? "Separando"
                              : o.status === "PREPARANDO"
                                ? "Liberado"
                                : o.status === "EM_ROTA" || o.status === "PROXIMO_500M"
                                  ? "Em rota"
                                  : o.status === "ENTREGUE"
                                    ? "Entregue"
                                    : "Cancelado"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Card Principal do Pedido em Destaque */}
              {focusedOrder && (() => {
                const live = getDriverLiveInfo(focusedOrder);
                const awaitingPayment = isAwaitingOnlinePayment(focusedOrder);
                const routeIdx = activeRouteOrders.findIndex((ro) => ro.id === focusedOrder.id);

                // 4 etapas claras do novo fluxo solicitado:
                // 1: Separando na Adega (PENDENTE)
                // 2: Pedido Separado & Liberado (PREPARANDO)
                // 3: Motoboy em Rota (EM_ROTA)
                // 4: Chegando / Entregue (PROXIMO_500M / ENTREGUE)
                const step =
                  focusedOrder.status === "ENTREGUE" || live.arrivingClose
                    ? 4
                    : focusedOrder.status === "EM_ROTA" || focusedOrder.status === "PROXIMO_500M"
                      ? 3
                      : focusedOrder.status === "PREPARANDO"
                        ? 2
                        : 1;

                const stepLabels = [
                  "1. Separando",
                  "2. Liberado",
                  "3. Em rota",
                  focusedOrder.status === "ENTREGUE" ? "4. Entregue" : "4. Chegando",
                ];

                return (
                  <section className="overflow-hidden rounded-3xl border border-primary/40 bg-card shadow-xl">
                    {/* Cabeçalho de Status do Pedido */}
                    <div className="border-b bg-gradient-to-r from-primary/15 via-card to-emerald-500/10 p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black ${
                              focusedOrder.status === "CANCELADO"
                                ? "bg-destructive/20 text-destructive"
                                : awaitingPayment
                                  ? "bg-amber-500/20 text-amber-300"
                                  : focusedOrder.status === "PENDENTE"
                                    ? "bg-amber-500/20 text-amber-300"
                                    : focusedOrder.status === "PREPARANDO"
                                      ? "bg-emerald-500/20 text-emerald-300"
                                      : "bg-sky-500/20 text-sky-300"
                            }`}
                          >
                            {focusedOrder.status === "CANCELADO" ? (
                              <>
                                <XCircle className="h-3.5 w-3.5" />
                                PEDIDO CANCELADO
                              </>
                            ) : awaitingPayment ? (
                              <>
                                <Clock className="h-3.5 w-3.5 animate-pulse" />
                                AGUARDANDO CONFIRMAÇÃO DO PAGAMENTO
                              </>
                            ) : focusedOrder.status === "PENDENTE" ? (
                              <>
                                <Package className="h-3.5 w-3.5 animate-bounce" />
                                ADEGA SEPARANDO SEU PEDIDO
                              </>
                            ) : focusedOrder.status === "PREPARANDO" ? (
                              <>
                                <PackageCheck className="h-3.5 w-3.5" />
                                PEDIDO SEPARADO E LIBERADO!
                              </>
                            ) : focusedOrder.status === "EM_ROTA" ||
                              focusedOrder.status === "PROXIMO_500M" ? (
                              <>
                                <Bike className="h-3.5 w-3.5" />
                                {live.arrivingClose
                                  ? "MOTOBOY CHEGANDO NA SUA PORTA!"
                                  : "MOTOBOY EM ROTA DE ENTREGA"}
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                PEDIDO ENTREGUE
                              </>
                            )}
                          </span>

                          <h2 className="mt-2 text-xl font-black text-foreground sm:text-2xl">
                            {focusedOrder.status === "CANCELADO"
                              ? "Este pedido foi cancelado"
                              : awaitingPayment
                                ? "Aguardando confirmação do banco"
                                : focusedOrder.status === "PENDENTE"
                                  ? "A Adega está separando suas bebidas geladas..."
                                  : focusedOrder.status === "PREPARANDO"
                                    ? "✅ Pedido separado e liberado para o motoboy!"
                                    : focusedOrder.status === "EM_ROTA" ||
                                        focusedOrder.status === "PROXIMO_500M"
                                      ? live.arrivingClose
                                        ? "🛵 Seu motoboy está a menos de 500m!"
                                        : "🛵 Seu pedido saiu para entrega!"
                                      : "🎉 Entrega concluída! Aproveite!"}
                          </h2>

                          <p className="mt-1 text-xs text-muted-foreground">
                            {focusedOrder.status === "PENDENTE" && !awaitingPayment
                              ? "Assim que o dono da adega terminar de conferir e separar seus itens, o pedido será liberado aqui na tela e enviado ao motoboy."
                              : focusedOrder.status === "PREPARANDO"
                                ? "Suas bebidas já foram separadas na loja! O motoboy já recebeu a liberação para iniciar sua rota."
                                : focusedOrder.status === "EM_ROTA" ||
                                    focusedOrder.status === "PROXIMO_500M"
                                  ? "Acompanhe o trajeto da moto em tempo real pelo mapa abaixo."
                                  : ""}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="rounded-xl bg-secondary px-3 py-1 font-mono text-sm font-black text-primary">
                            {focusedOrder.codigo}
                          </span>
                          <p className="mt-1 text-[11px] font-bold text-muted-foreground">
                            {formatPaymentBadgeLabel(focusedOrder)}
                          </p>
                        </div>
                      </div>

                      {/* Barra de Progresso em 4 etapas */}
                      {focusedOrder.status !== "CANCELADO" && (
                        <div className="mt-4 space-y-1.5">
                          <div className="grid grid-cols-4 gap-1.5">
                            {stepLabels.map((_, idx) => (
                              <div
                                key={idx}
                                className={`h-2 rounded-full transition-colors ${
                                  idx + 1 <= step ? "bg-emerald-400" : "bg-secondary"
                                }`}
                              />
                            ))}
                          </div>
                          <div className="grid grid-cols-4 text-center text-[10px] font-extrabold">
                            {stepLabels.map((label, idx) => (
                              <span
                                key={label}
                                className={
                                  idx + 1 <= step
                                    ? "text-emerald-300"
                                    : "text-muted-foreground/70"
                                }
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Corpo do Pedido: Banner de Separação OU Mapa ao Vivo do Motoboy */}
                    <div className="space-y-4 p-5">
                      {focusedOrder.status === "PENDENTE" && !awaitingPayment && (
                        <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 text-center">
                          <div className="grid h-14 w-14 place-items-center rounded-full bg-amber-500/20 text-amber-300">
                            <Package className="h-7 w-7 animate-pulse" />
                          </div>
                          <p className="text-sm font-black text-amber-200">
                            Etapa 1: Separação na Adega da Vila
                          </p>
                          <p className="max-w-md text-xs text-amber-100/80">
                            Seu pedido já está na tela da Adega. Assim que a equipe separar suas bebidas e clicar em <strong>Liberar Pedido</strong>, esta tela atualizará sozinha na mesma hora!
                          </p>
                        </div>
                      )}

                      {focusedOrder.status === "PREPARANDO" && (
                        <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center">
                          <div className="grid h-14 w-14 place-items-center rounded-full bg-emerald-500/20 text-emerald-300">
                            <PackageCheck className="h-7 w-7" />
                          </div>
                          <p className="text-sm font-black text-emerald-300">
                            Etapa 2: Pedido Separado e Liberado pela Adega!
                          </p>
                          <p className="max-w-md text-xs text-emerald-100/80">
                            Tudo pronto na loja! Seu pedido já foi liberado para o motoboy aceitar e sair para a entrega.
                          </p>
                        </div>
                      )}

                      {(focusedOrder.status === "EM_ROTA" ||
                        focusedOrder.status === "PROXIMO_500M") && (
                        <div className="space-y-3">
                          <Suspense
                            fallback={
                              <div className="flex h-[320px] items-center justify-center rounded-2xl border bg-background/70 text-xs text-muted-foreground">
                                Carregando mapa da entrega ao vivo...
                              </div>
                            }
                          >
                            <LiveDeliveryMap
                              driverLat={live.driverLat}
                              driverLng={live.driverLng}
                              destLat={focusedOrder.cliente.lat}
                              destLng={focusedOrder.cliente.lng}
                              driverName={focusedOrder.entregador?.nome || "Motoboy"}
                              destAddress={focusedOrder.cliente.endereco}
                              heightClassName="h-[320px]"
                            />
                          </Suspense>

                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs">
                            <div>
                              <p className="text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
                                Previsão de chegada
                              </p>
                              <p className="text-lg font-black text-foreground">
                                ~{live.etaMin} min (
                                {live.distMeters < 1000
                                  ? `${live.distMeters} m`
                                  : `${(live.distMeters / 1000).toFixed(1).replace(".", ",")} km`}
                                )
                              </p>
                            </div>
                            {routeIdx >= 0 && (
                              <div className="text-right">
                                <span className="inline-block rounded-xl bg-emerald-500 px-3 py-1 text-xs font-black text-black">
                                  Entrega {routeIdx + 1} de {activeRouteOrders.length}
                                </span>
                                <p className="mt-1 text-[11px] font-bold text-emerald-200">
                                  {routeIdx === 0
                                    ? "🚀 Você é o próximo destino da rota!"
                                    : `${routeIdx} ${routeIdx === 1 ? "entrega na sua frente" : "entregas na sua frente"}`}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Endereço de Entrega */}
                      <div className="rounded-2xl border bg-background/70 p-3.5 text-xs">
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <div>
                            <p className="font-bold text-foreground">
                              Entregar para {focusedOrder.cliente.nome}
                            </p>
                            <p className="text-muted-foreground">{focusedOrder.cliente.endereco}</p>
                          </div>
                        </div>
                      </div>

                      {/* Lista de Itens do Pedido */}
                      <div className="rounded-2xl border bg-background/70 p-3.5 text-xs">
                        <p className="mb-2 text-[10px] font-extrabold tracking-wider text-muted-foreground uppercase">
                          Itens do seu pedido
                        </p>
                        <div className="space-y-1.5">
                          {focusedOrder.itens.map((it, idx) => (
                            <div
                              key={`${focusedOrder.id}-${it.productId}-${idx}`}
                              className="flex justify-between gap-2"
                            >
                              <span className="font-semibold text-foreground">
                                {it.qty}x {it.name}
                              </span>
                              <span className="font-semibold text-muted-foreground">
                                {brl(it.price * it.qty)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-sm font-black">
                          <span>Total ({formatPaymentBadgeLabel(focusedOrder)})</span>
                          <span className="text-primary">{brl(focusedOrder.total)}</span>
                        </div>
                      </div>

                      {/* Ações do Cliente */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <a
                          href={`https://wa.me/5519995518980?text=${encodeURIComponent(
                            `Olá! Quero falar sobre o meu pedido ${focusedOrder.codigo} na Adega da Vila.`,
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-extrabold text-emerald-300 transition hover:bg-emerald-500/20"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>Falar com a Adega no WhatsApp</span>
                        </a>

                        {focusedOrder.status !== "ENTREGUE" &&
                          focusedOrder.status !== "CANCELADO" && (
                            <div>
                              {confirmCancelId === focusedOrder.id ? (
                                <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-1.5">
                                  <span className="text-[11px] font-bold text-destructive">
                                    Cancelar pedido?
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelId(null)}
                                    className="rounded-lg border bg-background px-2 py-1 text-[11px] font-bold"
                                  >
                                    Não
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      cancelOrderDelivery(focusedOrder.id, {
                                        reason: "Cancelado pelo cliente na tela de pedidos",
                                        cancelledBy: "CLIENTE",
                                      });
                                      setConfirmCancelId(null);
                                      notify(`Pedido ${focusedOrder.codigo} cancelado.`);
                                    }}
                                    className="rounded-lg bg-destructive px-2.5 py-1 text-[11px] font-extrabold text-destructive-foreground"
                                  >
                                    Sim, cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(focusedOrder.id)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs font-extrabold text-destructive transition hover:bg-destructive/20"
                                >
                                  <XCircle className="h-4 w-4" />
                                  <span>Cancelar pedido</span>
                                </button>
                              )}
                            </div>
                          )}

                        {(focusedOrder.status === "CANCELADO" ||
                          focusedOrder.status === "ENTREGUE") && (
                          <button
                            type="button"
                            onClick={() => {
                              deleteOrder(focusedOrder.id);
                              setMyOrderIds((prev) =>
                                prev.filter((id) => id !== focusedOrder.id),
                              );
                              notify(`Pedido ${focusedOrder.codigo} removido do histórico.`);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border bg-muted/40 px-3.5 py-2.5 text-xs font-bold text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Excluir do histórico</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </section>
                );
              })()}
            </>
          )}
        </main>
      )}

      {/* ==================== MODO 2: PAINEL DO DONO DA ADEGA (SEPARAR E LIBERAR) ==================== */}
      {viewMode === "loja" && (
        <main className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
          {/* Abas da Loja */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setStoreTab("separar")}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-extrabold transition ${
                storeTab === "separar"
                  ? "border-amber-500 bg-amber-500 text-black shadow"
                  : "bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <Package className="h-4 w-4" />
              <span>Para Separar</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                  storeTab === "separar"
                    ? "bg-black/20 text-black"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {paraSeparar.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStoreTab("liberados")}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-extrabold transition ${
                storeTab === "liberados"
                  ? "border-emerald-500 bg-emerald-500 text-black shadow"
                  : "bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <PackageCheck className="h-4 w-4" />
              <span>Liberados / Em Rota</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                  storeTab === "liberados"
                    ? "bg-black/20 text-black"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {liberadosMotoboy.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStoreTab("historico")}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-extrabold transition ${
                storeTab === "historico"
                  ? "border-primary bg-primary text-primary-foreground shadow"
                  : "bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Concluídos</span>
              <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-black">
                {historicoLoja.length}
              </span>
            </button>
          </div>

          {storeTab === "historico" &&
            historicoLoja.some((o) => o.status === "CANCELADO") && (
              <div className="flex items-center justify-between rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs">
                <span className="font-bold text-destructive">
                  Limpar pedidos cancelados do histórico
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearCancelledOrders();
                    notify("Pedidos cancelados removidos.");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-destructive px-3 py-1.5 text-[11px] font-extrabold text-destructive-foreground"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Limpar cancelados</span>
                </button>
              </div>
            )}

          {(() => {
            const list =
              storeTab === "separar"
                ? paraSeparar
                : storeTab === "liberados"
                  ? liberadosMotoboy
                  : historicoLoja;

            if (list.length === 0) {
              return (
                <div className="rounded-3xl border bg-card p-8 text-center">
                  <Package className="mx-auto mb-2 h-8 w-8 text-muted-foreground/60" />
                  <p className="text-sm font-bold text-foreground">
                    {storeTab === "separar"
                      ? "Nenhum pedido aguardando separação na Adega."
                      : storeTab === "liberados"
                        ? "Nenhum pedido liberado ou em rota no momento."
                        : "Nenhum pedido concluído ainda."}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {storeTab === "separar"
                      ? "Assim que o cliente pagar (ou confirmar Pagar na Entrega), o pedido aparece aqui para você separar e liberar ao motoboy."
                      : "Quando você libera um pedido, ele vai direto para o painel do Motoboy."}
                  </p>
                </div>
              );
            }

            return list.map((order) => {
              const checkedMap = checkedItemsByOrder[order.id] ?? {};
              const totalItemsCount = order.itens.length;
              const checkedCount = order.itens.filter((_, idx) => checkedMap[idx]).length;
              const phoneDigits = order.cliente.telefone.replace(/\D/g, "");

              return (
                <article
                  key={order.id}
                  className={`rounded-3xl border bg-card p-4 shadow-sm transition ${
                    order.status === "PENDENTE"
                      ? "border-amber-500/60 ring-1 ring-amber-500/20"
                      : order.status === "PREPARANDO"
                        ? "border-emerald-500/60 ring-1 ring-emerald-500/20"
                        : "border-border/60"
                  }`}
                >
                  {/* Cabeçalho do pedido na Loja */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-black text-primary">{order.codigo}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            order.status === "PENDENTE"
                              ? "bg-amber-500/20 text-amber-300"
                              : order.status === "PREPARANDO"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : order.status === "EM_ROTA" || order.status === "PROXIMO_500M"
                                  ? "bg-sky-500/20 text-sky-300"
                                  : order.status === "CANCELADO"
                                    ? "bg-destructive/15 text-destructive"
                                    : "bg-emerald-500/15 text-emerald-400"
                          }`}
                        >
                          {order.status === "PENDENTE"
                            ? "Separar na Adega"
                            : order.status === "PREPARANDO"
                              ? "Liberado p/ Motoboy"
                              : order.status === "EM_ROTA" || order.status === "PROXIMO_500M"
                                ? "Com o Motoboy (Em Rota)"
                                : order.status === "CANCELADO"
                                  ? "Cancelado"
                                  : "Entregue"}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                            order.pagamento?.status === "PAGO"
                              ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                              : "border-amber-500/35 bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {formatPaymentBadgeLabel(order)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-foreground">
                        Cliente: {order.cliente.nome}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="block text-base font-black text-foreground">
                        {brl(order.total)}
                      </span>
                      <span className="text-[10px] font-bold text-muted-foreground">
                        Frete {brl(order.frete)}
                      </span>
                    </div>
                  </div>

                  {/* Endereço */}
                  <div className="mt-3 rounded-2xl border bg-background/80 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <div>
                          <p className="font-bold text-foreground">{order.cliente.endereco}</p>
                        </div>
                      </div>
                      {phoneDigits && (
                        <a
                          href={`https://wa.me/${phoneDigits}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl border bg-card px-2.5 py-1 text-[11px] font-bold text-emerald-400 hover:border-emerald-400"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Checklist de Bebidas para Separar */}
                  <div className="mt-3 rounded-2xl border bg-background/60 p-3 text-xs">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[10px] font-extrabold tracking-wider text-muted-foreground uppercase">
                        {order.status === "PENDENTE"
                          ? "Toque nos itens conforme for separando na geladeira"
                          : "Itens do pedido"}
                      </p>
                      {order.status === "PENDENTE" && (
                        <span className="text-[11px] font-extrabold text-amber-300">
                          {checkedCount}/{totalItemsCount} separados
                        </span>
                      )}
                    </div>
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
                                className={`font-extrabold ${isChecked ? "line-through opacity-80" : ""}`}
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

                  {/* Botão Principal: LIBERAR PEDIDO NO SISTEMA */}
                  <div className="mt-3.5 space-y-2">
                    {order.status === "PENDENTE" && (
                      <button
                        type="button"
                        onClick={() => {
                          releaseOrderFromStore(order.id);
                          notify(
                            `✅ Pedido ${order.codigo} separado e liberado! O cliente já foi avisado e o pedido já apareceu para o Motoboy.`,
                          );
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-black text-black shadow-lg transition hover:brightness-110 active:scale-95"
                      >
                        <PackageCheck className="h-5 w-5" />
                        <span>Pedido Separado • Liberar no Sistema p/ Motoboy</span>
                      </button>
                    )}

                    {order.status === "PREPARANDO" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
                        <span className="font-extrabold text-emerald-300">
                          ✅ Já liberado no sistema! Aguardando o motoboy aceitar a corrida.
                        </span>
                        <a
                          href="/motoboy"
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-black transition hover:brightness-110"
                        >
                          <Bike className="h-3.5 w-3.5" />
                          <span>Abrir Tela do Motoboy</span>
                        </a>
                      </div>
                    )}

                    {(order.status === "PENDENTE" || order.status === "PREPARANDO") && (
                      <div className="pt-1">
                        {confirmCancelId === order.id ? (
                          <div className="flex items-center gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-2">
                            <span className="flex-1 text-[11px] font-bold text-destructive">
                              Confirmar cancelamento deste pedido?
                            </span>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="rounded-xl border bg-background px-3 py-1.5 text-[11px] font-bold"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                cancelOrderDelivery(order.id, {
                                  reason: "Cancelado pela Adega",
                                  cancelledBy: "LOJA",
                                });
                                setConfirmCancelId(null);
                                notify(`Pedido ${order.codigo} cancelado.`);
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
                            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-destructive/35 bg-destructive/10 py-2 text-xs font-extrabold text-destructive transition hover:bg-destructive/20"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancelar Pedido</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            });
          })()}
        </main>
      )}
    </div>
  );
}
