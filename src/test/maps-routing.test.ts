import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ADEGA_ORIGIN,
  getMapsDestination,
  getMapsTextDestination,
  buildMapsDirectionsUrl,
  buildMultiStopMapsUrl,
  sortOrdersNearestToFarthest,
  type CoordsMap,
} from "@/lib/routeOrder";
import { clearGeocodeCacheForTests, geocodeAppAddress } from "@/lib/geocode";
import type { Pedido } from "@/lib/store";

function makeOrder(
  overrides: Omit<Partial<Pedido>, "cliente"> & { cliente: Partial<Pedido["cliente"]> },
): Pedido {
  const { cliente, ...rest } = overrides;
  return {
    id: rest.id ?? "ord-test",
    codigo: rest.codigo ?? "#0001",
    clienteId: rest.clienteId ?? "cli-test",
    status: rest.status ?? "EM_ROTA",
    criadoEm: rest.criadoEm ?? "2026-11-19T12:00:00.000Z",
    notificadoGeofence: rest.notificadoGeofence ?? false,
    metodoPgto: rest.metodoPgto ?? "PIX",
    subtotal: rest.subtotal ?? 50,
    frete: rest.frete ?? 8,
    total: rest.total ?? 58,
    distanciaMetros: rest.distanciaMetros ?? 1200,
    itens: rest.itens ?? [],
    entregador: rest.entregador ?? {
      id: "ent-01",
      nome: "Marcos",
      veiculo: "Honda CG 160",
      placa: "BRA2E19",
      cnh: "049281746-SP",
      lat: ADEGA_ORIGIN.lat,
      lng: ADEGA_ORIGIN.lng,
      disponivel: true,
      backgroundGeoAtivo: true,
      antiGpsFakeOk: true,
    },
    cliente: {
      id: "cli-test",
      nome: "ALAN EVANGELISTA",
      email: "alan@example.com",
      telefone: "19999999999",
      dataNasc: "1995-01-01",
      endereco: "Rua do Ancis, 182 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
      lat: ADEGA_ORIGIN.lat,
      lng: ADEGA_ORIGIN.lng,
      localizacaoPrecisa: false,
      criadoEm: "2026-11-19T12:00:00.000Z",
      ...cliente,
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  clearGeocodeCacheForTests();
});

describe("Google Maps routing accuracy (renamed streets & multi-stop)", () => {
  it("uses exact street coordinates for renamed residential street (Rua do Ancis) instead of text that Google Maps sends to a dirt lot", () => {
    const orderAncis = makeOrder({
      id: "ord-1231",
      codigo: "#1231",
      cliente: {
        endereco: "Rua do Ancis, 182 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
        lat: -22.8495342,
        lng: -47.1995426,
        localizacaoPrecisa: false,
      },
    });
    const geocoded: CoordsMap = {
      "ord-1231": {
        lat: -22.8495342,
        lng: -47.1995426,
        exact: false,
        streetSpanMeters: 113,
      },
    };

    expect(getMapsDestination(orderAncis, geocoded)).toBe("-22.849534,-47.199543");
    expect(getMapsTextDestination(orderAncis)).toBe(
      "Rua do Ancis, 182 - Jardim Boa Esperança, Hortolândia - SP, 13183-354",
    );
  });

  it("uses geocoded coordinates when order in DB still has Adega fallback coords (e.g. #5252 Rua do Bicudo do Norte)", () => {
    const orderBicudo = makeOrder({
      id: "ord-5252",
      codigo: "#5252",
      cliente: {
        endereco:
          "Rua do Bicudo do Norte, 222 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-355",
        lat: ADEGA_ORIGIN.lat,
        lng: ADEGA_ORIGIN.lng,
        localizacaoPrecisa: false,
      },
    });
    const geocoded: CoordsMap = {
      "ord-5252": {
        lat: -22.850379,
        lng: -47.2002315,
        exact: false,
        streetSpanMeters: 355,
      },
    };

    expect(getMapsDestination(orderBicudo, geocoded)).toBe("-22.850379,-47.200232");
  });

  it("never sends Adega fallback coordinates as customer destination when geocode is unavailable", () => {
    const orderNoGeo = makeOrder({
      id: "ord-fallback",
      cliente: {
        endereco:
          "Rua do Bicudo do Norte, 222 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-355",
        lat: ADEGA_ORIGIN.lat,
        lng: ADEGA_ORIGIN.lng,
        localizacaoPrecisa: false,
      },
    });

    expect(getMapsDestination(orderNoGeo, {})).toBe(
      "Rua do Bicudo do Norte, 222 - Jardim Boa Esperança, Hortolândia - SP, 13183-355",
    );
  });

  it("uses text address for long avenues (>700m) when exact house number was not geocoded, but uses coords when exact=true", () => {
    const orderAvenue = makeOrder({
      id: "ord-av",
      cliente: {
        endereco: "Avenida Santana, 1500 • Centro - Hortolândia/SP • CEP 13184-000",
        lat: -22.866465,
        lng: -47.225026,
        localizacaoPrecisa: false,
      },
    });

    expect(
      getMapsDestination(orderAvenue, {
        "ord-av": { lat: -22.866465, lng: -47.225026, exact: false, streetSpanMeters: 1850 },
      }),
    ).toBe("Avenida Santana, 1500 - Centro, Hortolândia - SP, 13184-000");

    expect(
      getMapsDestination(orderAvenue, {
        "ord-av": { lat: -22.866465, lng: -47.225026, exact: true, streetSpanMeters: 1850 },
      }),
    ).toBe("-22.866465,-47.225026");
  });

  it("builds multi-stop Google Maps URL with raw commas, Adega origin, Entrega A waypoint, Entrega B destination, and two-wheeler mode", () => {
    const orderBicudo = makeOrder({
      id: "ord-5252",
      codigo: "#5252",
      cliente: {
        endereco:
          "Rua do Bicudo do Norte, 222 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-355",
        lat: -22.850379,
        lng: -47.2002315,
      },
    });
    const orderAncis = makeOrder({
      id: "ord-1231",
      codigo: "#1231",
      cliente: {
        endereco: "Rua do Ancis, 182 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
        lat: -22.8495342,
        lng: -47.1995426,
      },
    });
    const geocoded: CoordsMap = {
      "ord-5252": { lat: -22.850379, lng: -47.2002315, exact: false, streetSpanMeters: 355 },
      "ord-1231": { lat: -22.8495342, lng: -47.1995426, exact: false, streetSpanMeters: 113 },
    };

    const sorted = sortOrdersNearestToFarthest([orderAncis, orderBicudo], ADEGA_ORIGIN, geocoded);
    expect(sorted.map((o) => o.codigo)).toEqual(["#5252", "#1231"]);

    const multiUrl = buildMultiStopMapsUrl(sorted, geocoded);
    expect(multiUrl).toContain("origin=-22.872690,-47.214110");
    expect(multiUrl).toContain("waypoints=-22.850379,-47.200232");
    expect(multiUrl).toContain("destination=-22.849534,-47.199543");
    expect(multiUrl).toContain("travelmode=two-wheeler");
    expect(multiUrl).not.toContain("%2C");

    const singleUrl = buildMapsDirectionsUrl(orderAncis, undefined, geocoded);
    expect(singleUrl).toBe(
      "https://www.google.com/maps/dir/?api=1&origin=-22.872690,-47.214110&destination=-22.849534,-47.199543&travelmode=two-wheeler",
    );
  });
});

describe("geocodeAppAddress resilience (Photon + Nominatim fallback)", () => {
  it("resolves Rua do Bicudo do Norte via Photon even when Nominatim returns 429 and OSM omits 'do'", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("photon.komoot.io")) {
        return new Response(
          JSON.stringify({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {
                  type: "street",
                  name: "Rua Bicudo do Norte",
                  district: "Jardim Boa Esperança",
                  city: "Hortolândia",
                  state: "São Paulo",
                  countrycode: "BR",
                  extent: [-47.198926, -22.8490321, -47.1987136, -22.8494028],
                },
                geometry: { type: "Point", coordinates: [-47.1987479, -22.8492572] },
              },
              {
                type: "Feature",
                properties: {
                  type: "street",
                  name: "Rua Rio Grande do Norte",
                  district: "Jardim Boa Esperança",
                  city: "Hortolândia",
                  state: "São Paulo",
                  countrycode: "BR",
                  extent: [-47.1949413, -22.8544808, -47.1936506, -22.8550932],
                },
                geometry: { type: "Point", coordinates: [-47.194294, -22.854783] },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Too many requests", { status: 429 });
    });

    const result = await geocodeAppAddress(
      "Rua do Bicudo do Norte, 222 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-355",
    );

    expect(fetchMock).toHaveBeenCalled();
    expect(result).not.toBeNull();
    expect(result?.lat).toBeCloseTo(-22.849257, 4);
    expect(result?.lng).toBeCloseTo(-47.198748, 4);
    expect(result?.streetSpanMeters).toBeDefined();
    expect(result!.streetSpanMeters!).toBeLessThan(500);
  });

  it("rejects unrelated streets returned by Photon when street name does not match", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("photon.komoot.io")) {
        return new Response(
          JSON.stringify({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {
                  type: "street",
                  name: "Rua Rio Grande do Norte",
                  district: "Jardim Boa Esperança",
                  city: "Hortolândia",
                  state: "São Paulo",
                  countrycode: "BR",
                },
                geometry: { type: "Point", coordinates: [-47.194294, -22.854783] },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });

    const result = await geocodeAppAddress(
      "Rua Inexistente XYZ, 99 • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-355",
    );

    expect(result).toBeNull();
  });
});
