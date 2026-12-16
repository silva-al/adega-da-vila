// Geocodificação multi-fonte (Photon + Nominatim) da Adega da Vila com foco em precisão
// (número exato da casa e ruas recém-renomeadas em loteamentos que o Google Maps ainda não indexou).

export interface ParsedAddress {
  street: string;
  number: string;
  bairro: string;
  city: string;
  uf: string;
  cep: string;
}

const HORTOLANDIA_BIAS = { lat: -22.87269, lng: -47.21411 };

const STREET_PREFIX_RE =
  /^(?:rua|r\.?|avenida|av\.?|travessa|trav\.?|tv\.?|alameda|al\.?|estrada|est\.?|rodovia|rod\.?|praca|pca\.?|pc\.?|viela|vl\.?|largo|lg\.?|passagem|pass\.?|servidao|serv\.?|beco)(?:\s+|$)/i;

const CEP_RANGE_SUFFIX_RE =
  /\s*[-–]\s*(?:at[eé](?:\s|$)|de\s+\d|lado\s+(?:par|[ií]mpar)(?:\s|$)).*$/i;

const PT_STOPWORDS = new Set(["de", "da", "do", "das", "dos", "d", "e"]);

const STREET_ABBREVIATIONS: Record<string, string> = {
  dr: "doutor",
  dra: "doutora",
  prof: "professor",
  profa: "professora",
  pres: "presidente",
  dep: "deputado",
  ver: "vereador",
  sta: "santa",
  sto: "santo",
  pe: "padre",
  cap: "capitao",
  cel: "coronel",
  eng: "engenheiro",
  gov: "governador",
  sen: "senador",
  mal: "marechal",
  gen: "general",
  brig: "brigadeiro",
  ten: "tenente",
  sgt: "sargento",
  com: "comendador",
  cons: "conselheiro",
  des: "desembargador",
  min: "ministro",
  mons: "monsenhor",
  past: "pastor",
  comend: "comendador",
  pq: "parque",
  jd: "jardim",
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractStreetCoreTokens(street: string): string[] {
  const withoutSuffix = street.replace(CEP_RANGE_SUFFIX_RE, "");
  const norm = normalizeText(withoutSuffix).replace(STREET_PREFIX_RE, "").trim();
  if (!norm) return [];
  return norm
    .split(" ")
    .map((t) => STREET_ABBREVIATIONS[t] ?? t)
    .filter((t) => t.length > 0 && !PT_STOPWORDS.has(t));
}

export function isMatchingStreetName(requestedStreet: string, candidateStreet: string): boolean {
  const reqTokens = extractStreetCoreTokens(requestedStreet);
  const candTokens = extractStreetCoreTokens(candidateStreet);
  if (reqTokens.length === 0 || candTokens.length === 0) return false;

  const reqStr = reqTokens.join(" ");
  const candStr = candTokens.join(" ");
  if (reqStr === candStr) return true;

  // Exige que todos os tokens principais do nome solicitado estejam presentes
  // e que o candidato não tenha tokens extras não relacionados (evita "Rua Rio Grande do Norte" para "Rua Bicudo do Norte").
  const candSet = new Set(candTokens);
  const reqSet = new Set(reqTokens);
  const reqInCand = reqTokens.filter((t) => candSet.has(t)).length;
  const candInReq = candTokens.filter((t) => reqSet.has(t)).length;

  return reqInCand === reqTokens.length && candInReq / candTokens.length >= 0.75;
}

function isMatchingCity(requestedCity: string, candidateCity?: string): boolean {
  if (!requestedCity || !candidateCity) return true;
  const req = normalizeText(requestedCity);
  const cand = normalizeText(candidateCity);
  return req === cand || cand.includes(req) || req.includes(cand);
}

function approxMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Formato salvo pelo app:
 * "Rua X, 182 (Casa B) • Bairro - Cidade/UF • CEP 00000-000"
 */
export function parseAppAddress(raw: string): ParsedAddress {
  const result: ParsedAddress = { street: "", number: "", bairro: "", city: "", uf: "", cep: "" };
  const parts = raw
    .split("•")
    .map((p) => p.trim())
    .filter(Boolean);
  const main = (parts[0] ?? "").replace(/\s*\([^)]*\)/g, "").trim();
  const [streetPart, ...rest] = main.split(",");
  result.street = (streetPart ?? "").trim();
  const numMatch = rest.join(",").match(/\d+[A-Za-z]?/);
  result.number = numMatch ? numMatch[0] : "";

  for (const part of parts.slice(1)) {
    const cepMatch = part.match(/\d{5}-?\d{3}/);
    if (/^CEP\b/i.test(part) && cepMatch) {
      result.cep = cepMatch[0].replace(/\D/g, "");
      continue;
    }
    const dashSegments = part
      .split(/\s+-\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (dashSegments.length === 1) {
      const [city, uf] = (dashSegments[0] ?? "").split(/\s*\/\s*/);
      result.city = (city ?? "").trim();
      result.uf = (uf ?? "").trim();
    } else if (dashSegments.length === 2) {
      const first = dashSegments[0] ?? "";
      const second = dashSegments[1] ?? "";
      if (/^[A-Za-z]{2}$/.test(second)) {
        result.city = first;
        result.uf = second.toUpperCase();
      } else {
        result.bairro = first;
        const [city, uf] = second.split(/\s*\/\s*/);
        result.city = (city ?? "").trim();
        result.uf = (uf ?? "").trim();
      }
    } else if (dashSegments.length >= 3) {
      result.bairro = dashSegments[0] ?? "";
      result.city = dashSegments[1] ?? "";
      result.uf = (dashSegments[2] ?? "").slice(0, 2).toUpperCase();
    }
  }
  return result;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  /** true quando a coordenada corresponde ao número da casa (não só à rua) */
  exact: boolean;
  /** extensão estimada (em metros) da rua no OSM/Photon */
  streetSpanMeters?: number;
  /** nome da rua casada no mapa */
  matchedStreet?: string;
}

interface NominatimItem {
  lat?: string;
  lon?: string;
  addresstype?: string;
  type?: string;
  boundingbox?: [string, string, string, string];
  address?: {
    house_number?: string;
    road?: string;
    pedestrian?: string;
    city?: string;
    town?: string;
    municipality?: string;
  };
}

interface PhotonFeature {
  properties?: {
    type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    city?: string;
    state?: string;
    countrycode?: string;
    extent?: [number, number, number, number];
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

const geocodeCache = new Map<string, GeocodeResult | null>();
const inflightGeocode = new Map<string, Promise<GeocodeResult | null>>();

export function clearGeocodeCacheForTests() {
  geocodeCache.clear();
  inflightGeocode.clear();
}

async function photonSearch(query: string, biasToHortolandia: boolean): Promise<PhotonFeature[]> {
  const qs = new URLSearchParams({
    q: query,
    limit: "10",
  });
  if (biasToHortolandia) {
    qs.set("lat", String(HORTOLANDIA_BIAS.lat));
    qs.set("lon", String(HORTOLANDIA_BIAS.lng));
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6_000);
  try {
    const res = await fetch(`https://photon.komoot.io/api/?${qs.toString()}`, {
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as PhotonResponse;
    return Array.isArray(data.features) ? data.features : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function evaluatePhotonFeatures(
  features: PhotonFeature[],
  a: ParsedAddress,
  city: string,
): GeocodeResult | null {
  const normNumber = a.number.trim().toLowerCase();
  const normBairro = normalizeText(a.bairro);

  interface Candidate {
    lat: number;
    lng: number;
    exact: boolean;
    streetName: string;
    bairroMatch: boolean;
    extent?: [number, number, number, number];
  }

  const matched: Candidate[] = [];

  for (const f of features) {
    const coords = f.geometry?.coordinates;
    const p = f.properties;
    if (!coords || coords.length < 2 || !p) continue;
    const [lng, lat] = coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (p.countrycode && p.countrycode.toUpperCase() !== "BR") continue;
    if (!isMatchingCity(city, p.city)) continue;
    if (
      !p.city &&
      normalizeText(city).includes("hortolandia") &&
      approxMeters(lat, lng, HORTOLANDIA_BIAS.lat, HORTOLANDIA_BIAS.lng) > 25_000
    ) {
      continue;
    }

    const candidateStreet = p.street || (p.type === "street" ? p.name : "") || "";
    if (!candidateStreet || !isMatchingStreetName(a.street, candidateStreet)) continue;

    const houseNum = (p.housenumber ?? "").trim().toLowerCase();
    const exact = Boolean(normNumber && houseNum && houseNum === normNumber);
    const candBairro = normalizeText(`${p.district ?? ""} ${p.locality ?? ""}`);
    const bairroMatch = Boolean(normBairro && candBairro && candBairro.includes(normBairro));

    matched.push({
      lat,
      lng,
      exact,
      streetName: candidateStreet,
      bairroMatch,
      ...(Array.isArray(p.extent) && p.extent.length === 4 ? { extent: p.extent } : {}),
    });
  }

  if (matched.length === 0) return null;

  // Calcula extensão total da rua somando todos os trechos encontrados
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;

  for (const m of matched) {
    if (m.extent) {
      const [extMinLng, extMaxLat, extMaxLng, extMinLat] = m.extent;
      minLng = Math.min(minLng, extMinLng, extMaxLng);
      maxLng = Math.max(maxLng, extMinLng, extMaxLng);
      minLat = Math.min(minLat, extMinLat, extMaxLat);
      maxLat = Math.max(maxLat, extMinLat, extMaxLat);
    } else {
      minLat = Math.min(minLat, m.lat);
      maxLat = Math.max(maxLat, m.lat);
      minLng = Math.min(minLng, m.lng);
      maxLng = Math.max(maxLng, m.lng);
    }
  }

  const streetSpanMeters =
    Number.isFinite(minLat) && Number.isFinite(maxLat)
      ? Math.round(approxMeters(minLat, minLng, maxLat, maxLng))
      : undefined;

  const exactHit = matched.find((m) => m.exact && m.bairroMatch) ?? matched.find((m) => m.exact);
  if (exactHit) {
    return {
      lat: exactHit.lat,
      lng: exactHit.lng,
      exact: true,
      ...(streetSpanMeters !== undefined ? { streetSpanMeters } : {}),
      matchedStreet: exactHit.streetName,
    };
  }

  const preferredPool = matched.some((m) => m.bairroMatch)
    ? matched.filter((m) => m.bairroMatch)
    : matched;

  const midLat = (minLat + maxLat) / 2;
  const midLng = (minLng + maxLng) / 2;
  let best = preferredPool[0]!;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const cand of preferredPool) {
    const d = approxMeters(cand.lat, cand.lng, midLat, midLng);
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }

  return {
    lat: best.lat,
    lng: best.lng,
    exact: false,
    ...(streetSpanMeters !== undefined ? { streetSpanMeters } : {}),
    matchedStreet: best.streetName,
  };
}

async function nominatim(
  params: Record<string, string>,
  timeoutMs = 5_000,
): Promise<NominatimItem | null> {
  const qs = new URLSearchParams({
    format: "jsonv2",
    limit: "1",
    countrycodes: "br",
    addressdetails: "1",
    ...params,
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${qs.toString()}`, {
      headers: { "Accept-Language": "pt-BR" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NominatimItem[];
    return data[0] ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function toNominatimResult(
  item: NominatimItem | null,
  a: ParsedAddress,
  city: string,
  requireHouse: boolean,
): GeocodeResult | null {
  if (!item?.lat || !item?.lon) return null;
  const lat = Number.parseFloat(item.lat);
  const lng = Number.parseFloat(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const road = item.address?.road || item.address?.pedestrian || "";
  // Sem logradouro no resultado = centroide de bairro/cidade, não uma rua real: rejeita.
  if (!road || !isMatchingStreetName(a.street, road)) return null;

  const itemCity = item.address?.city || item.address?.town || item.address?.municipality || "";
  if (itemCity && !isMatchingCity(city, itemCity)) return null;
  if (
    !itemCity &&
    normalizeText(city).includes("hortolandia") &&
    approxMeters(lat, lng, HORTOLANDIA_BIAS.lat, HORTOLANDIA_BIAS.lng) > 25_000
  ) {
    return null;
  }

  const exact =
    Boolean(item.address?.house_number) || item.addresstype === "building" || item.type === "house";
  if (requireHouse && !exact) return null;

  let streetSpanMeters: number | undefined;
  if (Array.isArray(item.boundingbox) && item.boundingbox.length === 4) {
    const s = Number.parseFloat(item.boundingbox[0]);
    const n = Number.parseFloat(item.boundingbox[1]);
    const w = Number.parseFloat(item.boundingbox[2]);
    const e = Number.parseFloat(item.boundingbox[3]);
    if ([s, n, w, e].every(Number.isFinite)) {
      streetSpanMeters = Math.round(approxMeters(s, w, n, e));
    }
  }

  return {
    lat,
    lng,
    exact,
    ...(streetSpanMeters !== undefined ? { streetSpanMeters } : {}),
    ...(road ? { matchedStreet: road } : {}),
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5_000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCepFallbackGeocode(
  a: ParsedAddress,
  city: string,
  state: string,
  biasToHortolandia: boolean,
): Promise<GeocodeResult | null> {
  const digits = a.cep.replace(/\D/g, "");
  if (digits.length !== 8) return null;

  let cepConfirmedBairro = "";
  let cepConfirmedStreet = "";

  const isWithinRegionalBounds = (lat: number, lng: number): boolean =>
    !biasToHortolandia || approxMeters(lat, lng, HORTOLANDIA_BIAS.lat, HORTOLANDIA_BIAS.lng) <= 25_000;

  const tryRecordCepMatch = (
    rawStreet: string | undefined,
    rawCity: string | undefined,
    rawBairro: string | undefined,
    rawLat?: string | number,
    rawLng?: string | number,
  ): GeocodeResult | null => {
    const cepStreet = (rawStreet ?? "").trim();
    const cepCity = (rawCity ?? "").trim();
    const cepBairro = (rawBairro ?? "").trim();
    if (!cepStreet || !isMatchingStreetName(a.street, cepStreet) || !isMatchingCity(city, cepCity)) {
      return null;
    }
    cepConfirmedStreet = cepConfirmedStreet || cepStreet;
    cepConfirmedBairro = cepConfirmedBairro || cepBairro;
    const lat = Number.parseFloat(String(rawLat ?? ""));
    const lng = Number.parseFloat(String(rawLng ?? ""));
    if (Number.isFinite(lat) && Number.isFinite(lng) && isWithinRegionalBounds(lat, lng)) {
      return {
        lat,
        lng,
        exact: false,
        streetSpanMeters: 800,
        matchedStreet: cepStreet,
      };
    }
    return null;
  };

  // 1) AwesomeAPI CEP: possui coordenadas precisas por CEP (inclusive travessas/vias ausentes no OSM)
  const awesomeData = await fetchJsonWithTimeout<{
    address?: string;
    district?: string;
    city?: string;
    lat?: string;
    lng?: string;
  }>(`https://cep.awesomeapi.com.br/json/${digits}`);
  if (awesomeData) {
    const hit = tryRecordCepMatch(
      awesomeData.address,
      awesomeData.city,
      awesomeData.district,
      awesomeData.lat,
      awesomeData.lng,
    );
    if (hit) return hit;
  }

  // 2) BrasilAPI CEP v2: fallback oficial com coordenadas por CEP
  const brasilData = await fetchJsonWithTimeout<{
    street?: string;
    neighborhood?: string;
    city?: string;
    location?: {
      coordinates?: { latitude?: string | number; longitude?: string | number };
    };
  }>(`https://brasilapi.com.br/api/cep/v2/${digits}`);
  if (brasilData) {
    const hit = tryRecordCepMatch(
      brasilData.street,
      brasilData.city,
      brasilData.neighborhood,
      brasilData.location?.coordinates?.latitude,
      brasilData.location?.coordinates?.longitude,
    );
    if (hit) return hit;
  }

  // 3) ViaCEP: confirma existência oficial da rua/bairro caso AwesomeAPI/BrasilAPI estejam indisponíveis
  if (!cepConfirmedStreet) {
    const viaData = await fetchJsonWithTimeout<{
      erro?: boolean;
      logradouro?: string;
      bairro?: string;
      localidade?: string;
    }>(`https://viacep.com.br/ws/${digits}/json/`);
    if (viaData && !viaData.erro) {
      tryRecordCepMatch(viaData.logradouro, viaData.localidade, viaData.bairro);
    }
  }

  // 4) Se o CEP oficial confirmou que a rua existe, mas nenhuma API retornou lat/lng,
  // posiciona no bairro confirmado para não bloquear o cliente e mantém o endereço textual no Maps.
  if (cepConfirmedStreet) {
    const targetBairro = cepConfirmedBairro || a.bairro;
    if (targetBairro) {
      const bairroFeatures = await photonSearch(
        `${targetBairro}, ${city}, ${state}`,
        biasToHortolandia,
      );
      for (const f of bairroFeatures) {
        const coords = f.geometry?.coordinates;
        const p = f.properties;
        if (!coords || coords.length < 2 || !p) continue;
        const [lng, lat] = coords;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        if (p.countrycode && p.countrycode.toUpperCase() !== "BR") continue;
        if (!isMatchingCity(city, p.city)) continue;
        if (!isWithinRegionalBounds(lat, lng)) continue;
        return {
          lat,
          lng,
          exact: false,
          streetSpanMeters: 800,
          matchedStreet: cepConfirmedStreet,
        };
      }
    }
  }

  return null;
}

/**
 * Resolve coordenadas precisas usando Photon (rápido, sem bloqueio 429 e tolerante a preposições)
 * combinado com Nominatim para tentar o número exato da casa e fallback oficial de CEP.
 */
export async function geocodeAppAddress(raw: string): Promise<GeocodeResult | null> {
  const cacheKey = raw.trim().toLowerCase();
  if (!cacheKey) return null;
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) ?? null;
  }
  const existingInflight = inflightGeocode.get(cacheKey);
  if (existingInflight) {
    return existingInflight;
  }

  const task = (async (): Promise<GeocodeResult | null> => {
    const a = parseAppAddress(raw);
    if (!a.street || extractStreetCoreTokens(a.street).length === 0) return null;
    const city = a.city || "Hortolândia";
    const state = a.uf || "SP";
    const biasToHortolandia = normalizeText(city).includes("hortolandia");

    const remember = (res: GeocodeResult | null): GeocodeResult | null => {
      if (!res) return null;
      if (geocodeCache.size > 250) {
        const firstKey = geocodeCache.keys().next().value;
        if (firstKey !== undefined) geocodeCache.delete(firstKey);
      }
      geocodeCache.set(cacheKey, res);
      return res;
    };

    // 1) Busca no Photon com endereço completo (encontra casa exata ou rua com extensão)
    const photonQuery = [a.street, a.number, a.bairro, city, state].filter(Boolean).join(", ");
    let photonHit = evaluatePhotonFeatures(
      await photonSearch(photonQuery, biasToHortolandia),
      a,
      city,
    );

    // Se não encontrou, tenta sem o número e sem preposições extras (ex: "Rua Bicudo Norte, Hortolândia")
    if (!photonHit) {
      const simplifiedStreet = [
        a.street.replace(/\b(?:do|da|dos|das|de)\b/gi, " ").replace(/\s+/g, " ").trim(),
        city,
        state,
      ]
        .filter(Boolean)
        .join(", ");
      if (simplifiedStreet !== photonQuery) {
        photonHit = evaluatePhotonFeatures(
          await photonSearch(simplifiedStreet, biasToHortolandia),
          a,
          city,
        );
      }
    }

    if (photonHit?.exact) {
      return remember(photonHit);
    }

    // 2) Tenta achar número exato da casa no Nominatim (timeout curto para não travar se der 429)
    if (a.number) {
      const exactNom = toNominatimResult(
        await nominatim(
          {
            street: `${a.number} ${a.street}`,
            city,
            state,
            ...(a.cep ? { postalcode: a.cep } : {}),
            country: "Brasil",
          },
          4_000,
        ),
        a,
        city,
        true,
      );
      if (exactNom) {
        return remember({
          ...exactNom,
          ...(photonHit?.streetSpanMeters !== undefined
            ? { streetSpanMeters: photonHit.streetSpanMeters }
            : {}),
        });
      }
    }

    // 3) Se Photon já encontrou a rua validada, retorna imediatamente (ex: Rua do Ancis, Rua Bicudo do Norte)
    if (photonHit) {
      return remember(photonHit);
    }

    // 4) Fallbacks Nominatim por rua (somente se casar com o nome da rua)
    if (a.cep) {
      const cepStreet = toNominatimResult(
        await nominatim({ street: a.street, city, state, postalcode: a.cep, country: "Brasil" }),
        a,
        city,
        false,
      );
      if (cepStreet) return remember({ ...cepStreet, exact: false });
    }

    const streetOnly = toNominatimResult(
      await nominatim({ street: a.street, city, state, country: "Brasil" }),
      a,
      city,
      false,
    );
    if (streetOnly) return remember({ ...streetOnly, exact: false });

    const fallback = toNominatimResult(
      await nominatim({ q: [a.street, a.number, a.bairro, city, state].filter(Boolean).join(", ") }),
      a,
      city,
      false,
    );
    if (fallback) return remember(fallback);

    // 5) Fallback por CEP oficial (AwesomeAPI / BrasilAPI v2) para travessas/vias ainda não mapeadas no OSM
    const cepFallback = await fetchCepFallbackGeocode(a, city, state, biasToHortolandia);
    return remember(cepFallback);
  })();

  inflightGeocode.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightGeocode.delete(cacheKey);
  }
}
