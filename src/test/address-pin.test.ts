import { beforeEach, describe, expect, it } from "vitest";
import {
  VERIFIED_ADDRESS_PINS_STORAGE_KEY,
  buildAddressMemoryKey,
  buildAddressMemoryKeyFromFormatted,
  extractAddressReference,
  formatAddressDetailsParens,
  getVerifiedAddressPin,
  saveVerifiedAddressPin,
  shouldRequirePinCheckpoint,
  shouldSnapPinToCustomerGps,
} from "@/lib/addressPin";
import { parseAppAddress } from "@/lib/geocode";
import { ADEGA_ORIGIN, stripComplementForMaps } from "@/lib/routeOrder";

describe("Fluxo inteligente de pino no mapa, memória de endereço e ponto de referência", () => {
  beforeEach(() => {
    window.localStorage.removeItem(VERIFIED_ADDRESS_PINS_STORAGE_KEY);
  });

  it("não trava o cliente (mini-mapa passivo) quando geocoding retorna coordenada exata ou rua curta", () => {
    const exactDecision = shouldRequirePinCheckpoint({
      street: "Rua do Ancis",
      number: "182",
      neighborhood: "Jardim Boa Esperança",
      geocode: { exact: true, streetSpanMeters: 800 },
      alreadyVerified: false,
    });
    expect(exactDecision.required).toBe(false);

    const shortStreetDecision = shouldRequirePinCheckpoint({
      street: "Rua do Ancis",
      number: "182",
      neighborhood: "Jardim Boa Esperança",
      geocode: { exact: false, streetSpanMeters: 75 },
      alreadyVerified: false,
    });
    expect(shortStreetDecision.required).toBe(false);

    // Rua de 240m sem número exato no OSM (centro da rua pode cair a 120m da casa) -> exige confirmação do pino
    const mediumStreetDecision = shouldRequirePinCheckpoint({
      street: "Rua José Vagner Ramalho dos Santos",
      number: "45",
      neighborhood: "Parque São Miguel",
      geocode: { exact: false, streetSpanMeters: 240 },
      alreadyVerified: false,
    });
    expect(mediumStreetDecision.required).toBe(true);
  });

  it("exige checkpoint de pino no mapa para endereço S/N, condomínio/zona rural ou rua longa sem precisão exata", () => {
    const snDecision = shouldRequirePinCheckpoint({
      street: "Estrada Municipal",
      number: "S/N",
      neighborhood: "Zona Rural",
      geocode: { exact: false, streetSpanMeters: 200 },
      alreadyVerified: false,
    });
    expect(snDecision.required).toBe(true);

    const condoDecision = shouldRequirePinCheckpoint({
      street: "Rua das Palmeiras",
      number: "500",
      complement: "Condomínio Villa Flora, Bloco B",
      neighborhood: "Parque Gabriel",
      geocode: { exact: false, streetSpanMeters: 220 },
      alreadyVerified: false,
    });
    expect(condoDecision.required).toBe(true);

    const longRoadDecision = shouldRequirePinCheckpoint({
      street: "Avenida Santana",
      number: "1500",
      neighborhood: "Centro",
      geocode: { exact: false, streetSpanMeters: 1850 },
      alreadyVerified: false,
    });
    expect(longRoadDecision.required).toBe(true);
  });

  it("nunca pede checkpoint novamente quando o endereço já está na memória (confirmado ou já entregue)", () => {
    const decision = shouldRequirePinCheckpoint({
      street: "Avenida Santana",
      number: "S/N",
      complement: "Condomínio Grande",
      geocode: { exact: false, streetSpanMeters: 2000 },
      alreadyVerified: true,
    });
    expect(decision.required).toBe(false);
    expect(decision.reason).toBeNull();
  });

  it("salva e recupera pino verificado por chave estável (mesmo mudando ponto de referência) e rejeita fallback da Adega", () => {
    const key1 = buildAddressMemoryKey({
      street: "Rua do Ancis",
      number: "182",
      cep: "13183-354",
      neighborhood: "Jardim Boa Esperança",
    });
    const keyFromOrder = buildAddressMemoryKeyFromFormatted(
      "Rua do Ancis, 182 (Apto 12 • Ref: Portão azul) • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
    );
    expect(key1).toBe(keyFromOrder);

    // Nunca salva fallback da Adega
    expect(
      saveVerifiedAddressPin(
        key1,
        ADEGA_ORIGIN.lat,
        ADEGA_ORIGIN.lng,
        "delivered",
        "Rua do Ancis, 182",
      ),
    ).toBeNull();

    const saved = saveVerifiedAddressPin(key1, -22.849534, -47.199543, "delivered");
    expect(saved).not.toBeNull();

    const restored = getVerifiedAddressPin(key1);
    expect(restored?.lat).toBeCloseTo(-22.849534, 6);
    expect(restored?.lng).toBeCloseTo(-47.199543, 6);
    expect(restored?.source).toBe("delivered");
  });

  it("formata e extrai ponto de referência sem quebrar parseAppAddress nem stripComplementForMaps", () => {
    const parens = formatAddressDetailsParens("Bloco B Apto 42", "Portão azul, ao lado da padaria");
    expect(parens).toBe(" (Bloco B Apto 42 - Ref: Portão azul, ao lado da padaria)");

    const fullAddress = `Rua do Ancis, 182${parens} • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354`;
    const extracted = extractAddressReference(fullAddress);
    expect(extracted.complement).toBe("Bloco B Apto 42");
    expect(extracted.reference).toBe("Portão azul, ao lado da padaria");

    const parsed = parseAppAddress(fullAddress);
    expect(parsed.street).toBe("Rua do Ancis");
    expect(parsed.number).toBe("182");
    expect(parsed.cep).toBe("13183354");

    const stripped = stripComplementForMaps(fullAddress);
    expect(stripped).not.toContain("Portão azul");
    expect(stripped).toContain("Rua do Ancis, 182");
  });

  it("aproxima automaticamente o pino ao GPS do cliente quando ele está no endereço (<=450m e precisão <=65m), mas bloqueia pedidos feitos de outro bairro", () => {
    expect(
      shouldSnapPinToCustomerGps({
        gpsLat: -22.85055,
        gpsLng: -47.19955,
        gpsAccuracyMeters: 18,
        anchorLat: -22.849534,
        anchorLng: -47.199543,
      }),
    ).toBe(true);

    expect(
      shouldSnapPinToCustomerGps({
        gpsLat: -22.868,
        gpsLng: -47.215,
        gpsAccuracyMeters: 15,
        anchorLat: -22.849534,
        anchorLng: -47.199543,
      }),
    ).toBe(false);

    expect(
      shouldSnapPinToCustomerGps({
        gpsLat: -22.85055,
        gpsLng: -47.19955,
        gpsAccuracyMeters: 120,
        anchorLat: -22.849534,
        anchorLng: -47.199543,
      }),
    ).toBe(false);
  });
});
