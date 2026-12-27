import type { GeocodeResult } from "@/lib/geocode";
import { haversineMeters, isAdegaFallbackCoords } from "@/lib/routeOrder";

export const VERIFIED_ADDRESS_PINS_STORAGE_KEY = "adega_verified_address_pins_v2";
const MAX_STORED_PINS = 30;
// Apenas ruas minúsculas (<= 20m) passam sem exigir confirmação do pino; acima disso o pino no mapa garante a porta exata.
const SHORT_STREET_AUTO_PASS_METERS = 20;
// Quando o cliente está fisicamente no endereço (<= 450m da rua geocodificada e GPS <= 65m),
// aproxima automaticamente o pino para a porta exata do cliente sem afetar pedidos feitos de outro bairro.
export const MAX_AUTO_GPS_SNAP_METERS = 450;
export const MAX_AUTO_GPS_ACCURACY_METERS = 65;

export function shouldSnapPinToCustomerGps(params: {
  gpsLat: number;
  gpsLng: number;
  gpsAccuracyMeters?: number | null;
  anchorLat: number;
  anchorLng: number;
}): boolean {
  if (
    !Number.isFinite(params.gpsLat) ||
    !Number.isFinite(params.gpsLng) ||
    !Number.isFinite(params.anchorLat) ||
    !Number.isFinite(params.anchorLng)
  ) {
    return false;
  }
  if (
    typeof params.gpsAccuracyMeters === "number" &&
    Number.isFinite(params.gpsAccuracyMeters) &&
    (params.gpsAccuracyMeters < 0 || params.gpsAccuracyMeters > MAX_AUTO_GPS_ACCURACY_METERS)
  ) {
    return false;
  }
  const dist = haversineMeters(params.gpsLat, params.gpsLng, params.anchorLat, params.anchorLng);
  return dist <= MAX_AUTO_GPS_SNAP_METERS;
}

export interface VerifiedAddressPin {
  lat: number;
  lng: number;
  verifiedAt: string;
  source: "manual" | "delivered";
}

export interface PinCheckpointDecision {
  required: boolean;
  reason: string | null;
}

const SN_NUMBER_RE = /^s\s*\/?\s*n\.?$|^sem\s+n[uú]mero$/i;
const AMBIGUOUS_PLACE_RE =
  /\b(?:condom[ií]nio|cond\.?|ch[aá]cara|s[ií]tio|fazenda|zona\s+rural|rural|loteamento|lot\.?|lote\s+\d|gleba|estrada|rodovia|rod\.?|viela|beco|servid[aã]o|bloco|torre|portaria)\b/i;

function normalizeKeyPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Gera uma chave estável para memória de endereço validado.
 * Ignora complemento/ponto de referência para que editar uma observação
 * não invalide o pino já confirmado para aquela rua + número + CEP.
 */
export function buildAddressMemoryKey(params: {
  street: string;
  number: string;
  cep?: string;
  neighborhood?: string;
}): string {
  const street = normalizeKeyPart(params.street);
  const num = normalizeKeyPart(params.number);
  const cep = (params.cep ?? "").replace(/\D/g, "");
  const bairro = normalizeKeyPart(params.neighborhood ?? "");
  if (!street) return "";
  return [street, num || "sn", cep || bairro].filter(Boolean).join("|");
}

/**
 * Gera a chave de memória diretamente a partir da string de endereço salva no pedido:
 * "Rua X, 182 (Apto 12 • Ref: Portão azul) • Bairro - Cidade/UF • CEP 00000-000"
 */
export function buildAddressMemoryKeyFromFormatted(rawAddress: string): string {
  const cleanAddress = rawAddress.replace(/\s*\([^)]*\)/g, "");
  const segments = cleanAddress
    .split("•")
    .map((segment) => segment.trim())
    .filter(Boolean);
  const primarySegment = (segments[0] ?? "").trim();
  const [streetPart, ...numberParts] = primarySegment.split(",");
  const parsedStreet = (streetPart ?? "").trim();
  const parsedNumber = numberParts.join(",").trim();
  let parsedCep = "";
  let parsedNeighborhood = "";
  for (const segment of segments.slice(1)) {
    const cepMatch = segment.match(/\d{5}-?\d{3}/);
    if (/^CEP\b/i.test(segment) && cepMatch) {
      parsedCep = cepMatch[0].replace(/\D/g, "");
      continue;
    }
    const [bairroPart] = segment.split(/\s+-\s+/);
    if (!parsedNeighborhood && bairroPart) parsedNeighborhood = bairroPart.trim();
  }
  return buildAddressMemoryKey({
    street: parsedStreet,
    number: parsedNumber,
    cep: parsedCep,
    neighborhood: parsedNeighborhood,
  });
}

function readVerifiedPinsMap(): Record<string, VerifiedAddressPin> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(VERIFIED_ADDRESS_PINS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, VerifiedAddressPin>;
  } catch {
    return {};
  }
}

function writeVerifiedPinsMap(map: Record<string, VerifiedAddressPin>): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(map).sort((a, b) =>
      (b[1]?.verifiedAt ?? "").localeCompare(a[1]?.verifiedAt ?? ""),
    );
    const trimmed = Object.fromEntries(entries.slice(0, MAX_STORED_PINS));
    window.localStorage.setItem(VERIFIED_ADDRESS_PINS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

export function getVerifiedAddressPin(addressKey: string): VerifiedAddressPin | null {
  if (!addressKey) return null;
  const map = readVerifiedPinsMap();
  if (!Object.prototype.hasOwnProperty.call(map, addressKey)) return null;
  const hit = map[addressKey];
  if (!hit || !Number.isFinite(hit.lat) || !Number.isFinite(hit.lng)) return null;
  return hit;
}

export function saveVerifiedAddressPin(
  addressKey: string,
  lat: number,
  lng: number,
  source: "manual" | "delivered",
  rawAddress?: string,
): VerifiedAddressPin | null {
  if (!addressKey || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (isAdegaFallbackCoords(lat, lng, rawAddress)) return null;
  const map = readVerifiedPinsMap();
  const next: VerifiedAddressPin = {
    lat,
    lng,
    verifiedAt: new Date().toISOString(),
    source,
  };
  map[addressKey] = next;
  writeVerifiedPinsMap(map);
  return next;
}

/**
 * Decide se o cliente precisa confirmar o pino no mapa (checkpoint obrigatório)
 * ou se pode avançar direto vendo apenas o mini-mapa passivo com botão "Ajustar pino".
 */
export function shouldRequirePinCheckpoint(params: {
  street: string;
  number: string;
  complement?: string;
  neighborhood?: string;
  referencePoint?: string;
  geocode: Pick<GeocodeResult, "exact" | "streetSpanMeters"> | null;
  alreadyVerified: boolean;
}): PinCheckpointDecision {
  // Memória de endereço: se já foi confirmado antes ou já recebeu entrega bem-sucedida, nunca pede de novo
  if (params.alreadyVerified) {
    return { required: false, reason: null };
  }

  const trimmedNumber = params.number.trim();
  if (!trimmedNumber || SN_NUMBER_RE.test(trimmedNumber) || !/\d/.test(trimmedNumber)) {
    return {
      required: true,
      reason: "Endereço sem número exato — ajuste o pino no mapa na entrada correta.",
    };
  }

  const combinedContext = [
    params.street,
    params.complement ?? "",
    params.neighborhood ?? "",
    params.referencePoint ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  if (AMBIGUOUS_PLACE_RE.test(combinedContext) && !params.geocode?.exact) {
    return {
      required: true,
      reason: "Condomínio, área ampla ou acesso especial — confirme o pino na portaria/entrada.",
    };
  }

  if (!params.geocode) {
    return { required: false, reason: null };
  }

  // Coordenada exata em nível de porta -> mini-mapa passivo sem travar o cliente
  if (params.geocode.exact) {
    return { required: false, reason: null };
  }

  // Rua minúscula (<= 20m) -> pino já cai na porta, não trava o avanço
  if (
    params.geocode.streetSpanMeters !== undefined &&
    params.geocode.streetSpanMeters <= SHORT_STREET_AUTO_PASS_METERS
  ) {
    return { required: false, reason: null };
  }

  return {
    required: true,
    reason: "Rua longa ou numeração aproximada — confirme o pino no mapa para o motoboy ir direto.",
  };
}

/**
 * Monta o texto interno dos parênteses combinando complemento + ponto de referência,
 * mantendo 100% compatibilidade com parseAppAddress e stripComplementForMaps.
 */
export function formatAddressDetailsParens(complement: string, referencePoint: string): string {
  const comp = complement.trim();
  const ref = referencePoint.trim();
  const parts = [comp, ref ? `Ref: ${ref}` : ""].filter(Boolean);
  // Usa " - " (e não "•") dentro dos parênteses para preservar "•" como separador exclusivo de seções em parseAppAddress/routeOrder
  return parts.length > 0 ? ` (${parts.join(" - ")})` : "";
}

/**
 * Extrai o ponto de referência (e complemento) do endereço formatado do pedido
 * para destacar na tela do motoboy.
 */
export function extractAddressReference(rawAddress: string): {
  reference: string | null;
  complement: string | null;
} {
  const match = rawAddress.match(/\(([^)]+)\)/);
  if (!match?.[1]) return { reference: null, complement: null };
  const inside = match[1].trim();
  const refMatch = inside.match(/(?:^|[•\-–|]\s*)Ref:\s*(.+)$/i);
  if (!refMatch) {
    return { reference: null, complement: inside || null };
  }
  const reference = refMatch[1]?.trim() || null;
  const beforeRef = inside
    .slice(0, refMatch.index ?? 0)
    .replace(/[•\-–|\s]+$/g, "")
    .trim();
  return {
    reference,
    complement: beforeRef || null,
  };
}
