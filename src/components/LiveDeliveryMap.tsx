import { useEffect, useRef } from "react";
import L from "leaflet";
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
  const mapRef = useRef<L.Map | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routeHaloRef = useRef<L.Polyline | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const lastRoutedRef = useRef<{
    dLat: number;
    dLng: number;
    tLat: number;
    tLng: number;
  } | null>(null);
  const hasFittedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([driverLat, driverLng], 15);

      const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      });

      let switchedToFallback = false;
      osmLayer.on("tileerror", () => {
        if (switchedToFallback || !mapRef.current) return;
        switchedToFallback = true;
        L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19 },
        ).addTo(map);
      });

      osmLayer.addTo(map);

      // Ícone estilo Uber da Moto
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

      // Ícone da Casa/Destino do Cliente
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

      const driverMarker = L.marker([driverLat, driverLng], {
        icon: motoIcon,
        zIndexOffset: 1000,
      }).addTo(map);
      driverMarker.bindPopup(`<b>${driverName}</b><br>A caminho da sua entrega!`);

      const destMarker = L.marker([destLat, destLng], {
        icon: destIcon,
      }).addTo(map);
      destMarker.bindPopup(`<b>Destino</b><br>${destAddress}`);

      mapRef.current = map;
      driverMarkerRef.current = driverMarker;
      destMarkerRef.current = destMarker;
      hasFittedRef.current = false;
      lastRoutedRef.current = null;
      window.setTimeout(() => map.invalidateSize(), 150);
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      routeHaloRef.current = null;
      routeLineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const driverMarker = driverMarkerRef.current;
    const destMarker = destMarkerRef.current;
    if (!map || !driverMarker || !destMarker) return;

    driverMarker.setLatLng([driverLat, driverLng]);
    destMarker.setLatLng([destLat, destLng]);

    const prev = lastRoutedRef.current;
    const movedEnough =
      !prev ||
      haversineMeters(prev.dLat, prev.dLng, driverLat, driverLng) >= 25 ||
      haversineMeters(prev.tLat, prev.tLng, destLat, destLng) >= 25;

    if (!movedEnough) return;
    lastRoutedRef.current = { dLat: driverLat, dLng: driverLng, tLat: destLat, tLng: destLng };

    const applyPolyline = (coords: [number, number][], dashed = false) => {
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

    let cancelled = false;
    const fetchRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${driverLng},${driverLat};${destLng},${destLat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Rota indisponível");
        const data = await res.json();
        if (cancelled) return;

        const geometryCoords = data.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(geometryCoords) && geometryCoords.length > 0) {
          const coords = geometryCoords.map(
            (c: [number, number]) => [c[1], c[0]] as [number, number],
          );
          applyPolyline(coords, false);
          return;
        }
        throw new Error("Sem geometria");
      } catch {
        if (cancelled) return;
        applyPolyline(
          [
            [driverLat, driverLng],
            [destLat, destLng],
          ],
          true,
        );
      }
    };

    void fetchRoute();

    return () => {
      cancelled = true;
    };
  }, [driverLat, driverLng, destLat, destLng]);

  return (
    <div className="adega-uber-map relative overflow-hidden rounded-2xl border border-emerald-500/35 bg-[#0f172a] shadow-inner">
      <style>{`
        .adega-uber-map .leaflet-tile-pane {
          filter: invert(100%) hue-rotate(180deg) brightness(92%) contrast(94%) saturate(75%);
        }
      `}</style>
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
