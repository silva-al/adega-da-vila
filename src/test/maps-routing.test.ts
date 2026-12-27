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
import { clearGeocodeCacheForTests, geocodeAppAddress, isMatchingStreetName } from "@/lib/geocode";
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

  it("uses text address with house number on streets >120m when exact=false and pin was not confirmed (prevents 120m midpoint offset), but uses exact coords when pin IS confirmed", () => {
    const orderStreet = makeOrder({
      id: "ord-5252",
      codigo: "#5252",
      cliente: {
        endereco:
          "Rua José Vagner Ramalho dos Santos, 45 (CASA) • Parque São Miguel - Hortolândia/SP • CEP 13184-662",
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
        streetSpanMeters: 260,
      },
    };

    // Sem pino confirmado e sem número exato no OSM -> envia texto completo com número para o Google Maps acertar a casa
    expect(getMapsDestination(orderStreet, geocoded)).toBe(
      "Rua José Vagner Ramalho dos Santos, 45 - Parque São Miguel, Hortolândia - SP, 13184-662",
    );

    // Com pino confirmado pelo cliente -> envia a coordenada exata da casa
    const orderConfirmed = makeOrder({
      id: "ord-5252",
      codigo: "#5252",
      cliente: {
        endereco:
          "Rua José Vagner Ramalho dos Santos, 45 (CASA) • Parque São Miguel - Hortolândia/SP • CEP 13184-662",
        lat: -22.851111,
        lng: -47.201222,
        localizacaoPrecisa: true,
      },
    });
    expect(getMapsDestination(orderConfirmed, geocoded)).toBe("-22.851111,-47.201222");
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

  it("builds multi-stop Google Maps URL with raw commas, dynamic driver origin (or device GPS when omitted), Entrega A waypoint, Entrega B destination, and two-wheeler mode", () => {
    const orderBicudo = makeOrder({
      id: "ord-5252",
      codigo: "#5252",
      cliente: {
        endereco:
          "Rua do Bicudo do Norte, 222 (CASA) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-355",
        lat: -22.850379,
        lng: -47.2002315,
        localizacaoPrecisa: true,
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

    // Quando originOverride é omitido, omite origin= para o Google Maps iniciar do GPS atual do motoboy
    const multiAutoUrl = buildMultiStopMapsUrl(sorted, geocoded);
    expect(multiAutoUrl).not.toContain("origin=");
    expect(multiAutoUrl).toContain("waypoints=-22.850379,-47.200232");
    expect(multiAutoUrl).toContain("destination=-22.849534,-47.199543");
    expect(multiAutoUrl).toContain("travelmode=two-wheeler");
    expect(multiAutoUrl).not.toContain("%2C");

    // Quando o motoboy está na Adega (ou em qualquer ponto com GPS), usa a posição atual como origem
    const adegaOrigin = `${ADEGA_ORIGIN.lat.toFixed(6)},${ADEGA_ORIGIN.lng.toFixed(6)}`;
    const multiAtAdegaUrl = buildMultiStopMapsUrl(sorted, geocoded, adegaOrigin);
    expect(multiAtAdegaUrl).toContain(`origin=${adegaOrigin}`);
    expect(multiAtAdegaUrl).toContain("waypoints=-22.850379,-47.200232");
    expect(multiAtAdegaUrl).toContain("destination=-22.849534,-47.199543");

    const singleAutoUrl = buildMapsDirectionsUrl(orderAncis, undefined, geocoded);
    expect(singleAutoUrl).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=-22.849534,-47.199543&travelmode=two-wheeler",
    );

    const singleWithDriverGps = buildMapsDirectionsUrl(orderAncis, "-22.860100,-47.210200", geocoded);
    expect(singleWithDriverGps).toBe(
      "https://www.google.com/maps/dir/?api=1&origin=-22.860100,-47.210200&destination=-22.849534,-47.199543&travelmode=two-wheeler",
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

  it("resolves CEP 13186-606 (Travessa Comendador José Francisco Fernandes) via CEP fallback when Photon returns foreign street and Nominatim returns empty", async () => {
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
                  name: "Travesía Francisco García Fernández",
                  city: "Langreo",
                  countrycode: "ES",
                },
                geometry: { type: "Point", coordinates: [-5.7060162, 43.3027374] },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("nominatim.openstreetmap.org")) {
        return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("cep.awesomeapi.com.br/json/13186606")) {
        return new Response(
          JSON.stringify({
            cep: "13186606",
            address: "Travessa Comendador José Francisco Fernandes",
            district: "Parque Gabriel",
            city: "Hortolândia",
            state: "SP",
            lat: "-22.8774483",
            lng: "-47.2133836",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const result = await geocodeAppAddress(
      "Travessa Comendador José Francisco Fernandes, 120 (Apto 2044 torre 2) • Parque Gabriel - Hortolândia/SP • CEP 13186-606",
    );

    expect(result).not.toBeNull();
    expect(result?.lat).toBeCloseTo(-22.8774483, 5);
    expect(result?.lng).toBeCloseTo(-47.2133836, 5);
    expect(result?.matchedStreet).toBe("Travessa Comendador José Francisco Fernandes");
  });

  it("falls back to ViaCEP + bairro geocode when AwesomeAPI and BrasilAPI fail or lack coordinates", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("cep.awesomeapi.com.br")) {
        return new Response("Too Many Requests", { status: 429 });
      }
      if (url.includes("brasilapi.com.br")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      if (url.includes("viacep.com.br/ws/13186606/json")) {
        return new Response(
          JSON.stringify({
            cep: "13186-606",
            logradouro: "Travessa Comendador José Francisco Fernandes",
            bairro: "Parque Gabriel",
            localidade: "Hortolândia",
            uf: "SP",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("photon.komoot.io") && url.includes("Parque+Gabriel")) {
        return new Response(
          JSON.stringify({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {
                  type: "other",
                  name: "Parque linear do Lago da Fé",
                  district: "Pq São Gabriel",
                  city: "Hortolândia",
                  state: "São Paulo",
                  countrycode: "BR",
                },
                geometry: { type: "Point", coordinates: [-47.2172415, -22.8747082] },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("photon.komoot.io")) {
        return new Response(JSON.stringify({ features: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });

    const result = await geocodeAppAddress(
      "Travessa Comendador José Francisco Fernandes, 120 (Apto 2044 torre 2) • Parque Gabriel - Hortolândia/SP • CEP 13186-606",
    );

    expect(result).not.toBeNull();
    expect(result?.lat).toBeCloseTo(-22.8747082, 4);
    expect(result?.lng).toBeCloseTo(-47.2172415, 4);
  });

  it("does not permanently cache null when providers fail transiently so retry succeeds", async () => {
    let awesomeAttempt = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("cep.awesomeapi.com.br/json/13186606")) {
        awesomeAttempt += 1;
        if (awesomeAttempt === 1) {
          return new Response("Gateway Timeout", { status: 504 });
        }
        return new Response(
          JSON.stringify({
            cep: "13186606",
            address: "Travessa Comendador José Francisco Fernandes",
            district: "Parque Gabriel",
            city: "Hortolândia",
            state: "SP",
            lat: "-22.8774483",
            lng: "-47.2133836",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("photon.komoot.io")) {
        return new Response(JSON.stringify({ features: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("nominatim.openstreetmap.org")) {
        return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response("Unavailable", { status: 503 });
    });

    const addr =
      "Travessa Comendador José Francisco Fernandes, 120 • Parque Gabriel - Hortolândia/SP • CEP 13186-606";
    const first = await geocodeAppAddress(addr);
    expect(first).toBeNull();

    const retry = await geocodeAppAddress(addr);
    expect(retry).not.toBeNull();
    expect(retry?.lat).toBeCloseTo(-22.8774483, 5);
  });

  it("matches street names with CEP range suffixes (- até ...) and Trav. / Pç. abbreviations", () => {
    expect(
      isMatchingStreetName(
        "Trav. Comend. José Francisco Fernandes",
        "Travessa Comendador José Francisco Fernandes - até 500/501",
      ),
    ).toBe(true);
    expect(
      isMatchingStreetName("Pç. da Matriz", "Praça da Matriz - lado par"),
    ).toBe(true);
  });

  it("never routes a Sumaré address to a homonymous street in Vila Real (Hortolândia) when Photon omits city or has exact house number in wrong bairro", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("photon.komoot.io")) {
        return new Response(
          JSON.stringify({
            type: "FeatureCollection",
            features: [
              // Candidato falso: mesma rua e mesmo número na Vila Real (Hortolândia) sem p.city!
              {
                type: "Feature",
                properties: {
                  type: "house",
                  street: "Rua São Paulo",
                  housenumber: "150",
                  district: "Vila Real",
                  postcode: "13183-100",
                  state: "São Paulo",
                  countrycode: "BR",
                },
                geometry: { type: "Point", coordinates: [-47.2045, -22.8591] },
              },
              // Candidato correto: Sumaré, Jardim Picerno
              {
                type: "Feature",
                properties: {
                  type: "street",
                  name: "Rua São Paulo",
                  district: "Jardim Picerno",
                  city: "Sumaré",
                  postcode: "13173-200",
                  state: "São Paulo",
                  countrycode: "BR",
                },
                geometry: { type: "Point", coordinates: [-47.2741, -22.8214] },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("nominatim.openstreetmap.org")) {
        return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response("Not Found", { status: 404 });
    });

    const result = await geocodeAppAddress(
      "Rua São Paulo, 150 • Jardim Picerno - Sumaré/SP • CEP 13173-200",
    );

    expect(result).not.toBeNull();
    expect(result?.lat).toBeCloseTo(-22.8214, 4);
    expect(result?.lng).toBeCloseTo(-47.2741, 4);
  });

  it("infers Sumaré from Sumaré CEP range (13170-13182) instead of defaulting to Hortolândia when city is omitted", async () => {
    const requestedUrls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("photon.komoot.io")) {
        return new Response(
          JSON.stringify({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {
                  type: "street",
                  name: "Rua Paraná",
                  district: "Vila Real",
                  city: "Hortolândia",
                  countrycode: "BR",
                },
                geometry: { type: "Point", coordinates: [-47.205, -22.858] },
              },
              {
                type: "Feature",
                properties: {
                  type: "street",
                  name: "Rua Paraná",
                  district: "Parque Bandeirantes",
                  city: "Sumaré",
                  countrycode: "BR",
                },
                geometry: { type: "Point", coordinates: [-47.268, -22.823] },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("nominatim.openstreetmap.org")) {
        return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response("Not Found", { status: 404 });
    });

    const result = await geocodeAppAddress("Rua Paraná, 80 • CEP 13175-120");
    expect(result).not.toBeNull();
    expect(result?.lat).toBeCloseTo(-22.823, 3);
    expect(result?.lng).toBeCloseTo(-47.268, 3);
    expect(requestedUrls.some((u) => u.includes("photon.komoot.io") && u.includes("Sumar"))).toBe(
      true,
    );
  });
});
