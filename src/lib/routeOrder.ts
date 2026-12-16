import type { Pedido } from "@/lib/store";

export interface GeocodedOrderCoord {
  lat: number;
  lng: number;
  exact?: boolean;
  streetSpanMeters?: number;
}

export type CoordsMap = Record<string, GeocodedOrderCoord>;

export const ADEGA_ORIGIN = {
  // Ponto exato da fachada de esquina da Adega da Vila na R. Agnaldo Roberto Zanre
  // (~16,5m acima da esquina com a R. Benedito Gomes da Silva, abaixo da Dona Rose Refeições)
  lat: -22.87269,
  lng: -47.21411,
  address: "R. Agnaldo Roberto Zanre, 550 - Parque Sao Miguel, Hortolândia - SP, 13184-662",
};

const MAJOR_ROAD_PREFIX_RE = /^(?:av\.?|avenida|rod\.?|rodovia|estrada|est\.?|marginal|via)\b/i;

/**
 * Coordenadas exatas da loja para origin/destination no Google Maps, evitando que
 * a interpolação textual do número 550 jogue o pino mais acima no quarteirão.
 */
export function getAdegaOriginParam(): string {
  return `${ADEGA_ORIGIN.lat.toFixed(6)},${ADEGA_ORIGIN.lng.toFixed(6)}`;
}

export function isAdegaFallbackCoords(lat: number, lng: number, address?: string): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return true;
  const distToAdega = haversineMeters(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, lat, lng);
  if (distToAdega > 35) return false;
  const normAddr = (address ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  // Se o endereço é em outro número da mesma rua (ex.: nº 120 != 550), ainda é fallback da loja!
  return !/\bagnaldo roberto zanre\b[^•]*\b550\b/i.test(normAddr);
}

export function stripComplementForMaps(address: string): string {
  return address
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/,\s*(?:n[º°o]?|num\.?|número)\s*(\d+[A-Za-z]?)\b/gi, ", $1")
    .replace(
      /\s*[-–,]\s*(?:apto\.?|apartamento|bloco|bl\.?|fundos|sobrado|kitnet|sala|loja|andar)\b[^•,]*/gi,
      "",
    )
    // Remove "Casa 2" / "Casa B" apenas quando acompanhado de número/letra curta (evita apagar bairros como "Jardim Casa Branca")
    .replace(/\s*[-–,]\s*casa\s+(?:\d+[A-Za-z]?|[A-Za-z])(?=\s*(?:[,•]|$))/gi, "")
    .replace(/\s*•\s*/g, ", ")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*,+/g, ",")
    .replace(/^,\s*|,\s*$/g, "")
    .trim();
}

export function getMapsTextDestination(order: Pedido): string {
  const rawAddr = order.cliente.endereco?.trim();
  if (rawAddr && rawAddr.includes("•")) {
    // Formato do app: "Rua X, 182 (Casa B) • Bairro - Cidade/UF • CEP 00000-000"
    // Convertido para o padrão do Google: "Rua X, 182 - Bairro, Cidade - UF, 00000-000"
    const parts = rawAddr
      .split("•")
      .map((p) => p.trim())
      .filter(Boolean);
    const street = stripComplementForMaps(parts[0] ?? "");
    let bairro = "";
    let cidadeUf = "";
    let cep = "";
    for (const part of parts.slice(1)) {
      const cepMatch = part.match(/\d{5}-?\d{3}/);
      if (/^CEP\b/i.test(part) && cepMatch) {
        cep = cepMatch[0];
        continue;
      }
      const [b, c] = part.split(/\s+-\s+/);
      if (c) {
        bairro = b?.trim() ?? "";
        cidadeUf = c.trim().replace(/\s*\/\s*/, " - ");
      } else {
        cidadeUf = part.replace(/\s*\/\s*/, " - ");
      }
    }
    const formatted = [bairro ? `${street} - ${bairro}` : street, cidadeUf, cep]
      .filter(Boolean)
      .join(", ");
    if (formatted) return formatted;
  }
  const cleanAddr = rawAddr ? stripComplementForMaps(rawAddr) : "";
  if (cleanAddr && !cleanAddr.includes("Entrega Expressa")) {
    return cleanAddr;
  }
  if (
    Number.isFinite(order.cliente.lat) &&
    Number.isFinite(order.cliente.lng) &&
    !isAdegaFallbackCoords(order.cliente.lat, order.cliente.lng, rawAddr)
  ) {
    return `${order.cliente.lat.toFixed(6)},${order.cliente.lng.toFixed(6)}`;
  }
  return cleanAddr;
}

function formatCoordParam(lat: number, lng: number): string {
  return `${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Escolhe o destino mais confiável para o Google Maps:
 * - Usa coordenadas exatas (lat,lng) quando há GPS preciso do cliente validado,
 *   número exato geocodificado (exact=true), ou rua residencial validada (<= 700m),
 *   evitando que ruas recém-renomeadas (ex: "Rua do Ancis", ainda "Rua Cinco" no Google Maps)
 *   caiam no centroide vazio do bairro.
 * - Usa endereço textual em avenidas/rodovias longas (> 700m) sem número exato geocodificado,
 *   ou quando não há coordenadas válidas fora da Adega.
 */
export function getMapsDestination(order: Pedido, geocodedCoords: CoordsMap = {}): string {
  const rawAddr = order.cliente.endereco?.trim() ?? "";
  const geo = geocodedCoords[order.id];
  const isMajorRoad = MAJOR_ROAD_PREFIX_RE.test(rawAddr);

  // 1) GPS preciso da casa do cliente (validado contra a rua quando geocodificada)
  if (
    order.cliente.localizacaoPrecisa &&
    !isAdegaFallbackCoords(order.cliente.lat, order.cliente.lng, rawAddr)
  ) {
    const consistentWithGeo =
      !geo || haversineMeters(geo.lat, geo.lng, order.cliente.lat, order.cliente.lng) <= 1000;
    if (consistentWithGeo) {
      return formatCoordParam(order.cliente.lat, order.cliente.lng);
    }
  }

  // 2) Coordenada geocodificada no OSM/Photon (prioridade para casa exata ou rua residencial)
  if (geo && !isAdegaFallbackCoords(geo.lat, geo.lng, rawAddr)) {
    if (geo.exact) {
      return formatCoordParam(geo.lat, geo.lng);
    }
    if (geo.streetSpanMeters !== undefined) {
      if (geo.streetSpanMeters <= 700) {
        return formatCoordParam(geo.lat, geo.lng);
      }
      // Avenida/rua muito longa (> 700m) sem número exato -> texto para o Maps localizar o nº
      return getMapsTextDestination(order);
    }
    if (!isMajorRoad) {
      return formatCoordParam(geo.lat, geo.lng);
    }
  }

  // 3) Coordenada já salva no pedido (quando não é o fallback da Adega e não é avenida longa)
  if (
    Number.isFinite(order.cliente.lat) &&
    Number.isFinite(order.cliente.lng) &&
    !isAdegaFallbackCoords(order.cliente.lat, order.cliente.lng, rawAddr) &&
    !isMajorRoad
  ) {
    return formatCoordParam(order.cliente.lat, order.cliente.lng);
  }

  // 4) Fallback textual limpo (nunca envia coordenada da Adega como destino)
  return getMapsTextDestination(order);
}

function encodeMapsLocationParam(value: string): string {
  return encodeURIComponent(value).replace(/%2C/gi, ",");
}

/**
 * Monta URL de rota no Google Maps saindo da posição atual do motoboy (`originOverride`).
 * Quando `originOverride` não é informado, omite `origin=` para o Google Maps iniciar
 * automaticamente do GPS atual do aparelho onde o motoboy estiver.
 */
export function buildMapsDirectionsUrl(
  order: Pedido,
  originOverride?: string,
  geocodedCoords: CoordsMap = {},
): string {
  const destination = getMapsDestination(order, geocodedCoords);
  const cleanOrigin = originOverride?.trim();
  const originPart = cleanOrigin ? `origin=${encodeMapsLocationParam(cleanOrigin)}&` : "";
  return `https://www.google.com/maps/dir/?api=1&${originPart}destination=${encodeMapsLocationParam(destination)}&travelmode=two-wheeler`;
}

export function buildMapsTextDirectionsUrl(order: Pedido, originOverride?: string): string {
  const destination = getMapsTextDestination(order);
  const cleanOrigin = originOverride?.trim();
  const originPart = cleanOrigin ? `origin=${encodeMapsLocationParam(cleanOrigin)}&` : "";
  return `https://www.google.com/maps/dir/?api=1&${originPart}destination=${encodeMapsLocationParam(destination)}&travelmode=two-wheeler`;
}

export function buildMultiStopMapsUrl(
  stops: Pedido[],
  geocodedCoords: CoordsMap = {},
  originOverride?: string,
): string {
  const first = stops[0];
  if (!first) return "";
  if (stops.length === 1) return buildMapsDirectionsUrl(first, originOverride, geocodedCoords);
  // Google Maps URLs API v1 suporta origem + até 9 waypoints + destino final (10 paradas)
  const limited = stops.slice(0, 10);
  const finalStop = limited[limited.length - 1];
  if (!finalStop) return "";

  const cleanOrigin = originOverride?.trim();
  const destination = encodeMapsLocationParam(getMapsDestination(finalStop, geocodedCoords));
  const waypoints = limited
    .slice(0, -1)
    .map((s) => encodeMapsLocationParam(getMapsDestination(s, geocodedCoords)))
    .join("|");

  const parts = [
    "api=1",
    ...(cleanOrigin ? [`origin=${encodeMapsLocationParam(cleanOrigin)}`] : []),
    `destination=${destination}`,
    ...(waypoints ? [`waypoints=${waypoints}`] : []),
    "travelmode=two-wheeler",
  ];
  return `https://www.google.com/maps/dir/?${parts.join("&")}`;
}

export function getOrderGpsPinUrl(order: Pedido, originOverride?: string): string | null {
  if (
    !order.cliente.localizacaoPrecisa ||
    !Number.isFinite(order.cliente.lat) ||
    !Number.isFinite(order.cliente.lng) ||
    isAdegaFallbackCoords(order.cliente.lat, order.cliente.lng, order.cliente.endereco)
  ) {
    return null;
  }
  const cleanOrigin = originOverride?.trim();
  const originPart = cleanOrigin ? `origin=${encodeMapsLocationParam(cleanOrigin)}&` : "";
  const dest = formatCoordParam(order.cliente.lat, order.cliente.lng);
  return `https://www.google.com/maps/dir/?api=1&${originPart}destination=${dest}&travelmode=two-wheeler`;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getOrderCoords(
  order: Pedido,
  geocodedCoords: CoordsMap = {},
): { lat: number; lng: number } {
  const geo = geocodedCoords[order.id];
  if (geo) {
    // Se há GPS salvo no momento do pedido, usa-o apenas se bater com a rua digitada (<= 1000m)
    if (
      order.cliente.localizacaoPrecisa &&
      !isAdegaFallbackCoords(order.cliente.lat, order.cliente.lng, order.cliente.endereco) &&
      haversineMeters(geo.lat, geo.lng, order.cliente.lat, order.cliente.lng) <= 1000
    ) {
      return { lat: order.cliente.lat, lng: order.cliente.lng };
    }
    return { lat: geo.lat, lng: geo.lng };
  }
  return { lat: order.cliente.lat, lng: order.cliente.lng };
}

export function getOrderDistanceKm(order: Pedido, geocodedCoords: CoordsMap = {}): number {
  const coords = getOrderCoords(order, geocodedCoords);
  const straightMeters = haversineMeters(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, coords.lat, coords.lng);
  if ((order.cliente.localizacaoPrecisa || geocodedCoords[order.id]) && straightMeters >= 30) {
    return Number(((straightMeters * 1.25) / 1000).toFixed(1));
  }
  if (straightMeters >= 50) {
    return Number(((straightMeters * 1.25) / 1000).toFixed(1));
  }
  if (order.distanciaMetros > 0) {
    return Number((order.distanciaMetros / 1000).toFixed(1));
  }
  return 1.2;
}

export function sortOrdersNearestToFarthest(
  list: Pedido[],
  origin: { lat: number; lng: number } = ADEGA_ORIGIN,
  geocodedCoords: CoordsMap = {},
): Pedido[] {
  if (list.length <= 1) return list;
  return [...list].sort((a, b) => {
    const coordsA = getOrderCoords(a, geocodedCoords);
    const coordsB = getOrderCoords(b, geocodedCoords);
    const distA = haversineMeters(origin.lat, origin.lng, coordsA.lat, coordsA.lng);
    const distB = haversineMeters(origin.lat, origin.lng, coordsB.lat, coordsB.lng);
    return distA - distB;
  });
}
