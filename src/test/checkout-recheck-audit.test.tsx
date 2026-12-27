import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import AddressPinMap from "@/components/AddressPinMap";
import { clearGeocodeCacheForTests, geocodeAppAddress } from "@/lib/geocode";
import {
  isAwaitingOnlinePayment,
  isOrderReadyForStorePreparation,
  requestAutomaticRefund,
} from "@/lib/payments";
import type { Pedido } from "@/lib/store";

function makeOrder(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: overrides.id ?? "ped-recheck-1",
    codigo: overrides.codigo ?? "#1001",
    clienteId: "cli-recheck-1",
    cliente: {
      id: "cli-recheck-1",
      nome: "Cliente Recheck",
      email: "cliente@adegadavila19.com.br",
      telefone: "19999999999",
      dataNasc: "",
      endereco: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
      lat: -22.849534,
      lng: -47.199543,
      criadoEm: "2026-12-01T00:00:00.000Z",
    },
    status: overrides.status ?? "PENDENTE",
    subtotal: 30,
    frete: 5,
    total: 35,
    metodoPgto: overrides.metodoPgto ?? "PIX",
    itens: [],
    distanciaMetros: 1000,
    notificadoGeofence: false,
    criadoEm: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("Checkout & Payments Recheck Regression Tests", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearGeocodeCacheForTests();
    vi.restoreAllMocks();
  });

  it("requestAutomaticRefund preserva ESTORNADO sem retornar NAO_APLICAVEL nem chamar rede", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const alreadyRefundedOrder = makeOrder({
      status: "CANCELADO",
      metodoPgto: "PIX",
      pagamento: {
        gateway: "MERCADO_PAGO",
        status: "ESTORNADO",
        externalPaymentId: "190900111",
        refundId: "ref-777",
        refundedAt: "2026-12-01T00:10:00.000Z",
        refundMessage: "Seu PIX foi devolvido na hora para sua conta bancária.",
      },
    });

    const res = await requestAutomaticRefund(alreadyRefundedOrder);
    expect(res.ok).toBe(true);
    expect(res.status).toBe("ESTORNADO");
    expect(res.refundId).toBe("ref-777");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("libera pedido PIX/Cartão imediatamente quando status é PAGO com externalPaymentId", () => {
    const paidPix = makeOrder({
      metodoPgto: "PIX",
      status: "PENDENTE",
      pagamento: {
        gateway: "MERCADO_PAGO",
        status: "PAGO",
        externalPaymentId: "190900222",
      },
    });
    expect(isAwaitingOnlinePayment(paidPix)).toBe(false);
    expect(isOrderReadyForStorePreparation(paidPix)).toBe(true);
  });

  it("AddressPinMap funciona corretamente sob React StrictMode (auto-snap GPS + watchPosition)", async () => {
    const snappedLat = -22.850123;
    const snappedLng = -47.199987;

    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: {
          latitude: snappedLat,
          longitude: snappedLng,
          accuracy: 12,
        } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);
    });
    const watchPosition = vi.fn(() => 99);
    const clearWatch = vi.fn();

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition, watchPosition, clearWatch },
    });

    const onConfirmPin = vi.fn();
    const { unmount } = render(
      <StrictMode>
        <AddressPinMap
          lat={-22.849534}
          lng={-47.199543}
          requireConfirmation={true}
          isVerified={false}
          onConfirmPin={onConfirmPin}
        />
      </StrictMode>,
    );

    await waitFor(() => expect(screen.getByText(/Na sua localização/i)).toBeInTheDocument());
    expect(watchPosition).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Confirmar ponto/i }));
    expect(onConfirmPin).toHaveBeenCalledWith({ lat: snappedLat, lng: snappedLng });

    unmount();
    expect(clearWatch).toHaveBeenCalledWith(99);
  });

  it("geocodeAppAddress consulta AwesomeAPI e BrasilAPI em paralelo no fallback de CEP", async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("cep.awesomeapi.com.br")) {
        return new Response("Unavailable", { status: 503 });
      }
      if (url.includes("brasilapi.com.br/api/cep/v2/13186606")) {
        return new Response(
          JSON.stringify({
            street: "Travessa Comendador José Francisco Fernandes",
            neighborhood: "Parque Gabriel",
            city: "Hortolândia",
            location: {
              coordinates: { latitude: -22.8774483, longitude: -47.2133836 },
            },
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
    }) as typeof fetch;

    const result = await geocodeAppAddress(
      "Travessa Comendador José Francisco Fernandes, 120 • Parque Gabriel - Hortolândia/SP • CEP 13186-606",
    );

    expect(result).not.toBeNull();
    expect(result?.lat).toBeCloseTo(-22.8774483, 5);
    expect(result?.lng).toBeCloseTo(-47.2133836, 5);
    expect(requestedUrls.some((u) => u.includes("cep.awesomeapi.com.br"))).toBe(true);
    expect(requestedUrls.some((u) => u.includes("brasilapi.com.br"))).toBe(true);
  });
});
