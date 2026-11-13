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
import { useEffect, useMemo, useRef, useState } from "react";
import {
  acceptOrderForDelivery,
  brl,
  cancelOrderDelivery,
  clearCancelledOrders,
  deleteOrder,
  resetActiveDeliveriesOriginToAdega,
  resetGeofenceCacheForOrder,
  updateActiveDeliveriesDriverLocation,
  updateOrderDistance,
  useStore,
  type Pedido,
} from "@/lib/store";
import { geocodeAppAddress } from "@/lib/geocode";
import {
  ADEGA_ORIGIN,
  getAdegaOriginParam,
  getMapsDestination,
  getOrderCoords,
  getOrderDistanceKm,
  getOrderGpsPinUrl,
  haversineMeters,
  sortOrdersNearestToFarthest,
  type CoordsMap,
} from "@/lib/routeOrder";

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

function buildMapsDirectionsUrl(order: Pedido): string {
  const destination = getMapsDestination(order);
  return `https://www.google.com/maps/dir/?api=1&origin=${getAdegaOriginParam()}&destination=${encodeURIComponent(destination).replace(/%2C/gi, ",")}&travelmode=driving`;
}

function buildMultiStopMapsUrl(stops: Pedido[]): string {
  const first = stops[0];
  if (!first) return "";
  if (stops.length === 1) return buildMapsDirectionsUrl(first);
  const limited = stops.slice(0, 10);
  const segments = [
    getAdegaOriginParam(),
    ...limited.map((s) => getMapsDestination(s)),
  ].map((s) => encodeURIComponent(s).replace(/%2C/gi, ","));
  return `https://www.google.com/maps/dir/${segments.join("/")}`;
}

type MotoboyTab = "novos" | "em_rota" | "entregues";

const MOTOBOY_TAB_STORAGE_KEY = "adega_motoboy_tab";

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

function MotoboyPage() {
  const { orders, driver } = useStore();
  const [tab, setTab] = useState<MotoboyTab>("novos");
  const hasRestoredTabRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [geocodedCoords, setGeocodedCoords] = useState<CoordsMap>({});
  const [driverGpsStatus, setDriverGpsStatus] = useState<
    "idle" | "active" | "standby_far" | "error"
  >("idle");
  const [driverGpsAccuracy, setDriverGpsAccuracy] = useState<number | null>(null);
  const [driverDistanceFromAdegaKm, setDriverDistanceFromAdegaKm] = useState<number | null>(null);
  const [manualGpsEnabled, setManualGpsEnabled] = useState(false);
  const [gpsRetryCount, setGpsRetryCount] = useState(0);
  const departedFromAdegaRef = useRef(false);
  const attemptedGeocodeRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const initial = getInitialMotoboyTab();
    hasRestoredTabRef.current = true;
    if (initial !== "novos") {
      setTab(initial);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !hasRestoredTabRef.current) return;
    try {
      window.localStorage.setItem(MOTOBOY_TAB_STORAGE_KEY, tab);
    } catch {
      // ignore storage errors
    }
    const url = new URL(window.location.href);
    if (url.searchParams.get("aba") !== tab) {
      url.searchParams.set("aba", tab);
      window.history.replaceState(window.history.state, "", url.toString());
    }
  }, [tab]);

  useEffect(() => {
    const pendingToGeocode = orders.filter(
      (o) =>
        o.status !== "ENTREGUE" &&
        o.status !== "CANCELADO" &&
        !attemptedGeocodeRef.current.has(o.id) &&
        Boolean(o.cliente.endereco?.trim()),
    );
    if (pendingToGeocode.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const order of pendingToGeocode) {
        if (cancelled) break;
        attemptedGeocodeRef.current.add(order.id);
        const geo = await geocodeAppAddress(order.cliente.endereco);
        if (geo && !cancelled) {
          setGeocodedCoords((prev) => ({ ...prev, [order.id]: { lat: geo.lat, lng: geo.lng } }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [orders]);

  const { novos, emRota, entregues } = useMemo(() => {
    const n: Pedido[] = [];
    const r: Pedido[] = [];
    const e: Pedido[] = [];
    for (const o of orders) {
      if (o.status === "PENDENTE" || o.status === "PREPARANDO") n.push(o);
      else if (o.status === "EM_ROTA" || o.status === "PROXIMO_500M") r.push(o);
      else e.push(o);
    }
    return {
      novos: n,
      emRota: sortOrdersNearestToFarthest(r, ADEGA_ORIGIN, geocodedCoords),
      entregues: e,
    };
  }, [orders, geocodedCoords]);

  const activeList = tab === "novos" ? novos : tab === "em_rota" ? emRota : entregues;
  const cancelledCount = entregues.filter((o) => o.status === "CANCELADO").length;
  const fullRouteMapsUrl = useMemo(() => buildMultiStopMapsUrl(emRota), [emRota]);

  const autoNotifiedRef = useRef<Set<string>>(new Set());

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("geolocation" in navigator) ||
      emRota.length === 0
    ) {
      departedFromAdegaRef.current = false;
      setDriverGpsStatus("idle");
      setDriverDistanceFromAdegaKm(null);
      if (emRota.length === 0 && manualGpsEnabled) {
        setManualGpsEnabled(false);
      }
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const driverLat = pos.coords.latitude;
        const driverLng = pos.coords.longitude;
        const distFromAdega = haversineMeters(
          driverLat,
          driverLng,
          ADEGA_ORIGIN.lat,
          ADEGA_ORIGIN.lng,
        );
        setDriverDistanceFromAdegaKm(Number((distFromAdega / 1000).toFixed(1)));
        setDriverGpsAccuracy(Math.round(pos.coords.accuracy));

        if (distFromAdega <= 450) {
          departedFromAdegaRef.current = true;
        }

        // Só transmite o GPS do aparelho se o motoboy realmente estiver saindo da Adega (<= 450m),
        // já tiver partido da Adega nesta rota, ou ativado manualmente "Usar meu GPS agora".
        // Evita que abrir o painel em casa/fora da loja sobrescreva a origem da Adega ou acione <500m.
        const shouldBroadcast = departedFromAdegaRef.current || manualGpsEnabled;
        if (!shouldBroadcast) {
          setDriverGpsStatus("standby_far");
          return;
        }

        setDriverGpsStatus("active");
        updateActiveDeliveriesDriverLocation(driverLat, driverLng, pos.coords.accuracy);

        for (const order of emRota) {
          if (
            order.status !== "EM_ROTA" ||
            order.notificadoGeofence ||
            autoNotifiedRef.current.has(order.id)
          ) {
            continue;
          }

          const hasExactOrGeocoded = Boolean(
            order.cliente.localizacaoPrecisa || geocodedCoords[order.id],
          );
          const coords = getOrderCoords(order, geocodedCoords);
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
        // Sem permissão de GPS no aparelho: mantém o botão manual Chegando (<500m)
        setDriverGpsStatus("error");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [emRota, geocodedCoords, gpsRetryCount, manualGpsEnabled]);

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
        {emRota.length > 0 && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-[11px] font-bold ${
              driverGpsStatus === "active"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : driverGpsStatus === "standby_far"
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
                  : driverGpsStatus === "error"
                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : "border-sky-500/35 bg-sky-500/10 text-sky-300"
            }`}
          >
            <span className="min-w-0 flex-1">
              {driverGpsStatus === "active"
                ? `📡 GPS ao vivo transmitindo para os clientes${driverGpsAccuracy ? ` (±${driverGpsAccuracy}m)` : ""} • aviso 500m automático`
                : driverGpsStatus === "standby_far"
                  ? `🏪 Saída fixada na Adega da Vila (aparelho a ${driverDistanceFromAdegaKm ?? "?"} km da loja — GPS local em espera)`
                  : driverGpsStatus === "error"
                    ? "⚠️ Ative a localização (GPS) do celular para o cliente acompanhar você no mapa e receber o aviso de 500m"
                    : "📡 Conectando GPS do motoboy..."}
            </span>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {driverGpsStatus === "standby_far" &&
                emRota.some(
                  (o) => Boolean(o.entregador?.gpsAtualizadoEm) || o.status === "PROXIMO_500M",
                ) && (
                  <button
                    type="button"
                    onClick={() => {
                      resetActiveDeliveriesOriginToAdega();
                      notify("Origem da entrega retornada para a Adega da Vila!");
                    }}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-black text-black transition hover:brightness-110"
                  >
                    Fixar saída na Adega
                  </button>
                )}
              {driverGpsStatus === "standby_far" && (
                <button
                  type="button"
                  onClick={() => {
                    setManualGpsEnabled(true);
                    notify("GPS ao vivo do seu aparelho ativado para esta rota.");
                  }}
                  className="rounded-lg border border-amber-400/50 bg-background/80 px-2.5 py-1 text-[10px] font-black text-amber-200 transition hover:bg-background"
                >
                  Usar meu GPS agora
                </button>
              )}
              {driverGpsStatus === "active" && manualGpsEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setManualGpsEnabled(false);
                    departedFromAdegaRef.current = false;
                    resetActiveDeliveriesOriginToAdega();
                    notify("GPS local pausado — moto fixada saindo da Adega da Vila.");
                  }}
                  className="rounded-lg border border-emerald-400/40 bg-background/80 px-2.5 py-1 text-[10px] font-black text-emerald-200 transition hover:bg-background"
                >
                  Voltar saída p/ Adega
                </button>
              )}
              {driverGpsStatus === "error" && (
                <button
                  type="button"
                  onClick={() => setGpsRetryCount((c) => c + 1)}
                  className="shrink-0 rounded-lg bg-destructive px-2.5 py-1 text-[10px] font-black text-destructive-foreground"
                >
                  Ativar GPS
                </button>
              )}
            </div>
          </div>
        )}

        {tab === "novos" && emRota.length > 0 && (
          <div className="flex flex-col gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-extrabold text-amber-300">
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
                onClick={() => setTab("em_rota")}
                className="rounded-xl border border-amber-500/40 bg-background px-3 py-1.5 text-[11px] font-extrabold text-foreground transition hover:border-primary"
              >
                Ver Rota ({emRota.length})
              </button>
              <a
                href={fullRouteMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-black transition hover:brightness-110"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Abrir Maps</span>
              </a>
            </div>
          </div>
        )}

        {tab === "em_rota" && emRota.length > 0 && (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-extrabold text-emerald-300">
                  Rotas da Adega ({emRota.length}{" "}
                  {emRota.length === 1 ? "entrega" : "entregas"} • mais perto → mais longe)
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Ordenado da entrega mais próxima da adega até a mais longe. Ao concluir uma, a próxima rota já abre.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                Base: Adega da Vila
              </span>
            </div>
            {/* Visão geral numerada de todas as entregas da rota */}
            <div className="mt-3 space-y-1.5 rounded-xl border border-emerald-500/25 bg-background/70 p-2.5">
              <p className="text-[10px] font-extrabold tracking-wider text-muted-foreground uppercase">
                Ordem das entregas (saída da Adega)
              </p>
              {emRota.map((stop, stopIdx) => {
                const km = getOrderDistanceKm(stop, geocodedCoords);
                return (
                  <div
                    key={`overview-${stop.id}`}
                    className={`flex items-start justify-between gap-2 rounded-lg border px-2 py-1.5 ${
                      stopIdx === 0
                        ? "border-emerald-500/40 bg-emerald-500/15"
                        : "border-red-500/40 bg-red-500/15"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <span
                        className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                          stopIdx === 0
                            ? "bg-emerald-500 text-black"
                            : "bg-red-500 text-white"
                        }`}
                      >
                        Entrega {stopIdx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-bold text-foreground">
                          {stop.codigo} • {stop.cliente.nome}
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {stop.cliente.endereco}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] font-extrabold text-foreground">
                      {km.toFixed(1)} km
                    </span>
                  </div>
                );
              })}
            </div>

            <a
              href={fullRouteMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-black text-black shadow-md transition hover:brightness-110 active:scale-95"
            >
              <Navigation className="h-4 w-4" />
              <span>Entregar todas as rotas</span>
            </a>
          </div>
        )}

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
          activeList.map((order, index) => {
            const mapsUrl = buildMapsDirectionsUrl(order);
            const isNew = order.status === "PENDENTE" || order.status === "PREPARANDO";
            const isActive = order.status === "EM_ROTA" || order.status === "PROXIMO_500M";
            const isDelivered = order.status === "ENTREGUE";
            const isCancelled = order.status === "CANCELADO";
            const phoneDigits = order.cliente.telefone.replace(/\D/g, "");
            const adegaKm = getOrderDistanceKm(order, geocodedCoords);

            return (
              <article
                key={order.id}
                className={`rounded-3xl border bg-card p-4 shadow-sm transition ${
                  isNew
                    ? "border-primary/60 ring-1 ring-primary/20"
                    : isActive && index === 0
                      ? "border-emerald-500/60 ring-1 ring-emerald-500/20"
                      : isActive
                        ? "border-red-500/50 ring-1 ring-red-500/15"
                        : "border-border/60 opacity-90"
                }`}
              >
                {/* Cabeçalho do pedido */}
                <div className="flex items-start justify-between gap-2 border-b pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-black text-primary">{order.codigo}</span>
                      {tab === "em_rota" && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                            index === 0
                              ? "bg-emerald-500 text-black"
                              : "bg-red-500 text-white"
                          }`}
                        >
                          {index === 0 ? "Entrega 1 • Próxima" : `Entrega ${index + 1}`}
                        </span>
                      )}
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
                        Distância da Adega: {adegaKm.toFixed(1)} km • Frete {brl(order.frete)}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300">
                        📍 Rota no Maps usa este endereço digitado (prioridade)
                      </p>
                      {order.cliente.localizacaoPrecisa && (
                        <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          🎯 Pino GPS de apoio anexado
                          {order.cliente.accuracyMetros ? ` (±${order.cliente.accuracyMetros}m)` : ""}
                        </p>
                      )}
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
                          notify(
                            `Pedido ${order.codigo} aceito! Aceite mais corridas ou abra sua rota.`,
                          );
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
                        <span>Abrir Rota no Maps (Endereço)</span>
                      </a>

                      {(() => {
                        const pinUrl = getOrderGpsPinUrl(order);
                        if (!pinUrl) return null;
                        return (
                          <a
                            href={pinUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/20"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            <span>
                              Ver pino GPS de apoio (se não achar o nº)
                            </span>
                          </a>
                        );
                      })()}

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
                          const remaining = emRota.filter((o) => o.id !== order.id);
                          updateOrderDistance(order.id, 0);
                          const nextStop = sortOrdersNearestToFarthest(
                            remaining,
                            ADEGA_ORIGIN,
                            geocodedCoords,
                          )[0];
                          if (nextStop) {
                            notify(
                              `Entrega ${order.codigo} concluída! Iniciando próxima rota: ${nextStop.codigo}`,
                            );
                            window.open(
                              buildMapsDirectionsUrl(nextStop),
                              "_blank",
                              "noopener,noreferrer",
                            );
                          } else {
                            setTab("entregues");
                            notify(
                              `Entrega ${order.codigo} concluída! Todas as corridas da rota foram finalizadas.`,
                            );
                          }
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-xs font-black text-black shadow transition hover:brightness-110 active:scale-95"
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
                        {(isDelivered || isCancelled) && (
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

