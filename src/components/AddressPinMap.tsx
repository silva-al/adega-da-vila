import { useEffect, useRef, useState } from "react";
import type * as LeafletTypes from "leaflet";
import "leaflet/dist/leaflet.css";
import { CheckCircle2, MapPin, Minus, Move, Plus } from "lucide-react";

interface AddressPinMapProps {
  lat: number;
  lng: number;
  /** Quando true, abre direto no modo interativo exigindo confirmação do cliente */
  requireConfirmation: boolean;
  /** Motivo exibido quando o checkpoint é obrigatório */
  checkpointReason?: string | null;
  /** true quando o pino já foi confirmado manualmente ou por entrega anterior */
  isVerified: boolean;
  /** Origem da verificação (ex.: "delivered" mostra "Endereço já entregue antes") */
  verifiedSource?: "manual" | "delivered" | null;
  /** Dispara quando o cliente confirma o pino ajustado no mapa */
  onConfirmPin: (coords: { lat: number; lng: number }) => void;
}

export default function AddressPinMap({
  lat,
  lng,
  requireConfirmation,
  checkpointReason,
  isVerified,
  verifiedSource,
  onConfirmPin,
}: AddressPinMapProps) {
  const [editing, setEditing] = useState(requireConfirmation && !isVerified);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number }>({ lat, lng });

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const passiveMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const editingRef = useRef(editing);
  editingRef.current = editing;

  // Abre automaticamente em modo interativo quando um endereço ambíguo ainda não foi confirmado
  useEffect(() => {
    if (requireConfirmation && !isVerified) {
      setEditing(true);
    } else if (!requireConfirmation) {
      setEditing(false);
    }
  }, [requireConfirmation, isVerified]);

  // Mantém rascunho sincronizado quando a coordenada base muda (novo CEP/número)
  useEffect(() => {
    setDraftCoords({ lat, lng });
  }, [lat, lng]);

  // Inicializa e atualiza o mapa Leaflet
  useEffect(() => {
    if (typeof window === "undefined" || !containerRef.current) return;
    let cancelled = false;
    let invalidateTimer: number | null = null;

    const setupMap = async () => {
      if (!leafletRef.current) {
        const mod = await import("leaflet");
        if (cancelled) return;
        leafletRef.current = (mod.default ?? mod) as typeof LeafletTypes;
      }
      const L = leafletRef.current;
      if (cancelled || !containerRef.current || !L) return;

      if (!mapRef.current) {
        const map = L.map(containerRef.current, {
          zoomControl: false,
          attributionControl: false,
          dragging: editingRef.current,
          scrollWheelZoom: false,
          doubleClickZoom: editingRef.current,
          touchZoom: editingRef.current,
          boxZoom: false,
          keyboard: false,
        }).setView([lat, lng], editingRef.current ? 18 : 17);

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

        const pinIcon = L.divIcon({
          className: "adega-address-passive-pin",
          html: `
            <div style="display:flex;flex-direction:column;align-items:center;">
              <div style="width:32px;height:32px;background:linear-gradient(135deg,#f59e0b,#ea580c);border:2.5px solid #ffffff;box-shadow:0 6px 16px rgba(234,88,12,0.55);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;">
                📍
              </div>
              <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #ea580c;margin-top:-1px;"></div>
            </div>
          `,
          iconSize: [32, 38],
          iconAnchor: [16, 38],
        });

        const marker = L.marker([lat, lng], {
          icon: pinIcon,
          interactive: false,
          opacity: editingRef.current ? 0 : 1,
        }).addTo(map);

        map.on("moveend", () => {
          if (!editingRef.current) return;
          const center = map.getCenter();
          if (Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
            setDraftCoords({
              lat: Number(center.lat.toFixed(6)),
              lng: Number(center.lng.toFixed(6)),
            });
          }
        });

        mapRef.current = map;
        passiveMarkerRef.current = marker;
      }

      const map = mapRef.current;
      const marker = passiveMarkerRef.current;
      if (!map) return;

      if (editing) {
        map.dragging.enable();
        map.touchZoom.enable();
        map.doubleClickZoom.enable();
        marker?.setOpacity(0);
      } else {
        map.dragging.disable();
        map.touchZoom.disable();
        map.doubleClickZoom.disable();
        marker?.setLatLng([lat, lng]);
        marker?.setOpacity(1);
      }

      map.setView([lat, lng], editing ? 18 : 17, { animate: false });
      invalidateTimer = window.setTimeout(() => {
        mapRef.current?.invalidateSize();
      }, 80);
    };

    void setupMap();

    return () => {
      cancelled = true;
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
    };
  }, [lat, lng, editing]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      passiveMarkerRef.current = null;
    };
  }, []);

  const handleConfirm = () => {
    const center = mapRef.current?.getCenter();
    const finalCoords =
      center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
        ? { lat: Number(center.lat.toFixed(6)), lng: Number(center.lng.toFixed(6)) }
        : draftCoords;
    onConfirmPin(finalCoords);
    setEditing(false);
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition ${
        requireConfirmation && !isVerified
          ? "border-amber-400/60 bg-amber-500/10"
          : "border-white/12 bg-white/[0.03]"
      }`}
    >
      {/* Header compacto */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5">
          {requireConfirmation && !isVerified ? (
            <>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="truncate font-bold text-amber-200">
                Confirme o pino na entrada
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate font-semibold text-emerald-200">
                {verifiedSource === "delivered"
                  ? "Endereço já validado em entrega anterior"
                  : isVerified
                    ? "Pino confirmado no mapa"
                    : "Localização exata encontrada"}
              </span>
            </>
          )}
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-foreground transition hover:border-primary/50 hover:bg-primary/15 hover:text-primary"
          >
            Ajustar pino
          </button>
        )}
      </div>

      {requireConfirmation && !isVerified && checkpointReason && (
        <p className="border-t border-amber-400/20 bg-amber-500/10 px-3 py-1.5 text-[10px] leading-snug text-amber-100/95">
          {checkpointReason}
        </p>
      )}

      {/* Área do mapa */}
      <div className={`relative w-full ${editing ? "h-52" : "h-28"}`}>
        <div ref={containerRef} className="h-full w-full" />

        {/* Pino fixo central estilo Mercado Livre / iFood no modo interativo */}
        {editing && (
          <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center">
            <div className="-translate-y-4 flex flex-col items-center">
              <div className="rounded-full bg-black/80 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 shadow-lg backdrop-blur-sm">
                Arraste o mapa até a porta
              </div>
              <div className="mt-1 grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-gradient-to-br from-amber-500 to-orange-600 text-base shadow-xl">
                📍
              </div>
              <div className="h-2.5 w-2.5 -translate-y-1 rotate-45 bg-orange-600 shadow" />
              <div className="h-1.5 w-3 rounded-full bg-black/45 blur-[1px]" />
            </div>
          </div>
        )}

        {/* Controles de zoom no modo interativo */}
        {editing && (
          <div className="absolute right-2.5 bottom-2.5 z-[400] flex flex-col gap-1">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label="Aumentar zoom"
              className="grid h-7 w-7 place-items-center rounded-lg border border-white/15 bg-black/75 text-white backdrop-blur-sm hover:bg-black/90"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="Diminuir zoom"
              className="grid h-7 w-7 place-items-center rounded-lg border border-white/15 bg-black/75 text-white backdrop-blur-sm hover:bg-black/90"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Rodapé de confirmação no modo interativo */}
      {editing && (
        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/30 px-3 py-2">
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Move className="h-3 w-3 shrink-0 text-primary" />
            Mova o mapa para posicionar o pino
          </span>
          <div className="flex items-center gap-1.5">
            {(!requireConfirmation || isVerified) && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground hover:text-foreground"
              >
                Cancelar
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirm}
              className="adega-btn-primary rounded-lg px-3 py-1.5 text-[11px] font-extrabold"
            >
              Confirmar ponto
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
