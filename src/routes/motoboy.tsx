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
  WifiOff,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import StaffAuthGate, { fetchStaffSessionStatus } from "@/components/StaffAuthGate";
import { getInitialStaffSessionFn } from "@/lib/staffSession";
import { playOrderAlertSound, sendBrowserNotification } from "@/lib/notifications";
import {
  acceptOrderForDelivery,
  brl,
  cancelOrderDelivery,
  clearCancelledOrders,
  clearDriverLiveSnapshot,
  deleteOrder,
  ORDER_SYNC_ERROR_EVENT,
  resetGeofenceCacheForOrder,
  retryOrderRefund,
  setDriverLiveSnapshot,
  updateActiveDeliveriesDriverLocation,
  updateOrderClienteCoords,
  updateOrderDistance,
  useStore,
  type Pedido,
} from "@/lib/store";
import { geocodeAppAddress } from "@/lib/geocode";
import { extractAddressReference } from "@/lib/addressPin";
import { isOrderReleasedForMotoboy } from "@/lib/payments";
import {
  ADEGA_ORIGIN,
  buildMapsDirectionsUrl,
  buildMultiStopMapsUrl,
  getOrderCoords,
  getOrderDistanceKm,
  haversineMeters,
  isAdegaFallbackCoords,
  sortOrdersNearestToFarthest,
  type CoordsMap,
} from "@/lib/routeOrder";

export { buildMultiStopMapsUrl };

export const Route = createFileRoute("/motoboy")({
  loader: async () => {
    try {
      if (typeof window === "undefined") {
        return await getInitialStaffSessionFn({ data: "motoboy" });
      }
      return await fetchStaffSessionStatus("motoboy");
    } catch {
      return null;
    }
  },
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
const MAX_DRIVER_GPS_ACCURACY_METERS = 100;
const ALERT_WARMUP_MS = 6000;
const GEOCODE_RETRY_COOLDOWN_MS = 60_000;
const GPS_UI_THROTTLE_MS = 5_000;
const GPS_UI_MIN_MOVE_METERS = 10;
const GPS_STALE_ERROR_MS = 30_000;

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
  const { orders, driver } = useStore();
  const [tab, setTab] = useState<MotoboyTab>("novos");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearCancelled, setConfirmClearCancelled] = useState(false);
  const [confirmDeliverId, setConfirmDeliverId] = useState<string | null>(null);
  const [confirmReopenId, setConfirmReopenId] = useState<string | null>(null);
  const [geocodedCoords, setGeocodedCoords] = useState<CoordsMap>({});
  const [driverGpsStatus, setDriverGpsStatus] = useState<
    "idle" | "active" | "low_accuracy" | "error"
  >("idle");
  const [driverGpsErrorReason, setDriverGpsErrorReason] = useState<
    "permission_denied" | "timeout" | "unavailable" | null
  >(null);
  const [driverGpsAccuracy, setDriverGpsAccuracy] = useState<number | null>(null);
  const [driverLiveCoords, setDriverLiveCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [gpsRetryCount, setGpsRetryCount] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [geocodeRetryTick, setGeocodeRetryTick] = useState(0);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>("default");
  const [notifSupported, setNotifSupported] = useState(false);
  const driverLiveCoordsRef = useRef<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const lastUiGpsRef = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const driverGpsStatusRef = useRef(driverGpsStatus);
  driverGpsStatusRef.current = driverGpsStatus;
  const completedGeocodeRef = useRef<Set<string>>(new Set());
  const inFlightGeocodeRef = useRef<Set<string>>(new Set());
  const failedGeocodeAtRef = useRef<Map<string, number>>(new Map());
  const deliveringIdsRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef(true);
  const toastTimerRef = useRef<number | null>(null);
  const autoNotifiedRef = useRef<Set<string>>(new Set());
  const knownNovosIdsRef = useRef<Set<string>>(new Set());
  const mountedAtRef = useRef(Date.now());

  useEffect(() => {
    isMountedRef.current = true;
    const initial = getInitialMotoboyTab();
    setTab(initial);
    if (typeof window !== "undefined") {
      if ("Notification" in window) {
        setNotifSupported(true);
        setNotifPerm(window.Notification.permission);
      }
      if (typeof navigator !== "undefined") {
        setIsOnline(navigator.onLine);
      }
    }
    const handleOnline = () => {
      setIsOnline(true);
      failedGeocodeAtRef.current.clear();
      setGeocodeRetryTick((t) => t + 1);
      const live = driverLiveCoordsRef.current;
      if (live && emRotaRef.current.length > 0) {
        updateActiveDeliveriesDriverLocation(live.lat, live.lng, live.accuracy);
      }
    };
    const handleOffline = () => setIsOnline(false);
    const onOrderSyncError = (ev: Event) => {
      const detail = (ev as CustomEvent<{ orderId?: string; message?: string }>).detail;
      if (detail?.orderId) {
        deliveringIdsRef.current.delete(detail.orderId);
      }
      const msg = detail?.message?.trim()
        ? `Falha ao sincronizar entrega: ${detail.message.trim()}`
        : "Falha ao sincronizar entrega com o servidor. Verifique sua conexão.";
      setToast({ msg, tone: "error" });
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 5000);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(ORDER_SYNC_ERROR_EVENT, onOrderSyncError);
    return () => {
      isMountedRef.current = false;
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

  const handleTabChange = (nextTab: MotoboyTab) => {
    setTab(nextTab);
    setConfirmCancelId(null);
    setConfirmDeleteId(null);
    setConfirmClearCancelled(false);
    setConfirmDeliverId(null);
    setConfirmReopenId(null);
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

  const notify = (msg: string, tone: "success" | "error" = "success") => {
    setToast({ msg, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!isOnline) return;
    const now = Date.now();
    const pendingToGeocode = orders.filter((o) => {
      const addr = o.cliente.endereco?.trim();
      if (!addr || o.status === "ENTREGUE" || o.status === "CANCELADO") return false;
      const cacheKey = `${o.id}::${addr}`;
      if (completedGeocodeRef.current.has(cacheKey) || inFlightGeocodeRef.current.has(cacheKey)) {
        return false;
      }
      const failedAt = failedGeocodeAtRef.current.get(cacheKey);
      if (failedAt !== undefined && now - failedAt < GEOCODE_RETRY_COOLDOWN_MS) {
        return false;
      }
      return true;
    });
    if (pendingToGeocode.length === 0) return;

    void (async () => {
      for (let idx = 0; idx < pendingToGeocode.length; idx++) {
        const order = pendingToGeocode[idx];
        if (!isMountedRef.current || !order) break;
        const addr = order.cliente.endereco.trim();
        const cacheKey = `${order.id}::${addr}`;
        if (completedGeocodeRef.current.has(cacheKey) || inFlightGeocodeRef.current.has(cacheKey)) {
          continue;
        }
        inFlightGeocodeRef.current.add(cacheKey);
        try {
          if (idx > 0) {
            await new Promise((r) => window.setTimeout(r, 200));
            if (!isMountedRef.current) break;
          }
          const geo = await geocodeAppAddress(addr);
          if (!isMountedRef.current) break;
          if (geo) {
            completedGeocodeRef.current.add(cacheKey);
            failedGeocodeAtRef.current.delete(cacheKey);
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
          } else {
            failedGeocodeAtRef.current.set(cacheKey, Date.now());
          }
        } catch {
          if (isMountedRef.current) {
            failedGeocodeAtRef.current.set(cacheKey, Date.now());
          }
        } finally {
          inFlightGeocodeRef.current.delete(cacheKey);
        }
      }
    })();
  }, [orders, isOnline, geocodeRetryTick]);

  const originForSort = useMemo(
    () => (driverGpsStatus === "active" && driverLiveCoords ? driverLiveCoords : ADEGA_ORIGIN),
    [driverGpsStatus, driverLiveCoords],
  );

  const { novos, emRota, entregues } = useMemo(() => {
    const n: Pedido[] = [];
    const r: Pedido[] = [];
    const e: Pedido[] = [];
    for (const o of orders) {
      if (o.status === "PENDENTE" || o.status === "PREPARANDO") {
        if (isOrderReleasedForMotoboy(o)) n.push(o);
      } else if (o.status === "EM_ROTA" || o.status === "PROXIMO_500M") {
        r.push(o);
      } else if (o.status === "CANCELADO") {
        // Mantém no histórico do motoboy apenas se houver estorno pendente/falho para acompanhar;
        // pedidos sem cobrança online ou já estornados saem de todas as listas da equipe.
        if (
          o.pagamento?.gateway === "MERCADO_PAGO" &&
          (o.pagamento.status === "ESTORNO_SOLICITADO" || o.pagamento.status === "FALHA_ESTORNO")
        ) {
          e.push(o);
        }
      } else {
        e.push(o);
      }
    }
    const ts = (o: Pedido) => Date.parse(o.criadoEm) || 0;
    n.sort((a, b) => ts(a) - ts(b)); // mais antigo primeiro (FIFO)
    e.sort((a, b) => ts(b) - ts(a)); // mais recente primeiro
    return {
      novos: n,
      emRota: sortOrdersNearestToFarthest(r, originForSort, geocodedCoords),
      entregues: e,
    };
  }, [orders, geocodedCoords, originForSort]);

  const activeList = tab === "novos" ? novos : tab === "em_rota" ? emRota : entregues;

  useEffect(() => {
    // Nos primeiros segundos a lista ainda está carregando (estado vazio -> cache -> servidor):
    // apenas registra os pedidos existentes, sem disparar alerta falso.
    if (Date.now() - mountedAtRef.current < ALERT_WARMUP_MS) {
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

  useEffect(() => {
    const activeIds = new Set(emRota.map((o) => o.id));
    for (const id of deliveringIdsRef.current) {
      if (!activeIds.has(id)) deliveringIdsRef.current.delete(id);
    }
  }, [emRota]);

  // Mantém a tela acesa durante a rota (evita o celular dormir e pausar o GPS ao vivo)
  useEffect(() => {
    if (!hasActiveRoute || typeof navigator === "undefined") return;
    const wl = (navigator as Navigator & {
      wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
    }).wakeLock;
    if (!wl) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        if (sentinel) {
          void sentinel.release().catch(() => undefined);
          sentinel = null;
        }
        const s = await wl.request("screen");
        if (cancelled) void s.release().catch(() => undefined);
        else sentinel = s;
      } catch {
        // sem suporte / bateria fraca
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      if (sentinel) void sentinel.release().catch(() => undefined);
    };
  }, [hasActiveRoute]);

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
      setDriverGpsErrorReason("unavailable");
      setDriverGpsStatus("error");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const driverLat = pos.coords.latitude;
        const driverLng = pos.coords.longitude;
        if (!Number.isFinite(driverLat) || !Number.isFinite(driverLng)) return;

        const accuracy =
          Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy > 0
            ? Math.round(pos.coords.accuracy)
            : null;

        if (accuracy !== null && accuracy > MAX_DRIVER_GPS_ACCURACY_METERS) {
          driverLiveCoordsRef.current = null;
          lastUiGpsRef.current = null;
          setDriverGpsAccuracy(accuracy);
          setDriverGpsErrorReason(null);
          setDriverGpsStatus("low_accuracy");
          return;
        }

        const nextCoords = { lat: driverLat, lng: driverLng };
        driverLiveCoordsRef.current = {
          ...nextCoords,
          ...(accuracy !== null ? { accuracy } : {}),
        };
        setDriverLiveSnapshot(driverLat, driverLng, accuracy ?? undefined);

        const nowMs = Date.now();
        const prevUi = lastUiGpsRef.current;
        const movedEnoughForUi =
          !prevUi ||
          driverGpsStatusRef.current !== "active" ||
          nowMs - prevUi.at >= GPS_UI_THROTTLE_MS ||
          haversineMeters(prevUi.lat, prevUi.lng, driverLat, driverLng) >= GPS_UI_MIN_MOVE_METERS;

        if (movedEnoughForUi) {
          lastUiGpsRef.current = { lat: driverLat, lng: driverLng, at: nowMs };
          setDriverGpsAccuracy(accuracy);
          setDriverGpsErrorReason(null);
          setDriverLiveCoords(nextCoords);
          setDriverGpsStatus("active");
        }

        const currentRoute = emRotaRef.current;
        if (currentRoute.length === 0) return;

        updateActiveDeliveriesDriverLocation(driverLat, driverLng, accuracy ?? undefined);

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
          if (!Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) continue;
          if (!hasExactOrGeocoded && isAdegaFallbackCoords(coords.lat, coords.lng, order.cliente.endereco)) {
            continue;
          }

          const distMeters = Math.round(
            haversineMeters(driverLat, driverLng, coords.lat, coords.lng),
          );
          if (distMeters <= 500) {
            autoNotifiedRef.current.add(order.id);
            updateOrderDistance(order.id, Math.max(1, distMeters));
            notify(
              `📍 GPS: a ${distMeters}m do pedido ${order.codigo}. Status atualizado — toque em WhatsApp Cliente para avisar.`,
            );
          }
        }
      },
      (err) => {
        const reason =
          err?.code === 1
            ? "permission_denied"
            : err?.code === 3
              ? "timeout"
              : "unavailable";
        const isPermissionDenied = reason === "permission_denied";
        const hasRecentFix =
          lastUiGpsRef.current !== null &&
          Date.now() - lastUiGpsRef.current.at <= GPS_STALE_ERROR_MS;

        setDriverGpsErrorReason(reason);
        if (isPermissionDenied || !hasRecentFix) {
          driverLiveCoordsRef.current = null;
          lastUiGpsRef.current = null;
          setDriverLiveCoords(null);
          clearDriverLiveSnapshot();
          setDriverGpsStatus("error");
        }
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
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                    isOnline
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : "border-destructive/40 bg-destructive/15 text-destructive"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isOnline ? "animate-pulse bg-emerald-400" : "bg-destructive"
                    }`}
                  />{" "}
                  {isOnline ? "Online" : "Offline"}
                </span>
              </div>
              <p className="truncate text-[11px] text-muted-foreground sm:whitespace-normal">
                {driver.nome} • {driver.veiculo}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0 sm:justify-end">
            <Link
              to="/pedidos"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-2 text-xs font-extrabold text-primary transition hover:bg-primary/25"
            >
              <span>Separar Pedidos</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-foreground transition hover:border-primary/60 hover:bg-white/[0.08]"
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
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition ${tab === "novos"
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
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition ${tab === "em_rota"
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
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition ${tab === "entregues"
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
              Sem conexão com a internet — novos pedidos, confirmação de entrega e GPS ao vivo serão sincronizados quando o sinal voltar.
            </span>
          </div>
        )}
        {notifSupported && notifPerm === "default" && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-amber-200">
              Ative os avisos para receber alerta quando a Adega liberar uma nova entrega.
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
            Avisos bloqueados no navegador. Libere as notificações nas configurações do site (ícone de cadeado) para receber alertas de novas entregas.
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
                  ? driverGpsErrorReason === "permission_denied"
                    ? "⚠️ Permissão de GPS negada — libere a localização do site nas configurações do navegador e toque em Atualizar GPS"
                    : driverGpsErrorReason === "timeout"
                      ? "⚠️ Sinal de GPS demorou para responder — vá para área aberta ou toque em Atualizar GPS"
                      : "⚠️ Ative a localização (GPS) do celular para o cliente saber onde você está no mapa"
                  : driverGpsStatus === "low_accuracy"
                    ? `📡 Sinal GPS fraco${driverGpsAccuracy ? ` (±${driverGpsAccuracy}m)` : ""} — ative a precisão alta do celular; rotas no Maps usam sua posição atual.`
                    : "📡 Conectando GPS do motoboy..."}
            </span>
            {(driverGpsStatus === "error" || driverGpsStatus === "low_accuracy") && (
              <button
                type="button"
                onClick={() => setGpsRetryCount((c) => c + 1)}
                className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-[11px] font-black shadow-sm ${driverGpsStatus === "error" ? "bg-destructive text-destructive-foreground" : "bg-amber-500 text-black"}`}
              >
                Atualizar GPS
              </button>
            )}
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
                className="min-h-[40px] rounded-xl border border-amber-500/40 bg-background/80 px-3.5 py-2 text-[11px] font-extrabold text-foreground transition hover:border-primary"
              >
                Ver Rota ({emRota.length})
              </button>
              <a
                href={fullRouteMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="adega-btn-emerald inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3.5 py-2 text-[11px] font-black"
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
                const km = getOrderDistanceKm(stop, geocodedCoords, originForSort);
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
              className="adega-btn-emerald mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black"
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
                  className="min-h-[40px] rounded-xl border bg-background px-3.5 py-2 text-[11px] font-bold text-foreground"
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
                  className="min-h-[40px] rounded-xl bg-destructive px-3.5 py-2 text-[11px] font-extrabold text-destructive-foreground"
                >
                  Sim, limpar todos
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearCancelled(true)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-destructive px-3.5 py-2 text-[11px] font-extrabold text-destructive-foreground transition hover:brightness-110"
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
            const isNew = order.status === "PREPARANDO";
            const isActive = order.status === "EM_ROTA" || order.status === "PROXIMO_500M";
            const isDelivered = order.status === "ENTREGUE";
            const isCancelled = order.status === "CANCELADO";
            const waPhone = formatBrazilWhatsAppDigits(order.cliente.telefone);
            const adegaKm = getOrderDistanceKm(order, geocodedCoords);
            const trocoPara =
              order.metodoPgto === "PAGAR_NA_ENTREGA" &&
              typeof order.cliente.trocoPara === "number" &&
              order.cliente.trocoPara > 0
                ? order.cliente.trocoPara
                : null;
            const trocoLevar = trocoPara ? Math.max(0, trocoPara - order.total) : 0;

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
                          {trocoPara
                            ? `💵 Troco p/ ${brl(trocoPara)} (levar ${brl(trocoLevar)})`
                            : order.cliente.trocoPara === 0
                              ? "Cobrar na entrega (Sem troco / Maquininha)"
                              : "Cobrar na entrega"}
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

                {/* Endereço GPS do cliente (objetivo) */}
                {trocoPara && (
                  <div className="mt-3 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2.5 text-xs font-extrabold text-amber-200">
                    💵 Levar{" "}
                    <span className="tabular-price text-amber-300 underline">
                      {brl(trocoLevar)}
                    </span>{" "}
                    de troco (cliente paga com{" "}
                    <span className="tabular-price">{brl(trocoPara)}</span>)
                  </div>
                )}
                <div className="adega-inset mt-3 rounded-2xl p-3.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">
                      <MapPin className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-snug text-foreground">
                        {order.cliente.endereco}
                      </p>
                      {(() => {
                        const { reference } = extractAddressReference(order.cliente.endereco);
                        if (!reference) return null;
                        return (
                          <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-200">
                            📍 Ref: {reference}
                          </p>
                        );
                      })()}
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="tabular-price">
                          {adegaKm.toFixed(1)} km • Frete {brl(order.frete)}
                        </span>
                        {order.cliente.localizacaoPrecisa && (
                          <span className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            ✓ Pino confirmado
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Itens do pedido para conferência */}
                <div className="adega-inset mt-2.5 space-y-1 rounded-2xl p-3 text-xs">
                  {order.itens.map((it, idx) => (
                    <div key={`${order.id}-${it.productId}-${idx}`} className="flex justify-between gap-2">
                      <span className="font-bold text-foreground">
                        {it.qty}x {it.name}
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
                          const accepted = acceptOrderForDelivery(order.id);
                          notify(
                            accepted
                              ? `Pedido ${order.codigo} aceito! Aceite mais corridas ou abra sua rota.`
                              : `Não foi possível aceitar ${order.codigo} (pedido já alterado ou pagamento pendente).`,
                            accepted ? "success" : "error",
                          );
                        }}
                        className="adega-btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-black"
                      >
                        <PackageCheck className="h-4 w-4" />
                        <span>Aceitar Corrida</span>
                      </button>

                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(ev) => {
                          const accepted = acceptOrderForDelivery(order.id);
                          if (!accepted) {
                            ev.preventDefault();
                            notify(
                              `Não foi possível aceitar ${order.codigo} (pedido já alterado ou pagamento pendente).`,
                              "error",
                            );
                            return;
                          }
                          handleTabChange("em_rota");
                        }}
                        className="adega-btn-emerald flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-black"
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
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-sky-400 via-sky-500 to-sky-600 py-3.5 text-sm font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_26px_-10px_rgba(14,165,233,0.65)] transition hover:brightness-110 active:scale-[0.985]"
                      >
                        <Navigation className="h-4 w-4" />
                        <span>Abrir no Maps</span>
                      </a>

                      <div className="grid grid-cols-2 gap-2">
                        {waPhone.length >= 12 ? (
                          <a
                            href={
                              order.status === "PROXIMO_500M"
                                ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                                    `Olá, ${order.cliente.nome.split(" ")[0] || "cliente"}! Cheguei com o seu pedido ${order.codigo}.`,
                                  )}`
                                : `https://wa.me/${waPhone}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-bold text-foreground transition hover:border-primary/60 hover:bg-white/[0.08]"
                          >
                            <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                            <span>WhatsApp Cliente</span>
                          </a>
                        ) : (
                          <span className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.02] py-2.5 text-xs font-bold text-muted-foreground opacity-60">
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Sem WhatsApp</span>
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={order.status === "PROXIMO_500M"}
                          onClick={() => {
                            updateOrderDistance(order.id, 350);
                            notify(
                              `Status do pedido ${order.codigo} atualizado — toque em WhatsApp Cliente para avisar.`,
                            );
                          }}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-60"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {order.status === "PROXIMO_500M"
                              ? "Chegando ✓"
                              : "Chegando (<500m)"}
                          </span>
                        </button>
                      </div>

                      {confirmDeliverId === order.id && (
                        <div className="space-y-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-center text-[11px] font-bold text-emerald-200">
                          <p>
                            Confirma que entregou o pedido {order.codigo} para {order.cliente.nome}?
                          </p>
                          {order.pagamento?.status !== "PAGO" && (
                            <p className="text-amber-300">
                              {order.metodoPgto === "PAGAR_NA_ENTREGA"
                                ? `Confira se recebeu ${brl(order.total)}${trocoPara ? ` (troco levado: ${brl(trocoLevar)})` : " (dinheiro ou maquininha)"}.`
                                : order.metodoPgto === "CARTAO_DEBITO" || order.metodoPgto === "CARTAO_CREDITO"
                                  ? `Confira se cobrou ${brl(order.total)} na maquininha (${order.metodoPgto === "CARTAO_DEBITO" ? "Débito" : "Crédito"}).`
                                  : `Confira o pagamento PIX de ${brl(order.total)} antes de concluir.`}
                            </p>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeliverId !== order.id) {
                            setConfirmDeliverId(order.id);
                            return;
                          }
                          if (deliveringIdsRef.current.has(order.id)) return;
                          deliveringIdsRef.current.add(order.id);
                          setConfirmDeliverId(null);
                          const remaining = emRota.filter((o) => o.id !== order.id);
                          updateOrderDistance(order.id, 0);
                          const nextStop = remaining[0];
                          if (nextStop) {
                            const opened = window.open(
                              buildMapsDirectionsUrl(
                                nextStop,
                                driverOriginParam,
                                geocodedCoords,
                              ),
                              "_blank",
                              "noopener,noreferrer",
                            );
                            notify(
                              opened
                                ? `Entrega ${order.codigo} concluída! Iniciando próxima rota: ${nextStop.codigo}`
                                : `Entrega ${order.codigo} concluída! Toque em "Abrir no Maps" no pedido ${nextStop.codigo} para abrir a próxima rota.`,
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
                        className="adega-btn-emerald flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-black"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {confirmDeliverId === order.id
                            ? "Sim, foi entregue"
                            : emRota.length > 1
                              ? "Entregue • Próxima Rota"
                              : "Confirmar Entrega"}
                        </span>
                      </button>
                      {confirmDeliverId === order.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeliverId(null)}
                          className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-[11px] font-bold text-muted-foreground"
                        >
                          Ainda não entreguei
                        </button>
                      )}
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
                            className="min-h-[40px] rounded-xl border bg-background px-3.5 py-2 text-[11px] font-bold text-foreground"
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
                            className="min-h-[40px] rounded-xl bg-destructive px-3.5 py-2 text-[11px] font-extrabold text-destructive-foreground"
                          >
                            Sim, cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(order.id)}
                          className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-destructive/35 bg-destructive/10 py-2.5 text-xs font-extrabold text-destructive transition hover:bg-destructive/20"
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
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Só permite reabrir entregas concluídas, NUNCA pedidos cancelados/estornados */}
                        {isDelivered &&
                          (confirmReopenId === order.id ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-amber-300">Voltar p/ Em Rota?</span>
                              <button
                                type="button"
                                onClick={() => setConfirmReopenId(null)}
                                className="min-h-[38px] rounded-lg border bg-background px-3 py-1.5 text-[11px] font-bold text-foreground"
                              >
                                Não
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmReopenId(null);
                                  deliveringIdsRef.current.delete(order.id);
                                  autoNotifiedRef.current.delete(order.id);
                                  resetGeofenceCacheForOrder(order.id);
                                  handleTabChange("em_rota");
                                  notify(`Pedido ${order.codigo} reaberto em rota.`);
                                }}
                                className="min-h-[38px] rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-extrabold text-black"
                              >
                                Sim, reabrir
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmReopenId(order.id)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                            >
                              <RotateCcw className="h-3.5 w-3.5" /> Reabrir rota
                            </button>
                          ))}
                        {confirmDeleteId === order.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[38px] rounded-lg border bg-background px-3 py-1.5 text-[11px] font-bold text-foreground"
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
                              className="min-h-[38px] rounded-lg bg-destructive px-3 py-1.5 text-[11px] font-extrabold text-destructive-foreground"
                            >
                              Sim, excluir
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(order.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-destructive/15 px-3 py-1.5 text-[11px] font-bold text-destructive transition hover:bg-destructive/25"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Excluir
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
                              className="min-h-[38px] rounded-lg border border-destructive/40 bg-background/80 px-3 py-1.5 text-[11px] font-extrabold text-foreground transition hover:border-primary hover:text-primary"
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
  const initialAuth = Route.useLoaderData();
  return (
    <StaffAuthGate
      role="motoboy"
      title="App do Motoboy • Adega da Vila"
      subtitle="Acesso restrito aos entregadores cadastrados."
      initialAuth={initialAuth}
    >
      <MotoboyContent />
    </StaffAuthGate>
  );
}
