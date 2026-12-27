import { useCallback, useEffect, useRef } from "react";
import type * as LeafletTypes from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Minus, Plus } from "lucide-react";
import { ADEGA_ORIGIN, haversineMeters } from "@/lib/routeOrder";

interface LiveDeliveryMapProps {
  driverLat: number;
  driverLng: number;
  destLat: number;
  destLng: number;
  driverName?: string;
  destAddress?: string;
  heightClassName?: string;
  isDriverAtStore?: boolean;
  borderless?: boolean;
}

/**
 * Constrói conteúdo DOM seguro (sem innerHTML) para popups do Leaflet,
 * prevenindo Stored XSS via endereço ou nome do entregador.
 */
function buildSafePopupNode(title: string, body: string): HTMLElement {
  const wrapper = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = title;
  wrapper.appendChild(strong);
  wrapper.appendChild(document.createElement("br"));
  wrapper.appendChild(document.createTextNode(body));
  return wrapper;
}

export default function LiveDeliveryMap({
  driverLat,
  driverLng,
  destLat,
  destLng,
  driverName = "Motoboy",
  destAddress = "Seu Endereço",
  heightClassName = "h-full min-h-[320px]",
  isDriverAtStore = false,
  borderless = false,
}: LiveDeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const driverMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const storeMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const destMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const routeHaloRef = useRef<LeafletTypes.Polyline | null>(null);
  const routeLineRef = useRef<LeafletTypes.Polyline | null>(null);
  const lastCoordsRef = useRef<[number, number][] | null>(null);
  const lastRoutedRef = useRef<{
    dLat: number;
    dLng: number;
    tLat: number;
    tLng: number;
  } | null>(null);
  const routeAbortRef = useRef<AbortController | null>(null);
  const hasFittedRef = useRef(false);
  const latestPropsRef = useRef({
    driverLat,
    driverLng,
    destLat,
    destLng,
    driverName,
    destAddress,
    isDriverAtStore,
  });
  latestPropsRef.current = {
    driverLat,
    driverLng,
    destLat,
    destLng,
    driverName,
    destAddress,
    isDriverAtStore,
  };

  const fitRouteView = useCallback(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    const cur = latestPropsRef.current;
    const points: [number, number][] = lastCoordsRef.current?.length
      ? [...lastCoordsRef.current]
      : [
          [
            Number.isFinite(cur.driverLat) ? cur.driverLat : ADEGA_ORIGIN.lat,
            Number.isFinite(cur.driverLng) ? cur.driverLng : ADEGA_ORIGIN.lng,
          ],
          [
            Number.isFinite(cur.destLat) ? cur.destLat : ADEGA_ORIGIN.lat,
            Number.isFinite(cur.destLng) ? cur.destLng : ADEGA_ORIGIN.lng,
          ],
        ];
    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points), {
        paddingTopLeft: [44, 72],
        paddingBottomRight: [56, 48],
        maxZoom: 16,
        animate: true,
      });
    }
  }, []);

  const drawRoute = async (
    L: typeof LeafletTypes,
    map: LeafletTypes.Map,
    dLat: number,
    dLng: number,
    tLat: number,
    tLng: number,
    signal: AbortSignal,
  ) => {
    if (
      !Number.isFinite(dLat) ||
      !Number.isFinite(dLng) ||
      !Number.isFinite(tLat) ||
      !Number.isFinite(tLng)
    ) {
      return;
    }

    const prev = lastRoutedRef.current;
    const destMoved = !prev || haversineMeters(prev.tLat, prev.tLng, tLat, tLng) >= 50;
    const movedEnough =
      destMoved || haversineMeters(prev.dLat, prev.dLng, dLat, dLng) >= 25;

    if (!movedEnough) return;

    if (prev && destMoved) {
      hasFittedRef.current = false;
    }

    // Cancela qualquer requisição OSRM anterior em andamento para evitar race condition fora de ordem
    routeAbortRef.current?.abort();
    const requestController = new AbortController();
    routeAbortRef.current = requestController;
    const onParentAbort = () => requestController.abort();
    if (signal.aborted) {
      requestController.abort();
      return;
    }
    signal.addEventListener("abort", onParentAbort, { once: true });

    const applyPolyline = (coords: [number, number][], dashed = false) => {
      if (requestController.signal.aborted || !mapRef.current) return;
      lastCoordsRef.current = coords;
      if (routeHaloRef.current) {
        routeHaloRef.current.setLatLngs(coords);
      } else {
        routeHaloRef.current = L.polyline(coords, {
          color: "#10b981",
          weight: dashed ? 8 : 11,
          opacity: 0.35,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(map);
      }

      if (routeLineRef.current) {
        routeLineRef.current.setLatLngs(coords);
        routeLineRef.current.setStyle({ dashArray: dashed ? "7, 9" : undefined });
      } else {
        routeLineRef.current = L.polyline(coords, {
          color: "#34d399",
          weight: 5,
          opacity: 1,
          dashArray: dashed ? "7, 9" : undefined,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(map);
      }

      if (!hasFittedRef.current) {
        hasFittedRef.current = true;
        map.fitBounds(L.latLngBounds(coords), {
          paddingTopLeft: [44, 72],
          paddingBottomRight: [56, 48],
          maxZoom: 16,
        });
      }
    };

    const timer = window.setTimeout(() => requestController.abort(), 8_000);

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${dLng},${dLat};${tLng},${tLat}?overview=full&geometries=geojson`;
      const res = await fetch(url, { signal: requestController.signal });
      if (!res.ok) throw new Error("Rota indisponível");
      const data = await res.json();
      if (requestController.signal.aborted) return;

      const geometryCoords = data.routes?.[0]?.geometry?.coordinates;
      if (Array.isArray(geometryCoords) && geometryCoords.length > 0) {
        const coords = geometryCoords.map(
          (c: [number, number]) => [c[1], c[0]] as [number, number],
        );
        lastRoutedRef.current = { dLat, dLng, tLat, tLng };
        applyPolyline(coords, false);
        return;
      }
      throw new Error("Sem geometria");
    } catch {
      if (requestController.signal.aborted) return;
      applyPolyline(
        [
          [dLat, dLng],
          [tLat, tLng],
        ],
        true,
      );
    } finally {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onParentAbort);
      if (routeAbortRef.current === requestController) {
        routeAbortRef.current = null;
      }
    }
  };

  useEffect(() => {
    if (typeof window === "undefined" || !containerRef.current) return;
    const initController = new AbortController();
    let invalidateTimer: number | null = null;
    let secondaryInvalidateTimer: number | null = null;

    void import("leaflet").then((mod) => {
      if (initController.signal.aborted || !containerRef.current || mapRef.current) return;
      const L = (mod.default ?? mod) as typeof LeafletTypes;
      leafletRef.current = L;

      const cur = latestPropsRef.current;
      const safeDriverLat = Number.isFinite(cur.driverLat) ? cur.driverLat : ADEGA_ORIGIN.lat;
      const safeDriverLng = Number.isFinite(cur.driverLng) ? cur.driverLng : ADEGA_ORIGIN.lng;
      const safeDestLat = Number.isFinite(cur.destLat) ? cur.destLat : safeDriverLat;
      const safeDestLng = Number.isFinite(cur.destLng) ? cur.destLng : safeDriverLng;

      const map = L.map(containerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([safeDriverLat, safeDriverLng], 15);

      const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      });

      let switchedToFallback = false;
      osmLayer.on("tileerror", () => {
        if (switchedToFallback || !mapRef.current) return;
        switchedToFallback = true;
        osmLayer.remove();
        L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19 },
        ).addTo(map);
      });

      osmLayer.addTo(map);

      // Pino permanente da Adega da Vila (aparece quando o motoboy já se distanciou da loja)
      const storeIcon = L.divIcon({
        className: "custom-store-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:30px;height:30px;background:linear-gradient(135deg,#f59e0b,#d97706);border:2px solid #ffffff;box-shadow:0 6px 16px rgba(245,158,11,0.45);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;">
              🏪
            </div>
          </div>
        `,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      // Ícone estilo Uber da Moto com halo pulsante (HTML 100% estático)
      const motoIcon = L.divIcon({
        className: "custom-driver-pin",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;width:50px;height:50px;background:rgba(16,185,129,0.34);border-radius:50%;animation:ping 2s cubic-bezier(0,0,0.2,1) infinite;"></div>
            <div style="width:40px;height:40px;background:linear-gradient(135deg,#10b981,#059669);border:2.5px solid #ffffff;box-shadow:0 8px 22px rgba(16,185,129,0.55);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:19px;">
              🛵
            </div>
          </div>
        `,
        iconSize: [50, 50],
        iconAnchor: [25, 25],
      });

      // Ícone da Casa/Destino do Cliente (HTML 100% estático)
      const destIcon = L.divIcon({
        className: "custom-dest-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:36px;height:36px;background:linear-gradient(135deg,#f59e0b,#ea580c);border:2.5px solid #ffffff;box-shadow:0 8px 20px rgba(234,88,12,0.5);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:16px;">
              🏠
            </div>
            <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid #ea580c;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [36, 43],
        iconAnchor: [18, 43],
      });

      const storeMarker = L.marker([ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng], {
        icon: storeIcon,
        zIndexOffset: 500,
        opacity: haversineMeters(safeDriverLat, safeDriverLng, ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng) > 45 ? 1 : 0,
      }).addTo(map);
      storeMarker.bindPopup(buildSafePopupNode("Adega da Vila (Saída)", ADEGA_ORIGIN.address));

      const driverMarker = L.marker([safeDriverLat, safeDriverLng], {
        icon: motoIcon,
        zIndexOffset: 1000,
      }).addTo(map);
      driverMarker.bindPopup(
        buildSafePopupNode(
          cur.isDriverAtStore ? "Adega da Vila • Motoboy" : cur.driverName,
          cur.isDriverAtStore
            ? "Saída da Adega da Vila (R. Agnaldo Roberto Zanre, 550)"
            : "A caminho da sua entrega!",
        ),
      );

      const destMarker = L.marker([safeDestLat, safeDestLng], {
        icon: destIcon,
        zIndexOffset: 900,
      }).addTo(map);
      destMarker.bindPopup(buildSafePopupNode("Seu Endereço", cur.destAddress));

      mapRef.current = map;
      storeMarkerRef.current = storeMarker;
      driverMarkerRef.current = driverMarker;
      destMarkerRef.current = destMarker;
      hasFittedRef.current = false;
      lastRoutedRef.current = null;

      invalidateTimer = window.setTimeout(() => {
        if (mapRef.current) mapRef.current.invalidateSize();
      }, 150);
      secondaryInvalidateTimer = window.setTimeout(() => {
        if (mapRef.current) mapRef.current.invalidateSize();
      }, 450);

      void drawRoute(
        L,
        map,
        safeDriverLat,
        safeDriverLng,
        safeDestLat,
        safeDestLng,
        initController.signal,
      );
    }).catch(() => {
      // ignora falha transitória ao carregar chunk do Leaflet
    });

    return () => {
      initController.abort();
      routeAbortRef.current?.abort();
      routeAbortRef.current = null;
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
      if (secondaryInvalidateTimer !== null) window.clearTimeout(secondaryInvalidateTimer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      leafletRef.current = null;
      storeMarkerRef.current = null;
      driverMarkerRef.current = null;
      destMarkerRef.current = null;
      routeHaloRef.current = null;
      routeLineRef.current = null;
      lastCoordsRef.current = null;
      lastRoutedRef.current = null;
      hasFittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const driverMarker = driverMarkerRef.current;
    const destMarker = destMarkerRef.current;
    if (!L || !map || !driverMarker || !destMarker) return;
    if (
      !Number.isFinite(driverLat) ||
      !Number.isFinite(driverLng) ||
      !Number.isFinite(destLat) ||
      !Number.isFinite(destLng)
    ) {
      return;
    }

    driverMarker.setLatLng([driverLat, driverLng]);
    destMarker.setLatLng([destLat, destLng]);
    if (storeMarkerRef.current) {
      const distFromStore = haversineMeters(driverLat, driverLng, ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng);
      storeMarkerRef.current.setOpacity(distFromStore > 45 ? 1 : 0);
    }

    const controller = new AbortController();
    void drawRoute(L, map, driverLat, driverLng, destLat, destLng, controller.signal);

    return () => {
      controller.abort();
    };
  }, [driverLat, driverLng, destLat, destLng]);

  useEffect(() => {
    if (driverMarkerRef.current) {
      driverMarkerRef.current.setPopupContent(
        buildSafePopupNode(
          isDriverAtStore ? "Adega da Vila • Motoboy" : driverName,
          isDriverAtStore
            ? "Saída da Adega da Vila (R. Agnaldo Roberto Zanre, 550)"
            : "A caminho da sua entrega!",
        ),
      );
    }
    if (destMarkerRef.current) {
      destMarkerRef.current.setPopupContent(buildSafePopupNode("Seu Endereço", destAddress));
    }
  }, [driverName, destAddress, isDriverAtStore]);

  return (
    <div
      className={`adega-uber-map relative overflow-hidden bg-[#0b0f17] ${
        borderless ? "h-full w-full" : "rounded-2xl border border-emerald-500/35 shadow-inner"
      }`}
    >
      <div ref={containerRef} className={`${heightClassName} w-full z-0`} />

      {/* Controles flutuantes estilo Uber (Zoom + Centralizar rota) */}
      <div className="absolute right-3 bottom-12 z-[400] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Aproximar mapa"
          className="grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-black/75 text-white shadow-lg backdrop-blur-md transition hover:border-primary/60 hover:bg-black/90 active:scale-95"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Afastar mapa"
          className="grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-black/75 text-white shadow-lg backdrop-blur-md transition hover:border-primary/60 hover:bg-black/90 active:scale-95"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={fitRouteView}
          aria-label="Centralizar rota no mapa"
          title="Centralizar rota (Adega → Destino)"
          className="grid h-11 w-11 place-items-center rounded-xl border border-emerald-400/40 bg-black/80 text-emerald-300 shadow-lg backdrop-blur-md transition hover:bg-emerald-500 hover:text-black active:scale-95"
        >
          <Crosshair className="h-4 w-4" />
        </button>
      </div>

      {/* Selo discreto no rodapé do mapa */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-[400] flex items-center justify-between rounded-xl border border-white/10 bg-black/75 px-3 py-1.5 text-[10px] font-bold text-foreground shadow-lg backdrop-blur-md">
        <span className="flex items-center gap-1.5 text-emerald-400">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          {isDriverAtStore
            ? "Motoboy na Adega da Vila → Seu endereço"
            : "Motoboy ao vivo pelas ruas"}
        </span>
        <span className="text-[9px] text-white/55">© OpenStreetMap</span>
      </div>
    </div>
  );
}
