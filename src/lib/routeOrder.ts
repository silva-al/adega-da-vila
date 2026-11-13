import type { Pedido } from "@/lib/store";

export type CoordsMap = Record<string, { lat: number; lng: number }>;

export const ADEGA_ORIGIN = {
  // Ponto exato da fachada de esquina da Adega da Vila na R. Agnaldo Roberto Zanre
  // (~16,5m acima da esquina com a R. Benedito Gomes da Silva, abaixo da Dona Rose Refeições)
  lat: -22.87269,
  lng: -47.21411,
  address: "R. Agnaldo Roberto Zanre, 550 - Parque Sao Miguel, Hortolândia - SP, 13184-662",
};

/**
 * Coordenadas exatas da loja para origin/destination no Google Maps, evitando que
 * a interpolação textual do número 550 jogue o pino mais acima no quarteirão.
 */
export function getAdegaOriginParam(): string {
  return `${ADEGA_ORIGIN.lat.toFixed(6)},${ADEGA_ORIGIN.lng.toFixed(6)}`;
}

export function stripComplementForMaps(address: string): string {
  return address
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/,\s*(?:n[º°o]?|num\.?|número)\s*(\d+[A-Za-z]?)\b/gi, ", $1")
    .replace(
      /\s*[-–,]\s*(casa|apto\.?|apartamento|bloco|bl\.?|fundos|sobrado|kitnet|lote|quadra|sala|loja|andar)\b[^•,]*/gi,
      "",
    )
    .replace(/\s*•\s*/g, ", ")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*,+/g, ",")
    .replace(/^,\s*|,\s*$/g, "")
    .trim();
}

export function getMapsDestination(order: Pedido): string {
  // Prioridade máxima: SEMPRE o endereço digitado pelo cliente (com número da casa),
  // pois ele pode pedir de outro local ou sair após finalizar o pedido.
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
  if (Number.isFinite(order.cliente.lat) && Number.isFinite(order.cliente.lng)) {
    return `${order.cliente.lat.toFixed(6)},${order.cliente.lng.toFixed(6)}`;
  }
  return cleanAddr;
}

export function getOrderGpsPinUrl(order: Pedido): string | null {
  if (
    !order.cliente.localizacaoPrecisa ||
    !Number.isFinite(order.cliente.lat) ||
    !Number.isFinite(order.cliente.lng)
  ) {
    return null;
  }
  const dest = `${order.cliente.lat.toFixed(6)},${order.cliente.lng.toFixed(6)}`;
  return `https://www.google.com/maps/dir/?api=1&origin=${getAdegaOriginParam()}&destination=${dest}&travelmode=driving`;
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
      haversineMeters(geo.lat, geo.lng, order.cliente.lat, order.cliente.lng) <= 1000
    ) {
      return { lat: order.cliente.lat, lng: order.cliente.lng };
    }
    return geo;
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
  const remaining = [...list];
  const ordered: Pedido[] = [];
  let current = origin;
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      if (!candidate) continue;
      const coords = getOrderCoords(candidate, geocodedCoords);
      const d = haversineMeters(current.lat, current.lng, coords.lat, coords.lng);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0];
    if (!chosen) break;
    ordered.push(chosen);
    current = getOrderCoords(chosen, geocodedCoords);
  }
  return ordered;
}

