import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bell,
  Bike,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  MapPin,
  Clock,
  MessageCircle,
  Package,
  Send,
  Store,
  Trash2,
  WifiOff,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import StaffAuthGate, { fetchStaffSessionStatus } from "@/components/StaffAuthGate";
import { getInitialStaffSessionFn } from "@/lib/staffSession";
import { playOrderAlertSound, sendBrowserNotification } from "@/lib/notifications";
import {
  brl,
  cancelOrderDelivery,
  deleteOrder,
  ORDER_SYNC_ERROR_EVENT,
  releaseOrderFromStore,
  useStore,
  type Pedido,
} from "@/lib/store";
import { isOrderReadyForStorePreparation } from "@/lib/payments";

export const Route = createFileRoute("/pedidos")({
  loader: async () => {
    try {
      if (typeof window === "undefined") {
        return await getInitialStaffSessionFn({ data: "pedidos" });
      }
      return await fetchStaffSessionStatus("pedidos");
    } catch {
      return null;
    }
  },
  head: () => ({
    meta: [
      { title: "Separar Pedidos • Adega da Vila" },
      {
        name: "description",
        content:
          "Painel da Adega da Vila para separar os pedidos e enviar para o motoboy.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: SepararPedidosPage,
});

function subtractCurrency(a: number, b: number): number {
  return Math.max(0, Math.round((a - b) * 100) / 100);
}

function multiplyCurrency(price: number, qty: number): number {
  return Math.round(price * qty * 100) / 100;
}

function shouldRefundOnlineOrder(order: Pedido): boolean {
  return (
    order.metodoPgto !== "PAGAR_NA_ENTREGA" &&
    order.metodoPgto !== "WHATSAPP" &&
    order.pagamento?.gateway === "MERCADO_PAGO" &&
    (order.pagamento?.status === "PAGO" || Boolean(order.pagamento?.externalPaymentId))
  );
}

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
    const trocoPara = order.cliente?.trocoPara;
    if (typeof trocoPara === "number" && trocoPara > 0) {
      const troco = subtractCurrency(trocoPara, order.total);
      return `Dinheiro • Troco p/ ${brl(trocoPara)} (levar ${brl(troco)})`;
    }
    if (trocoPara === 0) {
      return "Cobrar na Entrega (Sem troco / Maquininha)";
    }
    return "Cobrar na Entrega (Maquininha / Dinheiro)";
  }
  if (order.metodoPgto === "WHATSAPP") {
    return "WhatsApp / Combinar";
  }
  if (order.metodoPgto === "PIX") {
    return order.pagamento?.gateway === "MANUAL" ? "Pix Direto (Conferir)" : "Pix";
  }
  return order.metodoPgto === "CARTAO_DEBITO"
    ? "Cartão de Débito (Maquininha)"
    : "Cartão de Crédito (Maquininha)";
}

function formatBrazilWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length >= 10 && digits.length <= 11) {
    return `55${digits}`;
  }
  return digits;
}

function formatElapsed(iso: string, now: number): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const min = Math.max(0, Math.floor((now - t) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  return `há ${h}h${String(min % 60).padStart(2, "0")}`;
}

function SepararPedidosContent() {
  const { orders, products } = useStore();
  const productById = useMemo(
    () => new Map((products ?? []).map((p) => [p.id, p])),
    [products],
  );
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);
  const [releasingIds, setReleasingIds] = useState<Record<string, boolean>>({});
  const [checkedItemsByOrder, setCheckedItemsByOrder] = useState<
    Record<string, Record<number, boolean>>
  >({});
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>("default");
  const [notifSupported, setNotifSupported] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const toastTimerRef = useRef<number | null>(null);
  const releasingIdsRef = useRef<Set<string>>(new Set());
  const cancellingIdsRef = useRef<Set<string>>(new Set());
  const knownPaidOrderIdsRef = useRef<Set<string>>(new Set());
  const mountedAtRef = useRef(Date.now());

  useEffect(() => {
    if (typeof window !== "undefined") {
      if ("Notification" in window) {
        setNotifSupported(true);
        setNotifPerm(window.Notification.permission);
      }
      if (typeof navigator !== "undefined") {
        setIsOnline(navigator.onLine);
      }
    }
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const tick = window.setInterval(() => setNow(Date.now()), 30000);
    const onOrderSyncError = (ev: Event) => {
      const detail = (ev as CustomEvent<{ orderId?: string; message?: string }>).detail;
      if (detail?.orderId) {
        releasingIdsRef.current.delete(detail.orderId);
        cancellingIdsRef.current.delete(detail.orderId);
        setReleasingIds((prev) => {
          if (!prev[detail.orderId!]) return prev;
          const next = { ...prev };
          delete next[detail.orderId!];
          return next;
        });
      }
      const msg = detail?.message?.trim()
        ? `Falha ao sincronizar pedido: ${detail.message.trim()}`
        : "Falha ao sincronizar pedido com o servidor. Verifique sua conexão.";
      setToast({ msg, tone: "error" });
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 5000);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(ORDER_SYNC_ERROR_EVENT, onOrderSyncError);

    return () => {
      window.clearInterval(tick);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(ORDER_SYNC_ERROR_EVENT, onOrderSyncError);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const requestNotifs = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const p = await window.Notification.requestPermission();
      setNotifPerm(p);
      if (p === "granted") {
        playOrderAlertSound();
        notify("Avisos sonoros e notificações ativados!");
      } else if (p === "denied") {
        notify("Notificações bloqueadas no navegador.", "error");
      }
    } catch {
      // ignore
    }
  };

  const notify = (msg: string, tone: "success" | "error" = "success") => {
    setToast({ msg, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  // Mostra apenas os pedidos prontos para a dona da adega separar (status === "PENDENTE" e pagos / pagar na entrega)
  const paraSeparar = useMemo(
    () =>
      (orders ?? [])
        .filter((o) => o.status === "PENDENTE" && isOrderReadyForStorePreparation(o))
        // mais antigo primeiro: quem pediu antes é atendido antes
        .sort((a, b) => (Date.parse(a.criadoEm) || 0) - (Date.parse(b.criadoEm) || 0)),
    [orders],
  );

  useEffect(() => {
    const activeIds = new Set(paraSeparar.map((o) => o.id));
    for (const id of releasingIdsRef.current) {
      if (!activeIds.has(id)) releasingIdsRef.current.delete(id);
    }
    for (const id of cancellingIdsRef.current) {
      if (!activeIds.has(id)) cancellingIdsRef.current.delete(id);
    }
    setReleasingIds((prev) => {
      const keys = Object.keys(prev);
      if (keys.every((id) => activeIds.has(id))) return prev;
      const next: Record<string, boolean> = {};
      for (const id of keys) {
        if (activeIds.has(id)) next[id] = prev[id]!;
      }
      return next;
    });
    setCheckedItemsByOrder((prev) => {
      const keys = Object.keys(prev);
      if (keys.every((id) => activeIds.has(id))) return prev;
      const next: Record<string, Record<number, boolean>> = {};
      for (const id of keys) {
        if (activeIds.has(id)) next[id] = prev[id]!;
      }
      return next;
    });
    setConfirmCancelId((prev) => (prev && !activeIds.has(prev) ? null : prev));
    setExpandedOrderId((prev) => (prev && !activeIds.has(prev) ? null : prev));
  }, [paraSeparar]);

  useEffect(() => {
    // Janela de aquecimento: a lista vai de vazia -> cache -> servidor ao abrir a página.
    // Registra sem alertar para não disparar notificação de pedido antigo/inexistente.
    if (Date.now() - mountedAtRef.current < 6000) {
      for (const o of paraSeparar) knownPaidOrderIdsRef.current.add(o.id);
      return;
    }
    const newlyArrived = paraSeparar.filter((o) => !knownPaidOrderIdsRef.current.has(o.id));
    for (const o of paraSeparar) knownPaidOrderIdsRef.current.add(o.id);
    if (newlyArrived.length === 0) return;

    const latest = newlyArrived[newlyArrived.length - 1]!;
    playOrderAlertSound();
    sendBrowserNotification(
      `🍺 Novo pedido para separar • ${latest.codigo}`,
      `${latest.cliente?.nome ?? "Cliente"} — ${brl(latest.total)} (${formatPaymentLabel(latest)})`,
      `adega-pedidos-${latest.id}`,
    );
    notify(
      newlyArrived.length === 1
        ? `Novo pedido pago chegou: ${latest.codigo} (${latest.cliente?.nome ?? "Cliente"})!`
        : `${newlyArrived.length} novos pedidos chegaram para separar!`,
    );
  }, [paraSeparar]);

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

  const handleRelease = (order: Pedido) => {
    if (releasingIdsRef.current.has(order.id) || releasingIds[order.id]) return;
    const itens = Array.isArray(order.itens) ? order.itens : [];
    const checkedMap = checkedItemsByOrder[order.id] ?? {};
    const allChecked =
      itens.length > 0 && itens.every((_, idx) => Boolean(checkedMap[idx]));
    if (!allChecked) {
      notify("Confira e marque todos os itens do pedido antes de enviar para o motoboy.", "error");
      return;
    }
    releasingIdsRef.current.add(order.id);
    setReleasingIds((prev) => ({ ...prev, [order.id]: true }));
    const released = releaseOrderFromStore(order.id);
    if (!released) {
      releasingIdsRef.current.delete(order.id);
      setReleasingIds((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      notify(
        `Pedido ${order.codigo} não pôde ser enviado (pagamento pendente ou já alterado).`,
        "error",
      );
      return;
    }
    setCheckedItemsByOrder((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    setExpandedOrderId((prev) => (prev === order.id ? null : prev));
    notify(`Pedido ${order.codigo} enviado para o Motoboy!`);
  };

  const handleCancelOrDelete = (order: Pedido) => {
    if (cancellingIdsRef.current.has(order.id)) return;
    cancellingIdsRef.current.add(order.id);
    const hasOnlinePayment = shouldRefundOnlineOrder(order);

    setConfirmCancelId(null);
    setExpandedOrderId((prev) => (prev === order.id ? null : prev));
    setCheckedItemsByOrder((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });

    if (hasOnlinePayment) {
      cancelOrderDelivery(order.id, {
        cancelledBy: "LOJA",
        reason: "Cancelado pela Adega a pedido do cliente",
      });
      notify(`Pedido ${order.codigo} cancelado e estorno automático solicitado!`);
    } else {
      deleteOrder(order.id);
      notify(`Pedido ${order.codigo} cancelado e excluído!`);
    }
  };

  return (
    <div className="min-h-screen pb-16 text-foreground">
      {/* Header premium em vidro fosco */}
      <header className="adega-glass-header sticky top-0 z-30">
        <div className="mx-auto flex max-w-2xl flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="flex min-w-0 items-center gap-3 sm:flex-1">
            <div className="relative h-10 w-10 shrink-0">
              <div className="absolute -inset-0.5 rounded-full bg-primary/35 blur-sm" />
              <img
                src="/logo.png"
                alt="Adega da Vila"
                className="relative h-10 w-10 shrink-0 rounded-full border border-primary/50 object-cover shadow-md"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h1 className="font-display text-base font-extrabold leading-tight tracking-tight whitespace-nowrap sm:text-lg">
                  Separar Pedidos
                </h1>
                <span className="tabular-price inline-flex shrink-0 items-center rounded-full bg-primary px-2 py-0.5 text-[11px] font-black text-primary-foreground shadow-sm">
                  {paraSeparar.length}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] leading-snug text-muted-foreground sm:whitespace-normal">
                Confira itens e endereço e libere direto para o motoboy
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0 sm:justify-end sm:gap-2">
            <Link
              to="/motoboy"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-extrabold text-emerald-300 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-500/20"
            >
              <Bike className="h-3.5 w-3.5 shrink-0" />
              <span>Motoboy</span>
            </Link>
            <Link
              to="/"
              aria-label="Voltar para a Loja"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-bold transition hover:border-primary/60 hover:bg-white/[0.08]"
            >
              <Store className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>Ver Loja</span>
            </Link>
          </div>
        </div>
      </header>

      {toast && (
        <div role="status" aria-live="polite" className="mx-auto mt-3.5 max-w-2xl px-4">
          <div
            className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg backdrop-blur-md ${
              toast.tone === "error"
                ? "border-destructive/45 bg-destructive/15 text-destructive"
                : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {toast.tone === "error" ? (
              <XCircle className="h-4 w-4 shrink-0 text-destructive" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-5">
        {!isOnline && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-2xl border border-destructive/45 bg-destructive/15 px-3.5 py-3 text-xs font-bold text-destructive"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              Sem conexão com a internet — novos pedidos e atualizações serão sincronizados quando o sinal voltar.
            </span>
          </div>
        )}
        {notifSupported && notifPerm === "default" && (
          <div className="flex flex-col items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <span className="font-semibold text-amber-200">
              Ative os avisos sonoros e notificações para saber na hora quando cair um pedido pago.
            </span>
            <button
              type="button"
              onClick={() => void requestNotifs()}
              className="adega-btn-primary inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-[11px] font-black"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Ligar avisos</span>
            </button>
          </div>
        )}
        {notifSupported && notifPerm === "denied" && (
          <div className="rounded-2xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-[11px] font-semibold text-destructive">
            Avisos bloqueados no navegador. Libere as notificações nas configurações do site (ícone de cadeado) para ser avisada de novos pedidos.
          </div>
        )}
        {paraSeparar.length === 0 ? (
          <div className="adega-card rounded-3xl p-10 text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
              <Package className="h-7 w-7" />
            </div>
            <p className="font-display text-base font-extrabold text-foreground">
              Nenhum pedido para separar no momento
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
              Assim que um cliente finalizar um pedido pago (ou Pagar na Entrega), ele aparece aqui em tempo real com os itens e o endereço para você separar e enviar ao motoboy.
            </p>
          </div>
        ) : (
          paraSeparar.map((order) => {
            const itens = Array.isArray(order.itens) ? order.itens : [];
            const checkedMap = checkedItemsByOrder[order.id] ?? {};
            const checkedCount = itens.filter((_, idx) => Boolean(checkedMap[idx])).length;
            const totalItems = itens.length;
            const progressPct = totalItems > 0 ? Math.round((checkedCount / totalItems) * 100) : 0;
            const isExpanded = expandedOrderId === order.id;
            const itemsPreview = itens
              .map((it) => `${it.qty}x ${it.name}`)
              .join(" • ");
            const totalUnits = itens.reduce((acc, it) => acc + it.qty, 0);
            const isRefundableOnline = shouldRefundOnlineOrder(order);
            const clientName = order.cliente?.nome ?? "Cliente";
            const clientAddress = order.cliente?.endereco ?? "Endereço não informado";
            const clientTrocoPara = order.cliente?.trocoPara;

            return (
              <article
                key={order.id}
                className={`rounded-2xl transition ${
                  isExpanded
                    ? "adega-card-premium rounded-3xl p-4 sm:p-5"
                    : "adega-card adega-card-hover overflow-hidden border border-primary/35 bg-card/95"
                }`}
              >
                {/* Card compacto estilo notificação (toque para abrir/fechar o pedido completo) */}
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => {
                    setConfirmCancelId(null);
                    setExpandedOrderId((prev) => (prev === order.id ? null : order.id));
                  }}
                  className={`flex w-full items-center justify-between gap-3 text-left transition ${
                    isExpanded
                      ? "border-b border-white/[0.08] pb-3.5"
                      : "px-3.5 py-3"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-primary/40 bg-primary/15 text-primary">
                      <Package className="h-4 w-4" />
                      {checkedCount < totalItems && (
                        <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-background" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-sm font-black tracking-tight text-primary sm:text-base">
                          {order.codigo}
                        </span>
                        <span className="truncate text-xs font-extrabold text-foreground sm:text-sm">
                          • {clientName}
                        </span>
                        {order.criadoEm && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-muted-foreground">
                            <Clock className="h-2.5 w-2.5" />
                            {formatElapsed(order.criadoEm, now)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-muted-foreground">
                        {isExpanded
                          ? formatPaymentLabel(order)
                          : `${totalUnits} ${totalUnits === 1 ? "un." : "uns."} (${itemsPreview})`}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <span className="tabular-price block font-display text-sm font-black text-primary sm:text-base">
                        {brl(order.total)}
                      </span>
                      <span
                        className={`tabular-price inline-block rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                          checkedCount === totalItems && totalItems > 0
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-primary/15 text-primary"
                        }`}
                      >
                        {checkedCount}/{totalItems} conf.
                      </span>
                    </div>
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-muted-foreground">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-primary" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                </button>

                {/* Tela completa do pedido (só aparece quando clicar na notificação) */}
                {isExpanded && (
                  <div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="rounded-full border border-primary/35 bg-primary/15 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">
                        {formatPaymentLabel(order)}
                      </span>
                      <div className="flex flex-wrap items-center gap-2.5 text-muted-foreground">
                        <span className="tabular-price text-[10px] font-bold">
                          Frete {brl(order.frete)}
                        </span>
                        {(() => {
                          const waDigits = formatBrazilWhatsAppDigits(
                            order.cliente?.telefone ?? "",
                          );
                          if (!waDigits) return null;
                          return (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-extrabold text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <MessageCircle className="h-3 w-3" />
                              <span>WhatsApp ({order.cliente?.telefone})</span>
                            </a>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Endereço do Cliente */}
                    {typeof clientTrocoPara === "number" && clientTrocoPara > 0 && (
                      <div className="mt-3 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2.5 text-xs font-extrabold text-amber-200">
                        💵 Cliente pediu troco para{" "}
                        <span className="tabular-price text-amber-300">
                          {brl(clientTrocoPara)}
                        </span>{" "}
                        → enviar{" "}
                        <span className="tabular-price underline">
                          {brl(subtractCurrency(clientTrocoPara, order.total))}
                        </span>{" "}
                        de troco com o motoboy
                      </div>
                    )}
                    <div className="adega-inset mt-3 rounded-2xl p-3.5 text-xs">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">
                          <MapPin className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-extrabold tracking-widest text-muted-foreground uppercase">
                            Endereço de Entrega
                          </p>
                          <p className="mt-0.5 break-words text-xs font-bold leading-snug text-foreground">
                            {clientAddress}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Itens do Pedido para Separar */}
                    <div className="adega-inset mt-3 rounded-2xl p-3.5 text-xs">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-[10px] font-extrabold tracking-widest text-muted-foreground uppercase">
                          Pedido para separar
                        </p>
                        <span
                          className={`tabular-price rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            checkedCount === totalItems && totalItems > 0
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-primary/15 text-primary"
                          }`}
                        >
                          {checkedCount}/{totalItems} conferidos
                        </span>
                      </div>
                      <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-400 transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="space-y-2">
                        {itens.map((it, idx) => {
                          const isChecked = Boolean(checkedMap[idx]);
                          const catalogItem = productById.get(it.productId);
                          const isComboOrder = it.name.includes("(") && it.name.includes(")");
                          return (
                            <button
                              key={`${order.id}-${it.productId}-${idx}`}
                              type="button"
                              role="checkbox"
                              aria-checked={isChecked}
                              onClick={() => toggleItemChecked(order.id, idx)}
                              className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                                isChecked
                                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-100"
                                  : "border-white/[0.1] bg-card/85 text-foreground hover:border-primary/50"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] font-black transition ${
                                    isChecked
                                      ? "border-emerald-400 bg-emerald-500 text-black"
                                      : "border-white/30 bg-background/80"
                                  }`}
                                >
                                  {isChecked ? "✓" : ""}
                                </span>

                                {catalogItem?.image ? (
                                  <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/15 bg-white p-0.5 shadow-sm">
                                    <img
                                      src={catalogItem.image}
                                      alt={it.name}
                                      className="h-full w-full object-contain"
                                    />
                                  </span>
                                ) : (
                                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-lg">
                                    {it.emoji || "🍺"}
                                  </span>
                                )}

                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="tabular-price inline-flex shrink-0 items-center rounded-md bg-primary px-1.5 py-0.5 text-xs font-black text-primary-foreground">
                                      {it.qty}x
                                    </span>
                                    <span
                                      className={`break-words text-xs font-extrabold leading-snug ${
                                        isChecked ? "line-through opacity-75" : "text-foreground"
                                      }`}
                                    >
                                      {it.name}
                                    </span>
                                  </div>

                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                                    {catalogItem?.desc && !isComboOrder && (
                                      <span>{catalogItem.desc}</span>
                                    )}
                                    {catalogItem?.cat && (
                                      <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-extrabold text-primary">
                                        {catalogItem.cat}
                                      </span>
                                    )}
                                    {catalogItem?.returnable && (
                                      <span className="rounded bg-emerald-600/25 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300">
                                        ♻️ Retornável
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <span className="tabular-price shrink-0 font-bold text-muted-foreground">
                                {brl(multiplyCurrency(it.price, it.qty))}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Botão direto: Enviar para o Motoboy (bloqueado até conferir 100% dos itens) */}
                    {(() => {
                      const allChecked = totalItems > 0 && checkedCount === totalItems;
                      const missingCount = Math.max(0, totalItems - checkedCount);
                      return (
                        <button
                          type="button"
                          disabled={!allChecked || Boolean(releasingIds[order.id])}
                          onClick={() => handleRelease(order)}
                          className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black transition ${
                            allChecked
                              ? "adega-btn-emerald"
                              : "cursor-not-allowed border border-white/10 bg-white/[0.05] text-muted-foreground opacity-70"
                          } disabled:opacity-70`}
                        >
                          <Send className="h-4 w-4" />
                          <span>
                            {allChecked
                              ? "Enviar para o Motoboy"
                              : totalItems === 0
                                ? "Pedido sem itens para conferir"
                                : `Confira ${missingCount === 1 ? "o item" : `os ${missingCount} itens`} acima para liberar`}
                          </span>
                        </button>
                      );
                    })()}

                    {/* Cancelar / Excluir Pedido */}
                    <div className="mt-2.5">
                      {confirmCancelId === order.id ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-2.5">
                          <span className="min-w-0 flex-1 text-[11px] font-bold text-destructive">
                            {isRefundableOnline
                              ? `Cancelar ${order.codigo} e estornar pagamento ao cliente?`
                              : `Cancelar e excluir o pedido ${order.codigo}?`}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-[40px] rounded-xl border bg-background px-3.5 py-2 text-[11px] font-bold text-foreground"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelOrDelete(order)}
                              className="min-h-[40px] rounded-xl bg-destructive px-3.5 py-2 text-[11px] font-extrabold text-destructive-foreground"
                            >
                              Sim, cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(order.id)}
                          className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-destructive/35 bg-destructive/10 py-2.5 text-xs font-extrabold text-destructive transition hover:bg-destructive/20"
                        >
                          {isRefundableOnline ? (
                            <>
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Cancelar Pedido (Estornar)</span>
                            </>
                          ) : (
                            <>
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Cancelar / Excluir Pedido</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}

function SepararPedidosPage() {
  const initialAuth = Route.useLoaderData();
  return (
    <StaffAuthGate
      role="pedidos"
      title="Painel da Adega • Separar Pedidos"
      subtitle="Acesso restrito à equipe da Adega da Vila."
      initialAuth={initialAuth}
    >
      <SepararPedidosContent />
    </StaffAuthGate>
  );
}
