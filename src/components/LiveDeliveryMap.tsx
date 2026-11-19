import { useEffect, useRef } from "react";
import type * as LeafletTypes from "leaflet";
import "leaflet/dist/leaflet.css";
import { haversineMeters } from "@/lib/routeOrder";

interface LiveDeliveryMapProps {
  driverLat: number;
  driverLng: number;
  destLat: number;
  destLng: number;
  driverName?: string;
  destAddress?: string;
  heightClassName?: string;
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
  heightClassName = "h-56",
}: LiveDeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const driverMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const destMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const routeHaloRef = useRef<LeafletTypes.Polyline | null>(null);
  const routeLineRef = useRef<LeafletTypes.Polyline | null>(null);
  const lastRoutedRef = useRef<{
    dLat: number;
    dLng: number;
    tLat: number;
    tLng: number;
  } | null>(null);
  const hasFittedRef = useRef(false);
  const latestPropsRef = useRef({ driverLat, driverLng, destLat, destLng, driverName, destAddress });
  latestPropsRef.current = { driverLat, driverLng, destLat, destLng, driverName, destAddress };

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
    const movedEnough =
      !prev ||
      haversineMeters(prev.dLat, prev.dLng, dLat, dLng) >= 25 ||
      haversineMeters(prev.tLat, prev.tLng, tLat, tLng) >= 25;

    if (!movedEnough) return;

    const applyPolyline = (coords: [number, number][], dashed = false) => {
      if (signal.aborted || !mapRef.current) return;
      if (routeHaloRef.current) {
        routeHaloRef.current.setLatLngs(coords);
      } else {
        routeHaloRef.current = L.polyline(coords, {
          color: "#064e3b",
          weight: dashed ? 6 : 9,
          opacity: 0.55,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(map);
      }

      if (routeLineRef.current) {
        routeLineRef.current.setLatLngs(coords);
        routeLineRef.current.setStyle({ dashArray: dashed ? "6, 8" : undefined });
      } else {
        routeLineRef.current = L.polyline(coords, {
          color: "#34d399",
          weight: 4.5,
          opacity: 1,
          dashArray: dashed ? "6, 8" : undefined,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(map);
      }

      if (!hasFittedRef.current) {
        hasFittedRef.current = true;
        map.fitBounds(L.latLngBounds(coords), { padding: [36, 36], maxZoom: 17 });
      }
    };

    const timeoutController = new AbortController();
    const onParentAbort = () => timeoutController.abort();
    signal.addEventListener("abort", onParentAbort, { once: true });
    const timer = window.setTimeout(() => timeoutController.abort(), 8_000);

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${dLng},${dLat};${tLng},${tLat}?overview=full&geometries=geojson`;
      const res = await fetch(url, { signal: timeoutController.signal });
      if (!res.ok) throw new Error("Rota indisponível");
      const data = await res.json();
      if (signal.aborted) return;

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
      if (signal.aborted) return;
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
    }
  };

  useEffect(() => {
    if (typeof window === "undefined" || !containerRef.current) return;
    const initController = new AbortController();
    let invalidateTimer: number | null = null;

    void import("leaflet").then((mod) => {
      if (initController.signal.aborted || !containerRef.current || mapRef.current) return;
      const L = (mod.default ?? mod) as typeof LeafletTypes;
      leafletRef.current = L;

      const cur = latestPropsRef.current;
      const safeDriverLat = Number.isFinite(cur.driverLat) ? cur.driverLat : -22.87269;
      const safeDriverLng = Number.isFinite(cur.driverLng) ? cur.driverLng : -47.21411;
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

      // Ícone estilo Uber da Moto (HTML 100% estático)
      const motoIcon = L.divIcon({
        className: "custom-driver-pin",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;width:42px;height:42px;background:rgba(16,185,129,0.32);border-radius:50%;animation:ping 2s cubic-bezier(0,0,0.2,1) infinite;"></div>
            <div style="width:36px;height:36px;background:linear-gradient(135deg,#10b981,#059669);border:2.5px solid #ffffff;box-shadow:0 6px 16px rgba(0,0,0,0.45);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;">
              🛵
            </div>
          </div>
        `,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });

      // Ícone da Casa/Destino do Cliente (HTML 100% estático)
      const destIcon = L.divIcon({
        className: "custom-dest-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:32px;height:32px;background:#ef4444;border:2.5px solid #ffffff;box-shadow:0 6px 14px rgba(0,0,0,0.45);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:15px;">
              🏠
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #ef4444;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [32, 38],
        iconAnchor: [16, 38],
      });

      const driverMarker = L.marker([safeDriverLat, safeDriverLng], {
        icon: motoIcon,
        zIndexOffset: 1000,
      }).addTo(map);
      driverMarker.bindPopup(buildSafePopupNode(cur.driverName, "A caminho da sua entrega!"));

      const destMarker = L.marker([safeDestLat, safeDestLng], {
        icon: destIcon,
      }).addTo(map);
      destMarker.bindPopup(buildSafePopupNode("Destino", cur.destAddress));

      mapRef.current = map;
      driverMarkerRef.current = driverMarker;
      destMarkerRef.current = destMarker;
      hasFittedRef.current = false;
      lastRoutedRef.current = null;
      invalidateTimer = window.setTimeout(() => {
        if (mapRef.current) mapRef.current.invalidateSize();
      }, 150);

      void drawRoute(
        L,
        map,
        safeDriverLat,
        safeDriverLng,
        safeDestLat,
        safeDestLng,
        initController.signal,
      );
    });

    return () => {
      initController.abort();
      if (invalidateTimer !== null) {
        window.clearTimeout(invalidateTimer);
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      driverMarkerRef.current = null;
      destMarkerRef.current = null;
      routeHaloRef.current = null;
      routeLineRef.current = null;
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

    const controller = new AbortController();
    void drawRoute(L, map, driverLat, driverLng, destLat, destLng, controller.signal);

    return () => {
      controller.abort();
    };
  }, [driverLat, driverLng, destLat, destLng]);

  useEffect(() => {
    if (driverMarkerRef.current) {
      driverMarkerRef.current.setPopupContent(
        buildSafePopupNode(driverName, "A caminho da sua entrega!"),
      );
    }
    if (destMarkerRef.current) {
      destMarkerRef.current.setPopupContent(buildSafePopupNode("Destino", destAddress));
    }
  }, [driverName, destAddress]);

  return (
    <div className="adega-uber-map relative overflow-hidden rounded-2xl border border-emerald-500/35 bg-[#0f172a] shadow-inner">
      <div ref={containerRef} className={`${heightClassName} w-full z-0`} />
      <div className="pointer-events-none absolute right-2 bottom-2 left-2 flex items-center justify-between rounded-xl border border-white/10 bg-black/75 px-2.5 py-1 text-[10px] font-bold text-foreground shadow-sm backdrop-blur-md">
        <span className="flex items-center gap-1.5 text-emerald-400">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Rota pelas ruas ao vivo
        </span>
        <span className="text-[9px] text-muted-foreground">© OpenStreetMap</span>
      </div>
    </div>
  );
}
