import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRightLeft,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  Send,
  Sparkles,
  Store,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import StaffAuthGate from "@/components/StaffAuthGate";
import { geocodeAppAddress } from "@/lib/geocode";
import { playOrderAlertSound, sendBrowserNotification } from "@/lib/notifications";
import {
  countMotoboyLoad,
  formatMotoboyLabel,
  getActiveMotoboys,
  isMotoboyAppOpen,
  removeMotoboy,
  setMotoboyActive,
  upsertMotoboySlot,
  useMotoboys,
  type Motoboy,
} from "@/lib/drivers";
import { isAdegaFallbackCoords } from "@/lib/routeOrder";
import {
  assignOrderToMotoboy,
  autoAssignOrderToMotoboy,
  brl,
  previewAutoDispatchForOrder,
  releaseOrderFromStore,
  updateOrderClienteCoords,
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
          "Painel da Adega da Vila para separar os pedidos e dividir rotas automaticamente entre os motoboys.",
      },
      { name: "robots", content: "noindex, nofollow" },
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

const OPEN_DELIVERY_STATUSES = new Set(["PREPARANDO", "EM_ROTA", "PROXIMO_500M"]);

function MotoboysPanel({
  orders,
  onNotify,
}: {
  orders: Pedido[];
  onNotify: (m: string) => void;
}) {
  const motoboys = useMotoboys();
  const [draftNames, setDraftNames] = useState<Record<number, string>>({});
  const [extraSlots, setExtraSlots] = useState<number[]>([]);
  const [savingSlot, setSavingSlot] = useState<number | null>(null);

  const visibleSlots = useMemo(() => {
    const slots = new Set<number>([1, 2]);
    for (const m of motoboys) slots.add(m.slot);
    for (const s of extraSlots) slots.add(s);
    return [...slots].sort((a, b) => a - b);
  }, [motoboys, extraSlots]);

  const activeMotoboys = useMemo(() => getActiveMotoboys(motoboys), [motoboys]);

  const handleSaveSlot = async (slot: number, rawValue?: string) => {
    const existing = motoboys.find((m) => m.slot === slot);
    const text = (rawValue ?? draftNames[slot] ?? existing?.nome ?? "").trim();
    if (!text) {
      if (existing) {
        await removeMotoboy(existing.id);
        setDraftNames((prev) => {
          const next = { ...prev };
          delete next[slot];
          return next;
        });
        onNotify(`Motoboy ${slot} removido.`);
      }
      return;
    }
    if (existing && existing.nome === text) {
      setDraftNames((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
      return;
    }
    setSavingSlot(slot);
    const saved = await upsertMotoboySlot(slot, text);
    setSavingSlot(null);
    if (!saved) {
      onNotify("Já existe outro motoboy com esse mesmo nome.");
      return;
    }
    setDraftNames((prev) => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
    onNotify(`Motoboy ${slot} (${saved.nome}) salvo e pronto para receber rotas automáticas!`);
  };

  const addAnotherSlot = () => {
    const maxSlot = visibleSlots.length > 0 ? Math.max(...visibleSlots) : 2;
    const nextSlot = maxSlot + 1;
    setExtraSlots((prev) => (prev.includes(nextSlot) ? prev : [...prev, nextSlot]));
  };

  return (
    <section className="adega-card-premium rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-sm font-extrabold text-foreground sm:text-base">
              Equipe de Motoboys & Rotas Automáticas
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
              <Sparkles className="h-3 w-3" />
              {activeMotoboys.length === 0
                ? "Modo livre"
                : activeMotoboys.length === 1
                  ? "1 ativo no turno"
                  : `${activeMotoboys.length} ativos • Divisão Inteligente`}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Digite o nome do <strong>Motoboy 1</strong> e do <strong>Motoboy 2</strong>. Ao liberar
            um pedido abaixo, o app divide as rotas sozinho (agrupa entregas do mesmo bairro/direção,
            equilibra a quantidade e prioriza quem está na Adega).
          </p>
        </div>
      </div>

      <div className="mt-3.5 space-y-2.5">
        {visibleSlots.map((slot) => {
          const existing = motoboys.find((m) => m.slot === slot);
          const inputValue = draftNames[slot] ?? existing?.nome ?? "";
          const isDirty = (draftNames[slot] !== undefined) && inputValue.trim() !== (existing?.nome ?? "");
          const appOpen = existing ? isMotoboyAppOpen(existing) : false;
          const myActiveOrders = existing
            ? orders.filter(
                (o) => OPEN_DELIVERY_STATUSES.has(o.status) && o.entregador?.id === existing.id,
              )
            : [];
          const loadCount = existing ? countMotoboyLoad(orders, existing.id) : 0;
          const otherActiveMotoboys = activeMotoboys.filter((m) => m.id !== existing?.id);

          return (
            <div
              key={`slot-${slot}`}
              className={`rounded-2xl border p-3 transition ${
                existing?.ativo
                  ? "border-emerald-500/35 bg-emerald-500/[0.06]"
                  : "border-white/10 bg-white/[0.03]"
              }`}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex items-center justify-between gap-2 sm:w-40 sm:shrink-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black text-primary">
                    <Bike className="h-3.5 w-3.5 shrink-0" />
                    Motoboy {slot}
                  </span>
                  {existing && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        !existing.ativo
                          ? "bg-zinc-500/20 text-zinc-400"
                          : appOpen
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          !existing.ativo
                            ? "bg-zinc-400"
                            : appOpen
                              ? "animate-pulse bg-emerald-400"
                              : "bg-amber-400"
                        }`}
                      />
                      {!existing.ativo ? "Pausado" : appOpen ? "GPS / App aberto" : "Em turno"}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 items-center gap-2">
                  <input
                    type="text"
                    aria-label={`Nome do Motoboy ${slot}`}
                    value={inputValue}
                    onChange={(e) =>
                      setDraftNames((prev) => ({ ...prev, [slot]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleSaveSlot(slot);
                      }
                    }}
                    placeholder={
                      slot === 1
                        ? "Digite o nome do Motoboy 1 (ex.: João)"
                        : slot === 2
                          ? "Digite o nome do Motoboy 2 (ex.: Pedro)"
                          : `Digite o nome do Motoboy ${slot}`
                    }
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-background/90 px-3 py-2 text-xs font-bold text-foreground placeholder:font-normal placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />

                  {(isDirty || (!existing && inputValue.trim().length > 0)) && (
                    <button
                      type="button"
                      disabled={savingSlot === slot}
                      onClick={() => void handleSaveSlot(slot)}
                      className="adega-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-black"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Salvar</span>
                    </button>
                  )}

                  {existing && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const nextAtivo = !existing.ativo;
                          void setMotoboyActive(existing.id, nextAtivo);
                          onNotify(
                            nextAtivo
                              ? `${formatMotoboyLabel(existing)} ativado no turno!`
                              : `${formatMotoboyLabel(existing)} pausado (novas rotas irão para outro motoboy ativo).`,
                          );
                        }}
                        className={`shrink-0 rounded-xl border px-2.5 py-2 text-[11px] font-extrabold transition ${
                          existing.ativo
                            ? "border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                            : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                        }`}
                      >
                        {existing.ativo ? "Pausar" : "Ativar"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover ${existing.nome}`}
                        onClick={() => {
                          void removeMotoboy(existing.id);
                          setDraftNames((prev) => {
                            const next = { ...prev };
                            delete next[slot];
                            return next;
                          });
                          if (slot > 2) {
                            setExtraSlots((prev) => prev.filter((s) => s !== slot));
                          }
                          onNotify(`${formatMotoboyLabel(existing)} removido.`);
                        }}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-destructive/35 bg-destructive/10 text-destructive transition hover:bg-destructive/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {existing && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
                  <span className="font-bold text-muted-foreground">
                    Rotas ativas agora:{" "}
                    <strong className="text-foreground">
                      {loadCount} {loadCount === 1 ? "entrega" : "entregas"}
                    </strong>
                  </span>

                  {myActiveOrders.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {myActiveOrders.map((ord) => {
                        const nextPeer = otherActiveMotoboys[0];
                        return (
                          <span
                            key={ord.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-background/80 px-2 py-0.5 text-[10px] font-bold text-foreground"
                          >
                            <span className="font-mono text-primary">{ord.codigo}</span>
                            <span className="max-w-[110px] truncate text-muted-foreground">
                              {ord.cliente.nome}
                            </span>
                            <span
                              className={`rounded px-1 py-0.2 text-[9px] font-black ${
                                ord.status === "PREPARANDO"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-emerald-500/20 text-emerald-300"
                              }`}
                            >
                              {ord.status === "PREPARANDO" ? "Na loja" : "Em rota"}
                            </span>
                            {ord.status === "PREPARANDO" && nextPeer && (
                              <button
                                type="button"
                                title={`Passar pedido ${ord.codigo} para ${nextPeer.nome}`}
                                onClick={() => {
                                  assignOrderToMotoboy(ord.id, nextPeer);
                                  onNotify(
                                    `Pedido ${ord.codigo} transferido para ${formatMotoboyLabel(nextPeer)}!`,
                                  );
                                }}
                                className="inline-flex items-center gap-0.5 text-primary underline hover:brightness-110"
                              >
                                <ArrowRightLeft className="h-2.5 w-2.5" />
                                {nextPeer.nome}
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={addAnotherSlot}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-extrabold text-foreground transition hover:border-primary/50 hover:bg-white/[0.08]"
        >
          <Plus className="h-3.5 w-3.5 text-primary" />
          <span>Adicionar mais um motoboy</span>
        </button>

        <span className="text-[10px] text-muted-foreground">
          Cerca de 500m automática ativa no celular de cada motoboy
        </span>
      </div>
    </section>
  );
}

function SepararPedidosContent() {
  const { orders } = useStore();
  const motoboysRoster = useMotoboys();
  const activeMotoboys = useMemo(() => getActiveMotoboys(motoboysRoster), [motoboysRoster]);
  const [toast, setToast] = useState<string | null>(null);
  const [releasingIds, setReleasingIds] = useState<Record<string, boolean>>({});
  const [manualOverrideByOrder, setManualOverrideByOrder] = useState<Record<string, string>>({});
  const [checkedItemsByOrder, setCheckedItemsByOrder] = useState<
    Record<string, Record<number, boolean>>
  >({});
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>("default");
  const [notifSupported, setNotifSupported] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const knownPaidOrderIdsRef = useRef<Set<string>>(new Set());
  const didInitOrdersAlertRef = useRef(false);
  const geocodedStoreIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifSupported(true);
      setNotifPerm(window.Notification.permission);
    }
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const requestNotifs = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const p = await window.Notification.requestPermission();
      setNotifPerm(p);
    } catch {
      // ignore
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4500);
  };

  // Mostra apenas os pedidos prontos para separar (status === "PENDENTE" e pagos / pagar na entrega)
  const paraSeparar = useMemo(
    () =>
      orders.filter(
        (o) => o.status === "PENDENTE" && isOrderReadyForStorePreparation(o),
      ),
    [orders],
  );

  // Pré-geocodifica endereços que ainda estejam no fallback da loja para a divisão inteligente
  // já saber exatamente o bairro/direção de cada pedido antes de liberar ao motoboy
  useEffect(() => {
    const toResolve = paraSeparar.filter(
      (o) =>
        !geocodedStoreIdsRef.current.has(o.id) &&
        Boolean(o.cliente.endereco?.trim()) &&
        isAdegaFallbackCoords(o.cliente.lat, o.cliente.lng, o.cliente.endereco),
    );
    if (toResolve.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const ord of toResolve) {
        if (cancelled) break;
        geocodedStoreIdsRef.current.add(ord.id);
        const geo = await geocodeAppAddress(ord.cliente.endereco);
        if (!cancelled && geo) {
          updateOrderClienteCoords(ord.id, geo.lat, geo.lng, false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [paraSeparar]);

  useEffect(() => {
    if (!didInitOrdersAlertRef.current) {
      didInitOrdersAlertRef.current = true;
      for (const o of paraSeparar) knownPaidOrderIdsRef.current.add(o.id);
      return;
    }
    const newlyArrived = paraSeparar.filter((o) => !knownPaidOrderIdsRef.current.has(o.id));
    for (const o of paraSeparar) knownPaidOrderIdsRef.current.add(o.id);
    if (newlyArrived.length === 0) return;

    const latest = newlyArrived[0]!;
    playOrderAlertSound();
    sendBrowserNotification(
      `🍺 Novo pedido para separar • ${latest.codigo}`,
      `${latest.cliente.nome} — ${brl(latest.total)} (${formatPaymentLabel(latest)})`,
      `adega-pedidos-${latest.id}`,
    );
    notify(
      newlyArrived.length === 1
        ? `Novo pedido pago chegou: ${latest.codigo} (${latest.cliente.nome})!`
        : `${newlyArrived.length} novos pedidos chegaram para separar!`,
    );
  }, [paraSeparar]);

  // Se um pedido PREPARANDO ficou sem motoboy ou o motoboy dele foi pausado/removido, redistribui sozinho
  useEffect(() => {
    for (const o of orders) {
      if (o.status === "PREPARANDO") {
        autoAssignOrderToMotoboy(o.id, true);
      }
    }
  }, [orders, motoboysRoster]);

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

  const handleRelease = (order: Pedido, targetMotoboy?: Motoboy) => {
    if (releasingIds[order.id]) return;
    setReleasingIds((prev) => ({ ...prev, [order.id]: true }));
    const released = releaseOrderFromStore(order.id, {
      ...(targetMotoboy ? { preferredMotoboyId: targetMotoboy.id } : {}),
    });
    if (!released) {
      setReleasingIds((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      notify(`Pedido ${order.codigo} não pôde ser enviado (pagamento pendente ou já alterado).`);
      return;
    }
    setReleasingIds((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    setCheckedItemsByOrder((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    setManualOverrideByOrder((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    notify(
      targetMotoboy
        ? `Pedido ${order.codigo} enviado automaticamente para ${formatMotoboyLabel(targetMotoboy)}!`
        : `Pedido ${order.codigo} liberado para o Motoboy!`,
    );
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
                Confira os itens e libere — o app divide as rotas automaticamente
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0 sm:justify-end sm:gap-2">
            <Link
              to="/motoboy"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-300 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-500/20 sm:px-3.5"
            >
              <Bike className="h-3.5 w-3.5 shrink-0" />
              <span>Motoboy</span>
            </Link>
            <Link
              to="/"
              aria-label="Voltar para a Loja"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-bold transition hover:border-primary/60 hover:bg-white/[0.08] sm:px-3.5"
            >
              <Store className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>Ver Loja</span>
            </Link>
          </div>
        </div>
      </header>

      {toast && (
        <div role="status" className="mx-auto mt-3.5 max-w-2xl px-4">
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200 shadow-lg backdrop-blur-md">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-5">
        <MotoboysPanel orders={orders} onNotify={notify} />
        {notifSupported && notifPerm === "default" && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-amber-200">
              Ative os avisos sonoros e notificações para saber na hora quando cair um pedido pago.
            </span>
            <button
              type="button"
              onClick={() => void requestNotifs()}
              className="adega-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Ligar avisos</span>
            </button>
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
              Assim que um cliente finalizar um pedido pago (ou Pagar na Entrega), ele aparece aqui em tempo real com os itens e o endereço para você separar e enviar automaticamente ao motoboy ideal.
            </p>
          </div>
        ) : (
          paraSeparar.map((order) => {
            const checkedMap = checkedItemsByOrder[order.id] ?? {};
            const checkedCount = order.itens.filter((_, idx) => Boolean(checkedMap[idx])).length;
            const totalItems = order.itens.length;
            const progressPct = totalItems > 0 ? Math.round((checkedCount / totalItems) * 100) : 0;

            const autoDecision = previewAutoDispatchForOrder(order);
            const overrideId = manualOverrideByOrder[order.id];
            const overriddenMotoboy = overrideId
              ? activeMotoboys.find((m) => m.id === overrideId)
              : undefined;
            const chosenMotoboy = overriddenMotoboy ?? autoDecision?.motoboy;

            return (
              <article
                key={order.id}
                className="adega-card-premium rounded-3xl p-4 sm:p-5"
              >
                {/* Cabeçalho: Código, Cliente e Valor */}
                <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-lg font-black tracking-tight text-primary">
                        {order.codigo}
                      </span>
                      <span className="rounded-full border border-primary/35 bg-primary/15 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">
                        {formatPaymentLabel(order)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-extrabold text-foreground">
                      {order.cliente.nome}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="tabular-price block font-display text-lg font-black text-primary">
                      {brl(order.total)}
                    </span>
                    <span className="tabular-price text-[10px] font-bold text-muted-foreground">
                      Frete {brl(order.frete)}
                    </span>
                  </div>
                </div>

                {/* Endereço do Cliente */}
                <div className="adega-inset mt-3.5 rounded-2xl p-3.5 text-xs">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">
                      <MapPin className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-[10px] font-extrabold tracking-widest text-muted-foreground uppercase">
                        Endereço de Entrega
                      </p>
                      <p className="mt-0.5 text-xs font-bold leading-snug text-foreground">
                        {order.cliente.endereco}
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
                  <div className="space-y-1.5">
                    {order.itens.map((it, idx) => {
                      const isChecked = Boolean(checkedMap[idx]);
                      return (
                        <button
                          key={`${order.id}-${it.productId}-${idx}`}
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          onClick={() => toggleItemChecked(order.id, idx)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                            isChecked
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                              : "border-white/[0.08] bg-card/80 text-foreground hover:border-primary/45"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[11px] font-black transition ${
                                isChecked
                                  ? "border-emerald-400 bg-emerald-500 text-black"
                                  : "border-white/25 bg-background/80"
                              }`}
                            >
                              {isChecked ? "✓" : ""}
                            </span>
                            <span
                              className={`text-xs font-extrabold ${
                                isChecked ? "line-through opacity-75" : ""
                              }`}
                            >
                              {it.qty}x {it.name}
                            </span>
                          </div>
                          <span className="tabular-price shrink-0 font-bold text-muted-foreground">
                            {brl(it.price * it.qty)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Indicação Inteligente de Rota Automática */}
                {chosenMotoboy && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-200">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>
                        {overriddenMotoboy ? "Selecionado:" : "Rota Automática:"}{" "}
                        <strong className="text-white">
                          Motoboy {chosenMotoboy.slot} • {chosenMotoboy.nome}
                        </strong>
                        {!overriddenMotoboy && autoDecision?.reasonLabel && (
                          <span className="font-normal text-emerald-300/85">
                            {" "}
                            ({autoDecision.reasonLabel})
                          </span>
                        )}
                      </span>
                    </div>

                    {activeMotoboys.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {activeMotoboys.map((m) => {
                          const isSelected = chosenMotoboy.id === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setManualOverrideByOrder((prev) => {
                                  const next = { ...prev };
                                  if (autoDecision?.motoboy.id === m.id) {
                                    delete next[order.id];
                                  } else {
                                    next[order.id] = m.id;
                                  }
                                  return next;
                                })
                              }
                              className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold transition ${
                                isSelected
                                  ? "bg-emerald-400 text-black"
                                  : "border border-white/15 bg-background/70 text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {m.slot}. {m.nome}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Botão direto: Enviar para o Motoboy (1 clique = despacho automático) */}
                <button
                  type="button"
                  disabled={Boolean(releasingIds[order.id])}
                  onClick={() => handleRelease(order, chosenMotoboy)}
                  className="adega-btn-emerald mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {chosenMotoboy
                      ? `Enviar para Motoboy ${chosenMotoboy.slot} • ${chosenMotoboy.nome}`
                      : "Enviar para o Motoboy"}
                  </span>
                </button>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}

function SepararPedidosPage() {
  return (
    <StaffAuthGate
      role="pedidos"
      title="Painel da Adega • Separar Pedidos"
      subtitle="Acesso restrito à equipe da Adega da Vila."
    >
      <SepararPedidosContent />
    </StaffAuthGate>
  );
}
