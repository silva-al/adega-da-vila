import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface LiveDeliveryMapProps {
  driverLat: number;
  driverLng: number;
  destLat: number;
  destLng: number;
  driverName?: string;
  destAddress?: string;
}

export default function LiveDeliveryMap({
  driverLat,
  driverLng,
  destLat,
  destLng,
  driverName = "Motoboy",
  destAddress = "Seu Endereço",
}: LiveDeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Inicializa o mapa Leaflet
    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([driverLat, driverLng], 15);

      // Camada de mapa limpa e moderna (CartoDB Positron / dark ou street amigável)
      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        {
          maxZoom: 19,
          subdomains: "abcd",
        },
      ).addTo(map);

      // Ícone estilo Uber da Moto
      const motoIcon = L.divIcon({
        className: "custom-driver-pin",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;width:38px;height:38px;background:rgba(16,185,129,0.3);border-radius:50%;animation:ping 2s cubic-bezier(0,0,0.2,1) infinite;"></div>
            <div style="width:34px;height:34px;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.35);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#000000;font-size:16px;">
              🛵
            </div>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      // Ícone da Casa/Destino do Cliente
      const destIcon = L.divIcon({
        className: "custom-dest-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:30px;height:30px;background:#ef4444;border:2px solid #ffffff;box-shadow:0 4px 10px rgba(0,0,0,0.3);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:14px;">
              🏠
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #ef4444;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [30, 36],
        iconAnchor: [15, 36],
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
    }

    return () => {
      // unmount
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Atualiza posições, rota traçada pelas ruas (OSRM) e enquadramento
  useEffect(() => {
    const map = mapRef.current;
    const driverMarker = driverMarkerRef.current;
    const destMarker = destMarkerRef.current;
    if (!map || !driverMarker || !destMarker) return;

    // Atualiza marcadores
    driverMarker.setLatLng([driverLat, driverLng]);
    destMarker.setLatLng([destLat, destLng]);

    // Busca rota real pelas ruas via OSRM (Open Source Routing Machine)
    let cancelled = false;
    const fetchRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${driverLng},${driverLat};${destLng},${destLat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Rota indisponível");
        const data = await res.json();
        if (cancelled) return;

        if (data.routes && data.routes[0]?.geometry?.coordinates) {
          const coords = data.routes[0].geometry.coordinates.map(
            (c: [number, number]) => [c[1], c[0]] as [number, number],
          );

          if (polylineRef.current) {
            polylineRef.current.setLatLngs(coords);
          } else {
            // Linha estilo Uber (verde viva com borda escura)
            const polyline = L.polyline(coords, {
              color: "#10b981",
              weight: 5,
              opacity: 0.95,
              lineCap: "round",
              lineJoin: "round",
            }).addTo(map);
            polylineRef.current = polyline;
          }

          // Ajusta zoom e enquadramento para mostrar motoboy e casa
          const bounds = L.latLngBounds(coords);
          map.fitBounds(bounds, { padding: [35, 35], maxZoom: 17 });
          return;
        }
      } catch {
        // Fallback: se o serviço OSRM demorar, traça linha direta
        if (cancelled) return;
        const straight = [
          [driverLat, driverLng] as [number, number],
          [destLat, destLng] as [number, number],
        ];
        if (polylineRef.current) {
          polylineRef.current.setLatLngs(straight);
        } else {
          polylineRef.current = L.polyline(straight, {
            color: "#10b981",
            weight: 4,
            dashArray: "6, 8",
            opacity: 0.8,
          }).addTo(map);
        }
        map.fitBounds(straight, { padding: [30, 30] });
      }
    };

    void fetchRoute();

    return () => {
      cancelled = true;
    };
  }, [driverLat, driverLng, destLat, destLng]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-card shadow-inner">
      <div ref={containerRef} className="h-56 w-full z-0" />
      <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between rounded-xl bg-card/90 px-2.5 py-1 text-[10px] font-bold text-foreground shadow-sm backdrop-blur-sm">
        <span className="flex items-center gap-1 text-emerald-400">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Traçado de rota ao vivo
        </span>
        <span className="text-muted-foreground">Estilo Uber</span>
      </div>
    </div>
  );
}

