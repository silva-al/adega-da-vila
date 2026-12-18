import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bell,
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
import { useEffect, useMemo, useRef, useState } from "react";
import StaffAuthGate from "@/components/StaffAuthGate";
import {
  countMotoboyLoad,
  formatMotoboyLabel,
  getSavedMotoboyId,
  heartbeatMotoboy,
  saveMotoboyId,
  useMotoboys,
  type Motoboy,
} from "@/lib/drivers";
import { playOrderAlertSound, sendBrowserNotification } from "@/lib/notifications";
import {
  acceptOrderForDelivery,
  brl,
  cancelOrderDelivery,
  clearCancelledOrders,
  clearDriverLiveSnapshot,
  deleteOrder,
  resetGeofenceCacheForOrder,
  retryOrderRefund,
  setCurrentMotoboy,
  isOrderUnassigned,
  setDriverLiveSnapshot,
  updateActiveDeliveriesDriverLocation,
  updateOrderClienteCoords,
  updateOrderDistance,
  useStore,
  type Pedido,
} from "@/lib/store";
import { geocodeAppAddress } from "@/lib/geocode";
import { isOrderReleasedForMotoboy } from "@/lib/payments";
import {
  ADEGA_ORIGIN,
  buildMapsDirectionsUrl,
  buildMapsTextDirectionsUrl,
  buildMultiStopMapsUrl,
  getMapsDestination,
  getOrderCoords,
  getOrderDistanceKm,
  getOrderGpsPinUrl,
  haversineMeters,
  isAdegaFallbackCoords,
  sortOrdersNearestToFarthest,
  type CoordsMap,
} from "@/lib/routeOrder";

export { buildMultiStopMapsUrl };

export const Route = createFileRoute("/motoboy")({
  head: () => ({
    meta: [
      { title: "App do Motoboy • Adega da Vila" },
      {
        name: "description",
        content: "Painel exclusivo de entregas com rota direta no Google Maps para motoboys.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: MotoboyPage,
});

export function formatBrazilWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length >= 10 && digits.length <= 11) {
    return `55${digits}`;
  }
  return digits;
}

function getRouteStopLabel(index: number): string {
  return index >= 0 && index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

type MotoboyTab = "novos" | "em_rota" | "entregues";

const MOTOBOY_TAB_STORAGE_KEY = "adega_motoboy_tab";
const ADEGA_PRESENCE_RADIUS_METERS = 120;
const MAX_DRIVER_GPS_ACCURACY_METERS = 250;

function isValidMotoboyTab(value: string | null): value is MotoboyTab {
  return value === "novos" || value === "em_rota" || value === "entregues";
}

function getInitialMotoboyTab(): MotoboyTab {
  if (typeof window === "undefined") return "novos";
  const fromQuery = new URLSearchParams(window.location.search).get("aba");
  if (isValidMotoboyTab(fromQuery)) return fromQuery;
  try {
    const fromStorage = window.localStorage.getItem(MOTOBOY_TAB_STORAGE_KEY);
    if (isValidMotoboyTab(fromStorage)) return fromStorage;
  } catch {
    // ignore storage errors
  }
  return "novos";
}

function MotoboyContent() {
  const { orders } = useStore();
  const motoboys = useMotoboys();
  const [meId, setMeId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setMeId(getSavedMotoboyId());
    setReady(true);
  }, []);
  if (!ready) return null;

  const namedMotoboys = motoboys.filter((m) => m.nome.trim().length > 0);
  // Mantém o motoboy logado mesmo se a loja pausar novas entradas para ele terminar entregas em rota
  const me = namedMotoboys.find((m) => m.id === meId) ?? null;
  const selectableMotoboys = namedMotoboys.filter(
    (m) => m.ativo || countMotoboyLoad(orders, m.id) > 0,
  );

  // Sem motoboys cadastrados: mantém modo único sem filtro (zero fricção)
  if (selectableMotoboys.length > 0 && !me) {
    return (
      <div className="mx-auto max-w-md px-4 pt-10">
        <div className="adega-card-premium space-y-4 rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/40">
              <Bike className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-foreground">
                Quem é você hoje?
              </h1>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Toque no seu nome. Você receberá automaticamente somente as suas rotas e entregas.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {selectableMotoboys.map((m) => {
              const load = countMotoboyLoad(orders, m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    saveMotoboyId(m.id);
                    setMeId(m.id);
                  }}
                  className="adega-btn-primary flex w-full items-center justify-between rounded-2xl px-4 py-4 text-sm font-black"
                >
                  <span>
                    Motoboy {m.slot} • {m.nome}
                  </span>
                  <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-extrabold">
                    {load === 0 ? "Livre" : `${load} ${load === 1 ? "entrega" : "entregas"}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
  return (
    <MotoboyPanel
      me={me}
      key={me?.id ?? "solo"}
      onSwitch={() => {
        saveMotoboyId(null);
        setMeId(null);
      }}
    />
  );
}

function MotoboyPanel({ me, onSwitch }: { me: Motoboy | null; onSwitch: () => void }) {
  const { orders, driver } = useStore();
  const meRef = useRef(me);
  meRef.current = me;
  useEffect(() => {
    setCurrentMotoboy(me ? { id: me.id, nome: me.nome } : null);
    return () => setCurrentMotoboy(null);
  }, [me]);
  const [tab, setTab] = useState<MotoboyTab>("novos");
  const [toast, setToast] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearCancelled, setConfirmClearCancelled] = useState(false);
  const [geocodedCoords, setGeocodedCoords] = useState<CoordsMap>({});
  const [driverGpsStatus, setDriverGpsStatus] = useState<
    "idle" | "active" | "low_accuracy" | "error"
  >("idle");
  const [driverGpsAccuracy, setDriverGpsAccuracy] = useState<number | null>(null);
  const [driverLiveCoords, setDriverLiveCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [gpsRetryCount, setGpsRetryCount] = useState(0);
  useEffect(() => {
    if (!me) return;
    const beat = () => void heartbeatMotoboy(me.id, driverLiveCoords?.lat, driverLiveCoords?.lng);
    beat();
    const t = window.setInterval(beat, 15_000);
    return () => window.clearInterval(t);
  }, [me, driverLiveCoords]);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>("default");
  const [notifSupported, setNotifSupported] = useState(false);
  const driverLiveCoordsRef = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);
  const completedGeocodeRef = useRef<Set<string>>(new Set());
  const inFlightGeocodeRef = useRef<Set<string>>(new Set());
  const unmountedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const autoNotifiedRef = useRef<Set<string>>(new Set());
  const knownNovosIdsRef = useRef<Set<string>>(new Set());
  const didInitNovosAlertRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    const initial = getInitialMotoboyTab();
    setTab(initial);
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifSupported(true);
      setNotifPerm(window.Notification.permission);
    }
    return () => {
      unmountedRef.current = true;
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

  const handleTabChange = (nextTab: MotoboyTab) => {
    setTab(nextTab);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(MOTOBOY_TAB_STORAGE_KEY, nextTab);
    } catch {
      // ignore
    }
    const url = new URL(window.location.href);
    if (url.searchParams.get("aba") !== nextTab) {
      url.searchParams.set("aba", nextTab);
      window.history.replaceState(window.history.state, "", url.toString());
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const pendingToGeocode = orders.filter(
      (o) =>
        o.status !== "ENTREGUE" &&
        o.status !== "CANCELADO" &&
        !completedGeocodeRef.current.has(o.id) &&
        !inFlightGeocodeRef.current.has(o.id) &&
        Boolean(o.cliente.endereco?.trim()),
    );
    if (pendingToGeocode.length === 0) return;

    (async () => {
      for (let idx = 0; idx < pendingToGeocode.length; idx++) {
        const order = pendingToGeocode[idx];
        if (unmountedRef.current || !order) break;
        if (completedGeocodeRef.current.has(order.id) || inFlightGeocodeRef.current.has(order.id)) {
          continue;
        }
        inFlightGeocodeRef.current.add(order.id);
        if (idx > 0) {
          await new Promise((r) => window.setTimeout(r, 200));
          if (unmountedRef.current) break;
        }
        const geo = await geocodeAppAddress(order.cliente.endereco);
        inFlightGeocodeRef.current.delete(order.id);
        if (unmountedRef.current) break;
        completedGeocodeRef.current.add(order.id);
        if (geo) {
          setGeocodedCoords((prev) => ({
            ...prev,
            [order.id]: {
              lat: geo.lat,
              lng: geo.lng,
              exact: geo.exact,
              ...(geo.streetSpanMeters !== undefined
                ? { streetSpanMeters: geo.streetSpanMeters }
                : {}),
            },
          }));
          // Se o pedido ainda estava salvo no banco com o fallback da Adega, corrige automaticamente
          if (
            isAdegaFallbackCoords(order.cliente.lat, order.cliente.lng, order.cliente.endereco)
          ) {
            updateOrderClienteCoords(order.id, geo.lat, geo.lng, false);
          }
        }
      }
    })();
  }, [orders]);

  const { novos, emRota, entregues } = useMemo(() => {
    const n: Pedido[] = [];
    const r: Pedido[] = [];
    const e: Pedido[] = [];
    for (const o of orders) {
      if (me && !isOrderUnassigned(o) && o.entregador?.id !== me.id) continue; // corrida de outro motoboy
      if (o.status === "PENDENTE" || o.status === "PREPARANDO") {
        if (isOrderReleasedForMotoboy(o)) n.push(o);
      } else if (o.status === "EM_ROTA" || o.status === "PROXIMO_500M") r.push(o);
      else e.push(o);
    }
    const originForSort =
      driverGpsStatus === "active" && driverLiveCoords ? driverLiveCoords : ADEGA_ORIGIN;
    return {
      novos: n,
      emRota: sortOrdersNearestToFarthest(r, originForSort, geocodedCoords),
      entregues: e,
    };
  }, [orders, geocodedCoords, driverLiveCoords, driverGpsStatus, me]);

  const activeList = tab === "novos" ? novos : tab === "em_rota" ? emRota : entregues;

  useEffect(() => {
    if (!didInitNovosAlertRef.current) {
      didInitNovosAlertRef.current = true;
      for (const o of novos) knownNovosIdsRef.current.add(o.id);
      return;
    }
    const newlyReleased = novos.filter((o) => !knownNovosIdsRef.current.has(o.id));
    for (const o of novos) knownNovosIdsRef.current.add(o.id);
    if (newlyReleased.length === 0) return;

    const latest = newlyReleased[0]!;
    playOrderAlertSound();
    sendBrowserNotification(
      `🛵 Entrega liberada • ${latest.codigo}`,
      `${latest.cliente.nome} • ${latest.cliente.endereco}`,
      `adega-motoboy-${latest.id}`,
    );
    notify(
      newlyReleased.length === 1
        ? `Nova entrega liberada: ${latest.codigo} (${latest.cliente.nome})!`
        : `${newlyReleased.length} novas entregas liberadas para você!`,
    );
  }, [novos]);
  const cancelledCount = entregues.filter((o) => o.status === "CANCELADO").length;
  const driverOriginParam = useMemo(
    () =>
      driverGpsStatus === "active" && driverLiveCoords
        ? `${driverLiveCoords.lat.toFixed(6)},${driverLiveCoords.lng.toFixed(6)}`
        : undefined,
    [driverGpsStatus, driverLiveCoords],
  );
  const isAtAdegaNow = useMemo(
    () =>
      driverGpsStatus === "active" && driverLiveCoords
        ? haversineMeters(
            driverLiveCoords.lat,
            driverLiveCoords.lng,
            ADEGA_ORIGIN.lat,
            ADEGA_ORIGIN.lng,
          ) <= ADEGA_PRESENCE_RADIUS_METERS
        : false,
    [driverGpsStatus, driverLiveCoords],
  );
  const fullRouteMapsUrl = useMemo(
    () => buildMultiStopMapsUrl(emRota, geocodedCoords, driverOriginParam),
    [emRota, geocodedCoords, driverOriginParam],
  );
  const hasActiveRoute = emRota.length > 0;

  // Refs evitam destruir e recriar watchPosition a cada 5s quando `orders` atualiza
  const emRotaRef = useRef(emRota);
  emRotaRef.current = emRota;
  const geocodedCoordsRef = useRef(geocodedCoords);
  geocodedCoordsRef.current = geocodedCoords;

  // Assim que uma corrida entra em rota e já temos GPS ao vivo do motoboy, envia a posição dele
  // imediatamente para o cliente (esteja ele na Adega ou em deslocamento).
  const activeOrdersWithoutGpsCount = emRota.filter(
    (o) => !o.entregador?.gpsAtualizadoEm,
  ).length;
  useEffect(() => {
    if (activeOrdersWithoutGpsCount === 0) return;
    const live = driverLiveCoordsRef.current;
    if (!live) return;
    updateActiveDeliveriesDriverLocation(live.lat, live.lng, live.accuracy);
  }, [activeOrdersWithoutGpsCount]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setDriverGpsStatus("error");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const driverLat = pos.coords.latitude;
        const driverLng = pos.coords.longitude;
        const accuracy = Math.round(pos.coords.accuracy);
        setDriverGpsAccuracy(accuracy);

        if (accuracy > MAX_DRIVER_GPS_ACCURACY_METERS) {
          setDriverGpsStatus("low_accuracy");
          return;
        }

        const nextCoords = { lat: driverLat, lng: driverLng };
        driverLiveCoordsRef.current = { ...nextCoords, accuracy };
        setDriverLiveSnapshot(driverLat, driverLng, accuracy);
        setDriverLiveCoords(nextCoords);
        setDriverGpsStatus("active");

        const currentRoute = emRotaRef.current;
        if (currentRoute.length === 0) return;

        updateActiveDeliveriesDriverLocation(driverLat, driverLng, accuracy);

        const currentGeo = geocodedCoordsRef.current;
        for (const order of currentRoute) {
          if (
            order.status !== "EM_ROTA" ||
            order.notificadoGeofence ||
            autoNotifiedRef.current.has(order.id)
          ) {
            continue;
          }

          const hasExactOrGeocoded = Boolean(
            order.cliente.localizacaoPrecisa || currentGeo[order.id],
          );
          const coords = getOrderCoords(order, currentGeo);
          const sameAsAdega =
            Math.abs(coords.lat - ADEGA_ORIGIN.lat) < 0.0001 &&
            Math.abs(coords.lng - ADEGA_ORIGIN.lng) < 0.0001;
          if (!hasExactOrGeocoded && sameAsAdega) continue;

          const distMeters = Math.round(
            haversineMeters(driverLat, driverLng, coords.lat, coords.lng),
          );
          if (distMeters <= 500) {
            autoNotifiedRef.current.add(order.id);
            updateOrderDistance(order.id, Math.max(1, distMeters));
            notify(
              `📍 GPS: a ${distMeters}m do pedido ${order.codigo}. Cliente avisado automaticamente!`,
            );
          }
        }
      },
      () => {
        driverLiveCoordsRef.current = null;
        setDriverLiveCoords(null);
        clearDriverLiveSnapshot();
        setDriverGpsStatus("error");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsRetryCount]);

  return (
    <div className="min-h-screen pb-16 text-foreground">
      {/* Header premium do Motoboy em vidro líquido */}
      <header className="adega-glass-header sticky top-0 z-30">
        <div className="mx-auto flex max-w-2xl flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="flex min-w-0 items-center gap-3 sm:flex-1">
            <div className="relative h-10 w-10 shrink-0">
              <div className="absolute -inset-0.5 rounded-2xl bg-primary/35 blur-sm" />
              <div className="relative grid h-10 w-10 place-items-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/45 shadow-md">
                <Bike className="h-5 w-5" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-base font-extrabold tracking-tight whitespace-nowrap sm:text-lg">
                  App do Motoboy
                </h1>
                {me && !me.ativo ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                    Turno pausado
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Online
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-muted-foreground sm:whitespace-normal">
                {me ? formatMotoboyLabel(me) : `${driver.nome} • ${driver.veiculo}`}
                {me && (
                  <button
                    type="button"
                    onClick={onSwitch}
                    className="ml-2 font-bold text-primary underline hover:brightness-110"
                  >
                    trocar motoboy
                  </button>
                )}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0 sm:justify-end">
            <Link
              to="/pedidos"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-1.5 text-xs font-extrabold text-primary transition hover:bg-primary/25"
            >
              <span>Separar Pedidos</span>
            </Link>
            <Link
              to="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-bold text-foreground transition hover:border-primary/60 hover:bg-white/[0.08]"
            >
              <Store className="h-3.5 w-3.5 text-primary" />
              <span>Ver Loja</span>
            </Link>
          </div>
        </div>

        {/* Abas de status */}
        <div role="tablist" aria-label="Status das entregas" className="mx-auto grid max-w-2xl grid-cols-3 gap-2 px-4 pb-3.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "novos"}
            onClick={() => handleTabChange("novos")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition ${tab === "novos"
              ? "adega-btn-primary border-transparent"
              : "border-white/10 bg-white/[0.04] text-muted-foreground hover:border-white/20 hover:text-foreground"
              }`}
          >
            <span>Novos</span>
            <span
              className={`tabular-price rounded-full px-1.5 py-0.5 text-[10px] font-black ${tab === "novos" ? "bg-black/20" : "bg-primary/15 text-primary"
                }`}
            >
              {novos.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "em_rota"}
            onClick={() => handleTabChange("em_rota")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition ${tab === "em_rota"
              ? "adega-btn-primary border-transparent"
              : "border-white/10 bg-white/[0.04] text-muted-foreground hover:border-white/20 hover:text-foreground"
              }`}
          >
            <span>Em Rota</span>
            <span
              className={`tabular-price rounded-full px-1.5 py-0.5 text-[10px] font-black ${tab === "em_rota" ? "bg-black/20" : "bg-amber-500/15 text-amber-400"
                }`}
            >
              {emRota.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "entregues"}
            onClick={() => handleTabChange("entregues")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition ${tab === "entregues"
              ? "adega-btn-primary border-transparent"
              : "border-white/10 bg-white/[0.04] text-muted-foreground hover:border-white/20 hover:text-foreground"
              }`}
          >
            <span>Entregues</span>
            <span
              className={`tabular-price rounded-full px-1.5 py-0.5 text-[10px] font-black ${tab === "entregues" ? "bg-black/20" : "bg-emerald-500/15 text-emerald-400"
                }`}
            >
              {entregues.length}
            </span>
          </button>
        </div>
      </header>

      {toast && (
        <div role="status" className="mx-auto mt-3.5 max-w-2xl px-4">
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200 shadow-lg backdrop-blur-md">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-5">
        {notifSupported && notifPerm === "default" && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-amber-200">
              Ative os avisos para receber alerta quando a Adega liberar uma nova entrega.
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
        {(hasActiveRoute || driverGpsStatus !== "idle") && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-[11px] font-bold shadow-sm backdrop-blur-md ${driverGpsStatus === "active"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
              : driverGpsStatus === "error"
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : driverGpsStatus === "low_accuracy"
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
                  : "border-sky-500/35 bg-sky-500/10 text-sky-300"
              }`}
          >
            <span className="min-w-0 flex-1">
              {driverGpsStatus === "active"
                ? isAtAdegaNow
                  ? `📍 Na Adega da Vila • GPS ao vivo ativo${driverGpsAccuracy ? ` (±${driverGpsAccuracy}m)` : ""}${hasActiveRoute ? " (cliente vendo sua posição)" : ""}`
                  : `🛵 GPS ao vivo ativo${driverGpsAccuracy ? ` (±${driverGpsAccuracy}m)` : ""}${hasActiveRoute ? " • cliente vendo onde você está" : ""}`
                : driverGpsStatus === "error"
                  ? "⚠️ Ative a localização (GPS) do celular para o cliente saber onde você está no mapa"
                  : driverGpsStatus === "low_accuracy"
                    ? `📡 Sinal GPS fraco${driverGpsAccuracy ? ` (±${driverGpsAccuracy}m)` : ""} — ative a precisão alta do celular; rotas no Maps usam sua posição atual.`
                    : "📡 Conectando GPS do motoboy..."}
            </span>
            {(driverGpsStatus === "error" || driverGpsStatus === "low_accuracy") && (
              <button
                type="button"
                onClick={() => setGpsRetryCount((c) => c + 1)}
                className="shrink-0 rounded-lg bg-destructive px-2.5 py-1 text-[10px] font-black text-destructive-foreground shadow-sm"
              >
                Atualizar GPS
              </button>
            )}
          </div>
        )}

        {tab === "novos" && novos.length >= 2 && (
          <div className="adega-card-premium flex flex-col gap-3 rounded-3xl border-emerald-500/45 p-4 text-xs">
            <div>
              <p className="font-display text-sm font-extrabold text-emerald-300">
                Lote pronto: {novos.length} entregas separadas para sua rota
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Aceite todas de uma vez — o app ordena automaticamente da entrega mais próxima até a
                mais longe no Google Maps.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  for (const o of novos) {
                    acceptOrderForDelivery(o.id);
                  }
                  handleTabChange("em_rota");
                  notify(
                    `${novos.length} entregas aceitas e organizadas na sua rota (mais perto → mais longe)!`,
                  );
                }}
                className="adega-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-black"
              >
                <PackageCheck className="h-4 w-4" />
                <span>Aceitar Todas ({novos.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const combined = [...emRota, ...novos];
                  const originForSort =
                    driverGpsStatus === "active" && driverLiveCoords
                      ? driverLiveCoords
                      : ADEGA_ORIGIN;
                  const sortedBatch = sortOrdersNearestToFarthest(
                    combined,
                    originForSort,
                    geocodedCoords,
                  );
                  const batchUrl = buildMultiStopMapsUrl(
                    sortedBatch,
                    geocodedCoords,
                    driverOriginParam,
                  );
                  for (const o of novos) {
                    acceptOrderForDelivery(o.id);
                  }
                  handleTabChange("em_rota");
                  if (batchUrl) {
                    window.open(batchUrl, "_blank", "noopener,noreferrer");
                  }
                }}
                className="adega-btn-emerald flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-black"
              >
                <Navigation className="h-4 w-4" />
                <span>Aceitar Todas e Abrir Maps</span>
              </button>
            </div>
          </div>
        )}

        {tab === "novos" && emRota.length > 0 && (
          <div className="adega-card flex flex-col gap-2.5 rounded-2xl border-amber-500/40 bg-amber-500/10 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display font-extrabold text-amber-300">
                {emRota.length}{" "}
                {emRota.length === 1 ? "corrida aceita na rota" : "corridas aceitas na rota"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Você pode aceitar mais pedidos abaixo ou iniciar sua rota ordenada por GPS.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => handleTabChange("em_rota")}
                className="rounded-xl border border-amber-500/40 bg-background/80 px-3 py-1.5 text-[11px] font-extrabold text-foreground transition hover:border-primary"
              >
                Ver Rota ({emRota.length})
              </button>
              <a
                href={fullRouteMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="adega-btn-emerald inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Abrir Maps</span>
              </a>
            </div>
          </div>
        )}

        {tab === "em_rota" && emRota.length > 0 && (
          <div className="adega-card-premium rounded-3xl border-emerald-500/40 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-display text-sm font-extrabold text-emerald-300">
                  Rotas da Entrega ({emRota.length}{" "}
                  {emRota.length === 1 ? "entrega" : "entregas"} • mais perto → mais longe)
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Ordenado da entrega mais próxima de onde você está até a mais longe. Ao concluir uma, a próxima rota já abre.
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                {driverGpsStatus === "active" && driverLiveCoords
                  ? isAtAdegaNow
                    ? "Saída: Na Adega da Vila"
                    : "Saída: Onde você está"
                  : "Saída: GPS do aparelho"}
              </span>
            </div>
            {/* Visão geral numerada de todas as entregas da rota */}
            <div className="adega-inset mt-3 space-y-1.5 rounded-2xl p-3">
              <p className="text-[10px] font-extrabold tracking-widest text-muted-foreground uppercase">
                Ordem das entregas (
                {driverGpsStatus === "active" && driverLiveCoords
                  ? isAtAdegaNow
                    ? "saída da Adega"
                    : "da sua posição atual"
                  : "GPS do aparelho"}
                )
              </p>
              {emRota.map((stop, stopIdx) => {
                const km = getOrderDistanceKm(stop, geocodedCoords);
                return (
                  <div
                    key={`overview-${stop.id}`}
                    className={`flex items-start justify-between gap-2 rounded-xl border px-2.5 py-2 ${stopIdx === 0
                      ? "border-emerald-500/40 bg-emerald-500/15"
                      : "border-red-500/40 bg-red-500/15"
                      }`}
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <span
                        className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black ${stopIdx === 0
                          ? "bg-emerald-500 text-black"
                          : "bg-red-500 text-white"
                          }`}
                      >
                        Entrega {getRouteStopLabel(stopIdx)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-bold text-foreground">
                          <span className="font-mono text-primary">{stop.codigo}</span> • {stop.cliente.nome}
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {stop.cliente.endereco}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-price shrink-0 rounded-md border border-white/10 bg-background/80 px-1.5 py-0.5 text-[10px] font-extrabold text-foreground">
                      {km.toFixed(1)} km
                    </span>
                  </div>
                );
              })}
            </div>

            {emRota.length > 10 && (
              <p className="mt-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200">
                Aviso: o Google Maps aceita no máximo 10 paradas por link. O botão abaixo abre as 10 primeiras entregas.
              </p>
            )}

            <a
              href={fullRouteMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="adega-btn-emerald mt-3 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black"
            >
              <Navigation className="h-4 w-4" />
              <span>Entregar todas as rotas</span>
            </a>
          </div>
        )}

        {tab === "entregues" && cancelledCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs">
            <span className="font-bold text-destructive">
              {cancelledCount} {cancelledCount === 1 ? "pedido cancelado" : "pedidos cancelados"}
            </span>
            {confirmClearCancelled ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearCancelled(false)}
                  className="rounded-xl border bg-background px-3 py-1.5 text-[11px] font-bold text-foreground"
                >
                  Não
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearCancelledOrders();
                    setConfirmClearCancelled(false);
                    notify("Pedidos cancelados excluídos da tela.");
                  }}
                  className="rounded-xl bg-destructive px-3 py-1.5 text-[11px] font-extrabold text-destructive-foreground"
                >
                  Sim, limpar todos
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearCancelled(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-destructive px-3 py-1.5 text-[11px] font-extrabold text-destructive-foreground transition hover:brightness-110"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpar cancelados</span>
              </button>
            )}
          </div>
        )}

        {activeList.length === 0 ? (
          <div className="adega-card rounded-3xl p-10 text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
              <Bike className="h-7 w-7" />
            </div>
            <p className="font-display text-base font-extrabold text-foreground">
              {tab === "novos"
                ? "Nenhum pedido novo aguardando aceite."
                : tab === "em_rota"
                  ? "Nenhuma entrega em rota no momento."
                  : "Nenhuma entrega concluída ainda."}
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
              {tab === "novos"
                ? "Assim que a Adega separar um pedido em /pedidos e liberar para entrega, ele aparece aqui automaticamente."
                : "Os pedidos atualizam aqui em tempo real."}
            </p>
          </div>
        ) : (
          activeList.map((order, index) => {
            const mapsUrl = buildMapsDirectionsUrl(order, driverOriginParam, geocodedCoords);
            const mapsTextUrl = buildMapsTextDirectionsUrl(order, driverOriginParam);
            const mapsUsesCoords = mapsUrl !== mapsTextUrl;
            const isNew = order.status === "PREPARANDO";
            const isActive = order.status === "EM_ROTA" || order.status === "PROXIMO_500M";
            const isDelivered = order.status === "ENTREGUE";
            const isCancelled = order.status === "CANCELADO";
            const waPhone = formatBrazilWhatsAppDigits(order.cliente.telefone);
            const adegaKm = getOrderDistanceKm(order, geocodedCoords);

            return (
              <article
                key={order.id}
                className={`rounded-3xl p-4 transition sm:p-5 ${isNew
                  ? "adega-card-premium border-primary/55 ring-1 ring-primary/20"
                  : isActive && index === 0
                    ? "adega-card-premium border-emerald-500/60 ring-1 ring-emerald-500/20"
                    : isActive
                      ? "adega-card-premium border-red-500/50 ring-1 ring-red-500/15"
                      : "adega-card opacity-90"
                  }`}
              >
                {/* Cabeçalho do pedido */}
                <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-lg font-black tracking-tight text-primary">
                        {order.codigo}
                      </span>
                      {tab === "em_rota" && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${index === 0
                            ? "bg-emerald-500 text-black"
                            : "bg-red-500 text-white"
                            }`}
                        >
                          {index === 0
                            ? `Entrega ${getRouteStopLabel(index)} • Próxima`
                            : `Entrega ${getRouteStopLabel(index)}`}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${isNew
                          ? "bg-emerald-500/20 text-emerald-300"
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
                          ? "Separado • Pronto p/ Entrega"
                          : order.status === "PROXIMO_500M"
                            ? "Chegando (<500m)"
                            : isActive
                              ? "Em Rota"
                              : isCancelled
                                ? "Cancelada"
                                : "Entregue"}
                      </span>
                      {order.pagamento?.status === "ESTORNADO" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Estornado (
                          {order.metodoPgto === "PIX"
                            ? "Pix"
                            : order.metodoPgto === "CARTAO_DEBITO"
                              ? "Débito"
                              : "Crédito"}
                          )
                        </span>
                      ) : order.pagamento?.status === "ESTORNO_SOLICITADO" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                          Estorno em andamento
                        </span>
                      ) : order.pagamento?.status === "FALHA_ESTORNO" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-destructive/35 bg-destructive/15 px-2.5 py-0.5 text-[10px] font-extrabold text-destructive">
                          Falha no estorno
                        </span>
                      ) : isCancelled && order.pagamento?.status === "NAO_APLICAVEL" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[10px] font-extrabold text-muted-foreground">
                          Sem cobrança online
                        </span>
                      ) : order.pagamento?.status === "PAGO" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Pago online (
                          {order.metodoPgto === "PIX"
                            ? "Pix"
                            : order.metodoPgto === "CARTAO_DEBITO"
                              ? "Débito"
                              : "Crédito"}
                          )
                        </span>
                      ) : order.metodoPgto === "PIX" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-purple-500/35 bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-purple-300">
                          {order.pagamento?.gateway === "MANUAL"
                            ? "Pix Direto (Conferir comprovante)"
                            : "Pix (Aguardando confirmação)"}
                        </span>
                      ) : order.metodoPgto === "PAGAR_NA_ENTREGA" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                          Cobrar na entrega (Maquininha / Dinheiro)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                          Cobrar na entrega (Maquininha •{" "}
                          {order.metodoPgto === "CARTAO_DEBITO" ? "Débito" : "Crédito"})
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-bold text-foreground">{order.cliente.nome}</p>
                  </div>

                  <div className="text-right">
                    <span className="tabular-price block font-display text-lg font-black text-foreground">
                      {brl(order.total)}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">
                      {order.metodoPgto === "CARTAO_CREDITO"
                        ? "Crédito"
                        : order.metodoPgto === "CARTAO_DEBITO"
                          ? "Débito"
                          : order.metodoPgto === "PAGAR_NA_ENTREGA"
                            ? "Na Entrega"
                            : order.metodoPgto}
                    </span>
                  </div>
                </div>

                {/* Endereço GPS do cliente */}
                <div className="adega-inset mt-3.5 rounded-2xl p-3.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">
                      <MapPin className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-snug text-foreground">
                        {order.cliente.endereco}
                      </p>
                      <p className="tabular-price mt-0.5 text-[11px] text-muted-foreground">
                        Distância da Adega: {adegaKm.toFixed(1)} km • Frete {brl(order.frete)}
                      </p>
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-sky-500/25 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300">
                        {mapsUsesCoords
                          ? "📍 Pino exato da rua/casa no Maps"
                          : "📍 Rota no Maps usa este endereço digitado"}
                      </p>
                      {order.cliente.localizacaoPrecisa && (
                        <p className="mt-1 inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          🎯 Pino GPS de apoio anexado
                          {order.cliente.accuracyMetros ? ` (±${order.cliente.accuracyMetros}m)` : ""}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Itens do pedido para conferência */}
                <div className="adega-inset mt-3 space-y-1.5 rounded-2xl p-3.5 text-xs">
                  <p className="mb-1 text-[10px] font-extrabold tracking-widest text-muted-foreground uppercase">
                    Itens para levar
                  </p>
                  {order.itens.map((it, idx) => (
                    <div key={`${order.id}-${it.productId}-${idx}`} className="flex justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {it.qty}x {it.name}
                      </span>
                      <span className="tabular-price shrink-0 text-muted-foreground">
                        {brl(it.price * it.qty)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Ações rápidas do Motoboy */}
                <div className="mt-4 space-y-2.5">
                  {isNew && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          acceptOrderForDelivery(order.id);
                          notify(
                            `Pedido ${order.codigo} aceito! Aceite mais corridas ou abra sua rota.`,
                          );
                        }}
                        className="adega-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-black"
                      >
                        <PackageCheck className="h-4 w-4" />
                        <span>Aceitar Corrida</span>
                      </button>

                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          acceptOrderForDelivery(order.id);
                          handleTabChange("em_rota");
                        }}
                        className="adega-btn-emerald flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-black"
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
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-sky-400 via-sky-500 to-sky-600 py-3.5 text-sm font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_26px_-10px_rgba(14,165,233,0.65)] transition hover:brightness-110 active:scale-[0.985]"
                      >
                        <Navigation className="h-4 w-4" />
                        <span>Abrir Rota no Maps (Moto)</span>
                      </a>

                      {mapsUsesCoords ? (
                        <a
                          href={mapsTextUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-[11px] font-bold text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>Abrir por endereço escrito (alternativo)</span>
                        </a>
                      ) : (
                        (() => {
                          const pinUrl = getOrderGpsPinUrl(order, driverOriginParam);
                          if (!pinUrl) return null;
                          return (
                            <a
                              href={pinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/20"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              <span>Ver pino GPS de apoio (se não achar o nº)</span>
                            </a>
                          );
                        })()
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        {waPhone.length >= 12 ? (
                          <a
                            href={`https://wa.me/${waPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-bold text-foreground transition hover:border-primary/60 hover:bg-white/[0.08]"
                          >
                            <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                            <span>WhatsApp Cliente</span>
                          </a>
                        ) : (
                          <span className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.02] py-2.5 text-xs font-bold text-muted-foreground opacity-60">
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Sem WhatsApp</span>
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={order.status === "PROXIMO_500M"}
                          onClick={() => {
                            updateOrderDistance(order.id, 350);
                            notify(`Cliente do pedido ${order.codigo} avisado que você está chegando!`);
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-60"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {order.status === "PROXIMO_500M"
                              ? "Aviso enviado ✓"
                              : "Chegando (<500m)"}
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const remaining = emRota.filter((o) => o.id !== order.id);
                          updateOrderDistance(order.id, 0);
                          const nextStop = remaining[0];
                          if (nextStop) {
                            notify(
                              `Entrega ${order.codigo} concluída! Iniciando próxima rota: ${nextStop.codigo}`,
                            );
                            window.open(
                              buildMapsDirectionsUrl(
                                nextStop,
                                driverOriginParam,
                                geocodedCoords,
                              ),
                              "_blank",
                              "noopener,noreferrer",
                            );
                          } else if (novos.length > 0) {
                            handleTabChange("novos");
                            notify(
                              `Entrega ${order.codigo} concluída! Há ${novos.length} ${novos.length === 1 ? "novo pedido aguardando" : "novos pedidos aguardando"} para iniciar.`,
                            );
                          } else {
                            handleTabChange("entregues");
                            notify(
                              `Entrega ${order.codigo} concluída! Todas as corridas da rota foram finalizadas.`,
                            );
                          }
                        }}
                        className="adega-btn-emerald flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-black"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {emRota.length > 1
                            ? "Confirmar Entregue e Iniciar Próxima Rota"
                            : "Confirmar Entrega (Entregue)"}
                        </span>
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
                              const remainingActive = emRota.filter((o) => o.id !== order.id);
                              cancelOrderDelivery(order.id, {
                                cancelledBy: "MOTOBOY",
                                reason: "Cancelado pelo motoboy",
                              });
                              setConfirmCancelId(null);
                              if (isActive && remainingActive.length === 0) {
                                handleTabChange("entregues");
                              }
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
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${isCancelled
                        ? "border-destructive/30 bg-destructive/10"
                        : "border-emerald-500/30 bg-emerald-500/10"
                        }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 font-bold ${isCancelled ? "text-destructive" : "text-emerald-400"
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
                        {/* Só permite reabrir entregas concluídas, NUNCA pedidos cancelados/estornados */}
                        {isDelivered && (
                          <button
                            type="button"
                            onClick={() => {
                              autoNotifiedRef.current.delete(order.id);
                              resetGeofenceCacheForOrder(order.id);
                              handleTabChange("em_rota");
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                          >
                            <RotateCcw className="h-3 w-3" /> Reabrir rota
                          </button>
                        )}
                        {confirmDeleteId === order.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border bg-background px-2 py-1 text-[10px] font-bold text-foreground"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteOrder(order.id);
                                setConfirmDeleteId(null);
                                notify(`Pedido ${order.codigo} excluído.`);
                              }}
                              className="rounded-lg bg-destructive px-2 py-1 text-[10px] font-extrabold text-destructive-foreground"
                            >
                              Sim, excluir
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(order.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-destructive/15 px-2 py-1 text-[11px] font-bold text-destructive transition hover:bg-destructive/25"
                          >
                            <Trash2 className="h-3 w-3" /> Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {isCancelled &&
                    order.pagamento?.gateway === "MERCADO_PAGO" &&
                    order.pagamento.status !== "NAO_APLICAVEL" && (
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold ${order.pagamento.status === "ESTORNADO"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : order.pagamento.status === "FALHA_ESTORNO"
                            ? "border-destructive/35 bg-destructive/10 text-destructive"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-200"
                          }`}
                      >
                        <span>
                          {order.pagamento.status === "ESTORNADO"
                            ? order.metodoPgto === "PIX"
                              ? "✅ PIX devolvido ao cliente"
                              : "✅ Estorno no cartão confirmado"
                            : order.pagamento.status === "FALHA_ESTORNO"
                              ? `⚠️ Falha no estorno${order.pagamento.refundError ? `: ${order.pagamento.refundError}` : ""}`
                              : "💸 Processando estorno automático..."}
                        </span>
                        {order.pagamento.status === "FALHA_ESTORNO" &&
                          order.pagamento.externalPaymentId && (
                            <button
                              type="button"
                              onClick={() => {
                                retryOrderRefund(order.id, {
                                  cancelledBy: "MOTOBOY",
                                  reason: "Nova tentativa de estorno pelo motoboy",
                                });
                                notify(`Reenviando estorno do pedido ${order.codigo}...`);
                              }}
                              className="rounded-lg border border-destructive/40 bg-background/80 px-2.5 py-1 text-[10px] font-extrabold text-foreground transition hover:border-primary hover:text-primary"
                            >
                              Tentar estornar novamente
                            </button>
                          )}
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

function MotoboyPage() {
  return (
    <StaffAuthGate
      role="motoboy"
      title="App do Motoboy • Adega da Vila"
      subtitle="Acesso restrito aos entregadores cadastrados."
    >
      <MotoboyContent />
    </StaffAuthGate>
  );
}
