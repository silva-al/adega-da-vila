import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as LeafletTypes from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  CheckCircle2,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Minus,
  Move,
  Plus,
  RotateCcw,
} from "lucide-react";
import { haversineMeters } from "@/lib/routeOrder";

interface AddressPinMapProps {
  lat: number;
  lng: number;
  /** Coordenada original geocodificada do endereço (usada como âncora visual de referência) */
  referenceLat?: number;
  referenceLng?: number;
  /** Rótulo curto do endereço (ex.: "Rua do Ancis, 182") para orientar o cliente no mapa */
  addressLabel?: string;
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

type MapStyleMode = "satellite" | "street";

interface UserLocationState {
  lat: number;
  lng: number;
  accuracy: number;
}

function formatDistanceLabel(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "";
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")}km`;
}

export default function AddressPinMap({
  lat,
  lng,
  referenceLat,
  referenceLng,
  addressLabel,
  requireConfirmation,
  checkpointReason,
  isVerified,
  verifiedSource,
  onConfirmPin,
}: AddressPinMapProps) {
  const [editing, setEditing] = useState(requireConfirmation && !isVerified);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number }>({ lat, lng });
  // No modo edição, inicia em Satélite (com nomes de ruas) para o cliente enxergar telhados, portões e esquinas
  const [mapStyle, setMapStyle] = useState<MapStyleMode>("satellite");
  const [userLocation, setUserLocation] = useState<UserLocationState | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const anchorLat = Number.isFinite(referenceLat) ? (referenceLat as number) : lat;
  const anchorLng = Number.isFinite(referenceLng) ? (referenceLng as number) : lng;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const passiveMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const anchorMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const guideLineRef = useRef<LeafletTypes.Polyline | null>(null);
  const userMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const userAccuracyRef = useRef<LeafletTypes.Circle | null>(null);
  const streetLayerRef = useRef<LeafletTypes.TileLayer | null>(null);
  const satelliteGroupRef = useRef<LeafletTypes.LayerGroup | null>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const watchIdRef = useRef<number | null>(null);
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

  // Limpa watchPosition ao sair do modo de edição ou desmontar
  const stopWatchingUser = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!editing) {
      stopWatchingUser();
      setLocationError(null);
    }
    return () => stopWatchingUser();
  }, [editing, stopWatchingUser]);

  const requestUserLocation = useCallback((centerOnFound: boolean) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      if (centerOnFound) {
        setLocationError("Seu navegador não suporta localização GPS.");
      }
      return;
    }

    if (centerOnFound) {
      setLocatingUser(true);
      setLocationError(null);
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc: UserLocationState = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.max(8, Math.min(pos.coords.accuracy || 25, 150)),
        };
        setUserLocation(nextLoc);
        setLocatingUser(false);
        setLocationError(null);

        if (centerOnFound && mapRef.current) {
          mapRef.current.flyTo([nextLoc.lat, nextLoc.lng], 19, { duration: 0.6 });
          setDraftCoords({ lat: nextLoc.lat, lng: nextLoc.lng });
        }

        // Mantém o ponto azul atualizado enquanto o cliente ajusta o pino
        if (watchIdRef.current === null && editingRef.current) {
          watchIdRef.current = navigator.geolocation.watchPosition(
            (watchPos) => {
              setUserLocation({
                lat: Number(watchPos.coords.latitude.toFixed(6)),
                lng: Number(watchPos.coords.longitude.toFixed(6)),
                accuracy: Math.max(8, Math.min(watchPos.coords.accuracy || 25, 150)),
              });
            },
            () => {
              // ignora erros intermitentes de atualização contínua
            },
            { enableHighAccuracy: true, maximumAge: 5_000, timeout: 10_000 },
          );
        }
      },
      (err) => {
        setLocatingUser(false);
        if (centerOnFound) {
          if (err.code === err.PERMISSION_DENIED) {
            setLocationError(
              "Permissão de GPS negada. Ative a localização para ver onde você está.",
            );
          } else {
            setLocationError("Não foi possível obter seu GPS agora. Arraste o mapa manualmente.");
          }
        }
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 15_000 },
    );
  }, []);

  // Se o cliente já concedeu permissão de GPS anteriormente, mostra o ponto azul automaticamente ao editar
  useEffect(() => {
    if (!editing || userLocation) return;
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((status) => {
        if (!cancelled && status.state === "granted") {
          requestUserLocation(false);
        }
      })
      .catch(() => {
        // browsers sem permissions API para geolocation
      });
    return () => {
      cancelled = true;
    };
  }, [editing, userLocation, requestUserLocation]);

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
        }).setView([lat, lng], editingRef.current ? 19 : 17);

        // Camada Mapa de Ruas (OSM com fallback Esri World Street)
        const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
        });
        let switchedToFallback = false;
        osmLayer.on("tileerror", () => {
          if (switchedToFallback || !mapRef.current) return;
          switchedToFallback = true;
          const isCurrentlyAdded = map.hasLayer(osmLayer);
          osmLayer.remove();
          const esriStreet = L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
            { maxZoom: 19 },
          );
          streetLayerRef.current = esriStreet;
          if (isCurrentlyAdded) {
            esriStreet.addTo(map);
          }
        });
        streetLayerRef.current = osmLayer;

        // Camada Satélite Híbrida (foto aérea + nomes de ruas e referências)
        const satelliteImagery = L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19 },
        );
        const satelliteRoads = L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19, opacity: 0.9 },
        );
        const satelliteLabels = L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19, opacity: 0.95 },
        );
        satelliteGroupRef.current = L.layerGroup([
          satelliteImagery,
          satelliteRoads,
          satelliteLabels,
        ]);

        // Pino passivo (quando não está editando)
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

        // Marcador âncora de referência do endereço geocodificado (visível no modo edição)
        const anchorIcon = L.divIcon({
          className: "adega-address-anchor-pin",
          html: `
            <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
              <div style="padding:2px 6px;border-radius:999px;background:rgba(6,78,59,0.92);border:1px solid rgba(52,211,153,0.75);color:#a7f3d0;font-size:9px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.45);margin-bottom:3px;">
                Endereço
              </div>
              <div style="width:14px;height:14px;border-radius:50%;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 0 0 4px rgba(16,185,129,0.35);"></div>
            </div>
          `,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });

        const anchorMarker = L.marker([anchorLat, anchorLng], {
          icon: anchorIcon,
          interactive: false,
          opacity: editingRef.current ? 1 : 0,
        }).addTo(map);

        const updateCenterDraft = () => {
          if (!editingRef.current) return;
          const center = map.getCenter();
          if (Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
            setDraftCoords({
              lat: Number(center.lat.toFixed(6)),
              lng: Number(center.lng.toFixed(6)),
            });
          }
        };

        map.on("move", updateCenterDraft);
        map.on("moveend", updateCenterDraft);

        mapRef.current = map;
        passiveMarkerRef.current = marker;
        anchorMarkerRef.current = anchorMarker;
      }

      const map = mapRef.current;
      const marker = passiveMarkerRef.current;
      const anchorMarker = anchorMarkerRef.current;
      if (!map) return;

      // Alterna camada ativa: no modo passivo usa mapa de ruas; no modo edição respeita Satélite/Mapa
      const desiredStyle: MapStyleMode = editing ? mapStyle : "street";
      const streetLayer = streetLayerRef.current;
      const satGroup = satelliteGroupRef.current;
      if (desiredStyle === "satellite") {
        if (streetLayer && map.hasLayer(streetLayer)) map.removeLayer(streetLayer);
        if (satGroup && !map.hasLayer(satGroup)) satGroup.addTo(map);
      } else {
        if (satGroup && map.hasLayer(satGroup)) map.removeLayer(satGroup);
        if (streetLayer && !map.hasLayer(streetLayer)) streetLayer.addTo(map);
      }

      if (editing) {
        map.dragging.enable();
        map.touchZoom.enable();
        map.doubleClickZoom.enable();
        marker?.setOpacity(0);
        anchorMarker?.setLatLng([anchorLat, anchorLng]);
        anchorMarker?.setOpacity(1);
      } else {
        map.dragging.disable();
        map.touchZoom.disable();
        map.doubleClickZoom.disable();
        marker?.setLatLng([lat, lng]);
        marker?.setOpacity(1);
        anchorMarker?.setOpacity(0);
      }

      map.setView([lat, lng], editing ? 19 : 17, { animate: false });
      invalidateTimer = window.setTimeout(() => {
        mapRef.current?.invalidateSize();
      }, 80);
    };

    void setupMap();

    return () => {
      cancelled = true;
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
    };
  }, [lat, lng, anchorLat, anchorLng, editing, mapStyle]);

  // Atualiza linha tracejada ligando o endereço estimado ao pino atual durante o ajuste
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    const movedMeters = haversineMeters(anchorLat, anchorLng, draftCoords.lat, draftCoords.lng);
    if (editing && movedMeters >= 5) {
      const latLngs: [number, number][] = [
        [anchorLat, anchorLng],
        [draftCoords.lat, draftCoords.lng],
      ];
      if (!guideLineRef.current) {
        guideLineRef.current = L.polyline(latLngs, {
          color: "#fbbf24",
          weight: 2.5,
          opacity: 0.9,
          dashArray: "5, 6",
        }).addTo(map);
      } else {
        guideLineRef.current.setLatLngs(latLngs);
        if (!map.hasLayer(guideLineRef.current)) {
          guideLineRef.current.addTo(map);
        }
      }
    } else if (guideLineRef.current && map.hasLayer(guideLineRef.current)) {
      map.removeLayer(guideLineRef.current);
    }
  }, [editing, anchorLat, anchorLng, draftCoords.lat, draftCoords.lng]);

  // Renderiza e atualiza o ponto azul de GPS ("Você está aqui") + círculo de precisão
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (!userLocation || !editing) {
      if (userMarkerRef.current && map.hasLayer(userMarkerRef.current)) {
        map.removeLayer(userMarkerRef.current);
      }
      if (userAccuracyRef.current && map.hasLayer(userAccuracyRef.current)) {
        map.removeLayer(userAccuracyRef.current);
      }
      return;
    }

    if (!userAccuracyRef.current) {
      userAccuracyRef.current = L.circle([userLocation.lat, userLocation.lng], {
        radius: userLocation.accuracy,
        color: "#3b82f6",
        weight: 1.5,
        fillColor: "#3b82f6",
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(map);
    } else {
      userAccuracyRef.current.setLatLng([userLocation.lat, userLocation.lng]);
      userAccuracyRef.current.setRadius(userLocation.accuracy);
      if (!map.hasLayer(userAccuracyRef.current)) {
        userAccuracyRef.current.addTo(map);
      }
    }

    if (!userMarkerRef.current) {
      const gpsIcon = L.divIcon({
        className: "adega-user-gps-dot",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
            <div style="padding:2px 6px;border-radius:999px;background:rgba(30,64,175,0.92);border:1px solid rgba(147,197,253,0.85);color:#eff6ff;font-size:9px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.45);margin-bottom:3px;">
              Você está aqui
            </div>
            <div style="width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 5px rgba(59,130,246,0.38);"></div>
          </div>
        `,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
        icon: gpsIcon,
        interactive: false,
        zIndexOffset: 500,
      }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lng]);
      if (!map.hasLayer(userMarkerRef.current)) {
        userMarkerRef.current.addTo(map);
      }
    }
  }, [userLocation, editing]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      passiveMarkerRef.current = null;
      anchorMarkerRef.current = null;
      guideLineRef.current = null;
      userMarkerRef.current = null;
      userAccuracyRef.current = null;
      streetLayerRef.current = null;
      satelliteGroupRef.current = null;
    };
  }, []);

  const distanceFromAnchor = useMemo(
    () => Math.round(haversineMeters(anchorLat, anchorLng, draftCoords.lat, draftCoords.lng)),
    [anchorLat, anchorLng, draftCoords.lat, draftCoords.lng],
  );

  const distanceFromUser = useMemo(() => {
    if (!userLocation) return null;
    return Math.round(
      haversineMeters(userLocation.lat, userLocation.lng, draftCoords.lat, draftCoords.lng),
    );
  }, [userLocation, draftCoords.lat, draftCoords.lng]);

  const handleConfirm = () => {
    const center = mapRef.current?.getCenter();
    const finalCoords =
      center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
        ? { lat: Number(center.lat.toFixed(6)), lng: Number(center.lng.toFixed(6)) }
        : draftCoords;
    onConfirmPin(finalCoords);
    setEditing(false);
  };

  const handleResetToAnchor = () => {
    mapRef.current?.flyTo([anchorLat, anchorLng], 19, { duration: 0.45 });
    setDraftCoords({ lat: anchorLat, lng: anchorLng });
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
              <span className="truncate font-bold text-amber-200">Confirme o pino na entrada</span>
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

      {/* Barra de referência contextual no modo de ajuste */}
      {editing && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 bg-black/40 px-3 py-1.5 text-[10px]">
          <div className="flex min-w-0 items-center gap-1.5 text-white/90">
            <span className="h-2 w-2 shrink-0 rounded-full bg-orange-500 ring-2 ring-white/80" />
            <span className="truncate font-semibold">
              {addressLabel ? `Destino: ${addressLabel}` : "Pino laranja = ponto de entrega"}
            </span>
          </div>
          {distanceFromUser !== null ? (
            <span className="shrink-0 rounded-full bg-blue-500/20 px-2 py-0.5 font-bold text-blue-200">
              {distanceFromUser <= 15
                ? "Na sua localização"
                : `Você está a ${formatDistanceLabel(distanceFromUser)}`}
            </span>
          ) : distanceFromAnchor >= 5 ? (
            <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 font-bold text-amber-200">
              Movido {formatDistanceLabel(distanceFromAnchor)}
            </span>
          ) : null}
        </div>
      )}

      {/* Área do mapa */}
      <div className={`relative w-full ${editing ? "h-72" : "h-28"}`}>
        <div ref={containerRef} className="h-full w-full" />

        {/* Alternador Satélite / Mapa no canto superior esquerdo */}
        {editing && (
          <div className="absolute top-2.5 left-2.5 z-[400] flex items-center overflow-hidden rounded-lg border border-white/20 bg-black/75 p-0.5 text-[10px] font-bold shadow-lg backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setMapStyle("satellite")}
              className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${
                mapStyle === "satellite"
                  ? "bg-amber-500 text-black"
                  : "text-white/80 hover:text-white"
              }`}
            >
              <Layers className="h-3 w-3" />
              Satélite
            </button>
            <button
              type="button"
              onClick={() => setMapStyle("street")}
              className={`rounded-md px-2 py-1 transition ${
                mapStyle === "street" ? "bg-amber-500 text-black" : "text-white/80 hover:text-white"
              }`}
            >
              Mapa
            </button>
          </div>
        )}

        {/* Botão "Onde estou" (GPS) no canto superior direito */}
        {editing && (
          <div className="absolute top-2.5 right-2.5 z-[400] flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={() => requestUserLocation(true)}
              disabled={locatingUser}
              className="flex items-center gap-1.5 rounded-lg border border-blue-400/50 bg-blue-600/90 px-2.5 py-1.5 text-[10px] font-extrabold text-white shadow-lg backdrop-blur-sm transition hover:bg-blue-500 disabled:opacity-70"
            >
              {locatingUser ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              {locatingUser ? "Buscando GPS..." : "Onde estou"}
            </button>

            {distanceFromAnchor >= 8 && (
              <button
                type="button"
                onClick={handleResetToAnchor}
                className="flex items-center gap-1 rounded-lg border border-white/20 bg-black/75 px-2 py-1 text-[10px] font-bold text-emerald-200 shadow backdrop-blur-sm transition hover:bg-black/90"
              >
                <RotateCcw className="h-3 w-3" />
                Voltar ao endereço
              </button>
            )}
          </div>
        )}

        {/* Pino fixo central estilo Mercado Livre / iFood no modo interativo */}
        {editing && (
          <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center">
            <div className="-translate-y-4 flex flex-col items-center">
              <div className="rounded-full bg-black/85 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 shadow-lg backdrop-blur-sm">
                Posicione o pino na sua porta
              </div>
              <div className="mt-1 grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-gradient-to-br from-amber-500 to-orange-600 text-base shadow-xl">
                📍
              </div>
              <div className="h-2.5 w-2.5 -translate-y-1 rotate-45 bg-orange-600 shadow" />
              <div className="h-1.5 w-3 rounded-full bg-black/55 blur-[1px]" />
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
              className="grid h-7 w-7 place-items-center rounded-lg border border-white/20 bg-black/80 text-white backdrop-blur-sm hover:bg-black/95"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="Diminuir zoom"
              className="grid h-7 w-7 place-items-center rounded-lg border border-white/20 bg-black/80 text-white backdrop-blur-sm hover:bg-black/95"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Legenda discreta no canto inferior esquerdo durante edição */}
        {editing && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] flex flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-black/75 px-2 py-1 text-[9px] font-semibold text-white/90 backdrop-blur-sm">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-400 ring-1 ring-white" />
              Endereço
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-blue-500 ring-1 ring-white" />
              Você
            </span>
          </div>
        )}
      </div>

      {editing && locationError && (
        <p className="border-t border-red-400/20 bg-red-500/10 px-3 py-1.5 text-[10px] text-red-200">
          {locationError}
        </p>
      )}

      {/* Rodapé de confirmação no modo interativo */}
      {editing && (
        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/35 px-3 py-2">
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Move className="h-3 w-3 shrink-0 text-primary" />
            Arraste o mapa ou toque em &quot;Onde estou&quot;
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
