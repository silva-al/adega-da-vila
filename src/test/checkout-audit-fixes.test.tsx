import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import MercadoPagoCardForm, { preloadMercadoPagoSdk } from "@/components/MercadoPagoCardForm";
import PixQrCode from "@/components/PixQrCode";
import AddressPinMap from "@/components/AddressPinMap";
import {
  createMercadoPagoProxyAdapter,
  generatePixPayload,
  getOrderRefundToken,
  prepareCancellationPaymentState,
  saveOrderRefundToken,
} from "@/lib/payments";
import { parseAppAddress } from "@/lib/geocode";
import {
  VERIFIED_ADDRESS_PINS_STORAGE_KEY,
  getVerifiedAddressPin,
  shouldSnapPinToCustomerGps,
} from "@/lib/addressPin";
import type { Pedido } from "@/lib/store";

function makeBaseOrder(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: overrides.id ?? "ped-audit-1",
    codigo: overrides.codigo ?? "#1001",
    clienteId: "cli-audit-1",
    cliente: {
      id: "cli-audit-1",
      nome: "Cliente Audit",
      email: "cliente@adegadavila19.com.br",
      telefone: "19999999999",
      dataNasc: "",
      endereco: "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP • CEP 13183-354",
      lat: -22.849534,
      lng: -47.199543,
      criadoEm: "2026-12-01T00:00:00.000Z",
    },
    status: overrides.status ?? "PENDENTE",
    subtotal: 20,
    frete: 5,
    total: 25,
    metodoPgto: overrides.metodoPgto ?? "PIX",
    itens: [],
    distanciaMetros: 1000,
    notificadoGeofence: false,
    criadoEm: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("Auditoria Checkout, Pagamentos e Endereço (TDD)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    delete window.MercadoPago;
    document.querySelectorAll('script[src="https://sdk.mercadopago.com/js/v2"]').forEach((el) => {
      el.remove();
    });
  });

  describe("MercadoPagoCardForm", () => {
    let capturedOnSubmit:
      | ((data: {
          token?: string;
          payment_method_id?: string;
          payer?: { email?: string; identification?: { type?: string; number?: string } };
        }) => Promise<void> | void)
      | null = null;
    let capturedCallbacks: { onReady?: () => void } | null = null;

    beforeEach(() => {
      capturedOnSubmit = null;
      capturedCallbacks = null;
      window.MercadoPago = vi.fn().mockImplementation(function MercadoPagoMock() {
        return {
          bricks: () => ({
            create: async (
              _type: string,
              _containerId: string,
              settings: {
                callbacks?: {
                  onReady?: () => void;
                  onSubmit?: (data: {
                    token?: string;
                    payment_method_id?: string;
                  }) => Promise<void> | void;
                };
              },
            ) => {
              capturedCallbacks = settings.callbacks ?? null;
              capturedOnSubmit = settings.callbacks?.onSubmit ?? null;
              capturedCallbacks?.onReady?.();
              return { unmount: vi.fn(), update: vi.fn() };
            },
          }),
        };
      }) as unknown as NonNullable<typeof window.MercadoPago>;
    });

    it("impede double submit concorrente enquanto onBeforeSubmit assíncrono está aguardando", async () => {
      let resolveBefore!: (v: boolean) => void;
      const onBeforeSubmit = vi.fn(
        () =>
          new Promise<boolean>((resolve) => {
            resolveBefore = resolve;
          }),
      );

      const fetchMock = vi.fn(async () => {
        return new Response(
          JSON.stringify({ ok: true, approved: true, mpPaymentId: "mp-123", status: "approved" }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      });
      globalThis.fetch = fetchMock as unknown as typeof fetch;
      const onPaymentSuccess = vi.fn();

      // Garante MP_PUBLIC_KEY via stub se necessário; só roda create se MP_PUBLIC_KEY estiver ativo
      render(
        <MercadoPagoCardForm
          amount={50}
          description="Teste"
          onBeforeSubmit={onBeforeSubmit}
          onPaymentSuccess={onPaymentSuccess}
        />,
      );

      await waitFor(() => expect(capturedOnSubmit).not.toBeNull());

      const p1 = capturedOnSubmit!({ token: "tok_valid_123456", payment_method_id: "visa" });
      const p2 = capturedOnSubmit!({ token: "tok_valid_123456", payment_method_id: "visa" });

      await waitFor(() => expect(onBeforeSubmit).toHaveBeenCalledTimes(1));
      resolveBefore(true);
      await act(async () => {
        await Promise.all([p1, p2]);
      });

      expect(onBeforeSubmit).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(onPaymentSuccess).toHaveBeenCalledTimes(1);
    });

    it("bloqueia envio sem token de cartão válido e exibe erro claro", async () => {
      const fetchMock = vi.fn();
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      render(
        <MercadoPagoCardForm
          amount={50}
          description="Teste"
          onPaymentSuccess={vi.fn()}
        />,
      );

      await waitFor(() => expect(capturedOnSubmit).not.toBeNull());

      await act(async () => {
        await capturedOnSubmit!({ token: "", payment_method_id: "visa" });
      });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent(/Não foi possível validar os dados do cartão/i);
    });

    it("remove <script> falho do DOM ao dar erro para permitir nova tentativa via preloadMercadoPagoSdk", async () => {
      delete window.MercadoPago;

      const p1 = preloadMercadoPagoSdk();
      const script1 = document.querySelector<HTMLScriptElement>(
        'script[src="https://sdk.mercadopago.com/js/v2"]',
      );
      expect(script1).not.toBeNull();
      script1!.dispatchEvent(new Event("error"));
      await expect(p1).rejects.toThrow(/Falha ao carregar SDK/i);

      // Script falho deve ter sido removido para não travar a próxima tentativa
      expect(
        document.querySelector('script[src="https://sdk.mercadopago.com/js/v2"]'),
      ).toBeNull();

      const p2 = preloadMercadoPagoSdk();
      const script2 = document.querySelector<HTMLScriptElement>(
        'script[src="https://sdk.mercadopago.com/js/v2"]',
      );
      expect(script2).not.toBeNull();
      script2!.dispatchEvent(new Event("load"));
      await expect(p2).resolves.toBeUndefined();
    });
  });

  describe("PixQrCode", () => {
    it("trata margin NaN e size inválido com fallback seguro sem gerar viewBox NaN", () => {
      const payload = generatePixPayload(25);
      render(<PixQrCode value={payload} size={Number.NaN} margin={Number.NaN} />);
      const svg = screen.getByRole("img", { name: "QR Code Pix" });
      expect(svg.getAttribute("viewBox")).not.toContain("NaN");
      expect(svg.getAttribute("width")).toBe("176");
      expect(svg.getAttribute("height")).toBe("176");
    });
  });

  describe("payments.ts", () => {
    it("não emite campo 54 com valor 0.00 quando amount é resíduo de float < 0.005", () => {
      const payload = generatePixPayload(0.001);
      expect(payload).not.toContain("54040.00");
      const valid = generatePixPayload(19.99);
      expect(valid).toContain("540519.99");
    });

    it("preserva ESTORNO_SOLICITADO e reencaminha FALHA_ESTORNO em prepareCancellationPaymentState", () => {
      const inProgressOrder = makeBaseOrder({
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "ESTORNO_SOLICITADO",
          externalPaymentId: "999111",
        },
      });
      expect(prepareCancellationPaymentState(inProgressOrder).status).toBe("ESTORNO_SOLICITADO");

      const failedOrder = makeBaseOrder({
        pagamento: {
          gateway: "MERCADO_PAGO",
          status: "FALHA_ESTORNO",
          externalPaymentId: "999222",
        },
      });
      expect(prepareCancellationPaymentState(failedOrder).status).toBe("ESTORNO_SOLICITADO");
    });

    it("ignora localStorage corrompido (array) e chaves de prototype em refundTokens", () => {
      window.localStorage.setItem("adega_refund_tokens_v1", "[\"corrompido\"]");
      expect(getOrderRefundToken("toString")).toBeUndefined();
      saveOrderRefundToken("ped-1", "tok-abc");
      expect(getOrderRefundToken("ped-1")).toBe("tok-abc");
      expect(getOrderRefundToken("constructor")).toBeUndefined();
    });

    it("createMercadoPagoProxyAdapter trata payload 200 com ok:false como FALHA_ESTORNO", async () => {
      globalThis.fetch = vi.fn(async () => {
        return new Response(JSON.stringify({ ok: false, error: "Erro no gateway" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }) as unknown as typeof fetch;

      const adapter = createMercadoPagoProxyAdapter("/api/mercadopago/refund");
      const res = await adapter.refundPayment(
        makeBaseOrder({
          pagamento: {
            gateway: "MERCADO_PAGO",
            status: "PAGO",
            externalPaymentId: "12345",
          },
        }),
      );
      expect(res.ok).toBe(false);
      expect(res.status).toBe("FALHA_ESTORNO");
    });
  });

  describe("geocode.ts & addressPin.ts", () => {
    it("parseAppAddress ignora '•' dentro de parênteses sem corromper cidade/bairro", () => {
      const parsed = parseAppAddress(
        "Rua do Ancis, 182 • Jardim Boa Esperança - Hortolândia/SP (Ref: Portão • Casa) • CEP 13183-354",
      );
      expect(parsed.street).toBe("Rua do Ancis");
      expect(parsed.number).toBe("182");
      expect(parsed.bairro).toBe("Jardim Boa Esperança");
      expect(parsed.city).toBe("Hortolândia");
      expect(parsed.uf).toBe("SP");
      expect(parsed.cep).toBe("13183354");
    });

    it("getVerifiedAddressPin rejeita arrays corrompidos e chaves de prototype", () => {
      window.localStorage.setItem(VERIFIED_ADDRESS_PINS_STORAGE_KEY, "[]");
      expect(getVerifiedAddressPin("toString")).toBeNull();
      expect(getVerifiedAddressPin("constructor")).toBeNull();
    });

    it("shouldSnapPinToCustomerGps rejeita precisão GPS negativa", () => {
      expect(
        shouldSnapPinToCustomerGps({
          gpsLat: -22.849534,
          gpsLng: -47.199543,
          gpsAccuracyMeters: -5,
          anchorLat: -22.849534,
          anchorLng: -47.199543,
        }),
      ).toBe(false);
    });
  });

  describe("AddressPinMap", () => {
    it("não inicia watchPosition após desmontar enquanto getCurrentPosition está pendente", async () => {
      let pendingSuccess: PositionCallback | null = null;
      const getCurrentPosition = vi.fn((success: PositionCallback) => {
        pendingSuccess = success;
      });
      const watchPosition = vi.fn(() => 42);
      const clearWatch = vi.fn();

      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: { getCurrentPosition, watchPosition, clearWatch },
      });

      const { unmount } = render(
        <AddressPinMap
          lat={-22.849534}
          lng={-47.199543}
          requireConfirmation={true}
          isVerified={false}
          onConfirmPin={vi.fn()}
        />,
      );

      expect(getCurrentPosition).toHaveBeenCalledTimes(1);
      unmount();

      // Simula GPS resolvendo DEPOIS que o modal fechou / desmontou
      pendingSuccess!({
        coords: {
          latitude: -22.8496,
          longitude: -47.1996,
          accuracy: 12,
        } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);

      expect(watchPosition).not.toHaveBeenCalled();
    });

    it("aplica auto-snap GPS mesmo se getCurrentPosition resolver antes do mapa inicializar", async () => {
      const snappedLat = -22.850123;
      const snappedLng = -47.199987;

      const getCurrentPosition = vi.fn((success: PositionCallback) => {
        // Resolve sincronamente antes do dynamic import("leaflet") completar
        success({
          coords: {
            latitude: snappedLat,
            longitude: snappedLng,
            accuracy: 15,
          } as GeolocationCoordinates,
          timestamp: Date.now(),
        } as GeolocationPosition);
      });
      const watchPosition = vi.fn(() => 7);
      const clearWatch = vi.fn();

      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: { getCurrentPosition, watchPosition, clearWatch },
      });

      const onConfirmPin = vi.fn();
      const { unmount } = render(
        <AddressPinMap
          lat={-22.849534}
          lng={-47.199543}
          requireConfirmation={true}
          isVerified={false}
          onConfirmPin={onConfirmPin}
        />,
      );

      await waitFor(() => expect(screen.getByText(/Na sua localização/i)).toBeInTheDocument());

      fireEvent.click(screen.getByRole("button", { name: /Confirmar ponto/i }));
      expect(onConfirmPin).toHaveBeenCalledWith({ lat: snappedLat, lng: snappedLng });

      unmount();
      expect(clearWatch).toHaveBeenCalledWith(7);
    });
  });
});
