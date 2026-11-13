// Geocodificação de endereços da Adega da Vila com foco em precisão (número da casa).

export interface ParsedAddress {
  street: string;
  number: string;
  bairro: string;
  city: string;
  uf: string;
  cep: string;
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
    const [b, c] = part.split(/\s+-\s+/);
    const cityUf = (c ?? b ?? "").trim();
    if (c) result.bairro = (b ?? "").trim();
    const [city, uf] = cityUf.split(/\s*\/\s*/);
    result.city = (city ?? "").trim();
    result.uf = (uf ?? "").trim();
  }
  return result;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  /** true quando a coordenada corresponde ao número da casa (não só à rua) */
  exact: boolean;
}

interface NominatimItem {
  lat?: string;
  lon?: string;
  addresstype?: string;
  type?: string;
  address?: { house_number?: string };
}

async function nominatim(params: Record<string, string>): Promise<NominatimItem | null> {
  const qs = new URLSearchParams({
    format: "jsonv2",
    limit: "1",
    countrycodes: "br",
    addressdetails: "1",
    ...params,
  });
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${qs.toString()}`, {
      headers: { "Accept-Language": "pt-BR" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NominatimItem[];
    return data[0] ?? null;
  } catch {
    return null;
  }
}

function toResult(item: NominatimItem | null, requireHouse: boolean): GeocodeResult | null {
  if (!item?.lat || !item?.lon) return null;
  const lat = Number.parseFloat(item.lat);
  const lng = Number.parseFloat(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const exact = Boolean(item.address?.house_number) || item.addresstype === "building" || item.type === "house";
  if (requireHouse && !exact) return null;
  return { lat, lng, exact };
}

/**
 * Tenta primeiro achar o número exato da casa; se o mapa aberto não tiver o
 * número cadastrado, cai para a rua dentro do CEP/cidade informados.
 */
export async function geocodeAppAddress(raw: string): Promise<GeocodeResult | null> {
  const a = parseAppAddress(raw);
  if (!a.street) return null;
  const city = a.city || "Hortolândia";
  const state = a.uf || "SP";

  if (a.number) {
    const exact = toResult(
      await nominatim({
        street: `${a.number} ${a.street}`,
        city,
        state,
        ...(a.cep ? { postalcode: a.cep } : {}),
        country: "Brasil",
      }),
      true,
    );
    if (exact) return exact;
  }

  if (a.cep) {
    const cepStreet = toResult(
      await nominatim({ street: a.street, city, state, postalcode: a.cep, country: "Brasil" }),
      false,
    );
    if (cepStreet) return { ...cepStreet, exact: false };
  }

  const streetOnly = toResult(
    await nominatim({ street: a.street, city, state, country: "Brasil" }),
    false,
  );
  if (streetOnly) return { ...streetOnly, exact: false };

  return toResult(
    await nominatim({ q: [a.street, a.number, a.bairro, city, state].filter(Boolean).join(", ") }),
    false,
  );
}

