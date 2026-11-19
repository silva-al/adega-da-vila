import type { PaymentMethod, Pedido } from "@/lib/store";

export const PIX_KEY = "68184839000160";
export const MP_PUBLIC_KEY = (import.meta.env["VITE_MP_PUBLIC_KEY"] ?? "").trim();
export const isMercadoPagoConfigured = Boolean(MP_PUBLIC_KEY);

function tlv(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Gera o código Pix Copia e Cola (EMV BR Code) válido com CRC16-CCITT.
 */
export function generatePixPayload(
  amount: number,
  pixKey = PIX_KEY,
  merchantName = "ADEGA DA VILA",
  merchantCity = "SAO PAULO",
): string {
  const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", pixKey);
  const amountField = amount > 0 ? tlv("54", amount.toFixed(2)) : "";

  const payloadWithoutCrc =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    amountField +
    tlv("58", "BR") +
    tlv("59", merchantName.slice(0, 25)) +
    tlv("60", merchantCity.slice(0, 15)) +
    tlv("62", tlv("05", "***")) +
    "6304";

  return payloadWithoutCrc + crc16Ccitt(payloadWithoutCrc);
}

export type PaymentGateway = "MANUAL" | "MERCADO_PAGO" | "OUTRO";

export type PaymentRefundStatus =
  | "PENDENTE"
  | "PAGO"
  | "ESTORNO_SOLICITADO"
  | "ESTORNADO"
  | "FALHA_ESTORNO"
  | "NAO_APLICAVEL";

export type RefundDestinationType = "PIX_DEVOLUCAO_BANCO" | "ESTORNO_CARTAO" | "NENHUM";

export interface PaymentMetadata {
  gateway: PaymentGateway;
  status: PaymentRefundStatus;
  /** ID do pagamento retornado pelo Mercado Pago / provedor (ex: payment.id) */
  externalPaymentId?: string;
  /** ID do estorno/devolução retornado pela API ao cancelar */
  refundId?: string;
  refundMethod?: RefundDestinationType;
  refundReason?: string;
  cancelledBy?: "CLIENTE" | "MOTOBOY" | "LOJA";
  refundRequestedAt?: string;
  refundedAt?: string;
  paidAt?: string;
  refundError?: string;
  refundMessage?: string;
}

export interface RefundRequestOptions {
  reason?: string;
  cancelledBy?: "CLIENTE" | "MOTOBOY" | "LOJA";
}

export interface RefundResult {
  ok: boolean;
  gateway: PaymentGateway;
  status: PaymentRefundStatus;
  refundId?: string;
  refundedAt?: string;
  message: string;
  error?: string;
}

export interface PaymentGatewayAdapter {
  gateway: PaymentGateway;
  /**
   * Executa o estorno na API do provedor (ex: Mercado Pago /v1/payments/{id}/refunds).
   * Para PIX, a devolução volta automaticamente para a conta bancária de origem do cliente.
   * Para Cartão de Crédito, o estorno é lançado na fatura pela operadora.
   */
  refundPayment: (order: Pedido, options?: RefundRequestOptions) => Promise<RefundResult>;
}

let activeGatewayAdapter: PaymentGatewayAdapter | null = null;

/**
 * Registra o adaptador de pagamento ativo (ex.: Mercado Pago / Mercado Livre ou outro gateway).
 * Basta chamar uma vez na inicialização do app quando a API estiver configurada.
 */
export function registerPaymentGatewayAdapter(adapter: PaymentGatewayAdapter | null) {
  activeGatewayAdapter = adapter;
}

export function getRegisteredPaymentGatewayAdapter(): PaymentGatewayAdapter | null {
  return activeGatewayAdapter;
}

export function getRefundDestinationForMethod(metodoPgto: PaymentMethod): RefundDestinationType {
  if (metodoPgto === "PIX") return "PIX_DEVOLUCAO_BANCO";
  if (metodoPgto === "CARTAO_CREDITO" || metodoPgto === "CARTAO_DEBITO") return "ESTORNO_CARTAO";
  return "NENHUM";
}

export function createInitialPaymentMetadata(
  metodoPgto: PaymentMethod,
  gateway: PaymentGateway = "MANUAL",
  externalPaymentId?: string,
): PaymentMetadata {
  return {
    gateway,
    status:
      metodoPgto === "WHATSAPP" || metodoPgto === "PAGAR_NA_ENTREGA"
        ? "NAO_APLICAVEL"
        : "PENDENTE",
    ...(externalPaymentId ? { externalPaymentId } : {}),
  };
}

/**
 * Indica se o pedido exige confirmação online via API (Mercado Pago) antes de ir para o motoboy
 * e ainda está aguardando a aprovação do pagamento.
 * Pix direto para a chave Nubank da loja usa gateway MANUAL e não bloqueia pela API.
 */
export function isAwaitingOnlinePayment(order: Pedido): boolean {
  if (order.status === "CANCELADO" || order.status === "ENTREGUE") return false;
  if (order.status === "EM_ROTA" || order.status === "PROXIMO_500M") return false;

  const requiresOnlineConfirmation = order.pagamento?.gateway === "MERCADO_PAGO";
  if (!requiresOnlineConfirmation) return false;

  return order.pagamento?.status !== "PAGO";
}

/**
 * Um pedido é liberado para o painel de separação da loja (/pedidos) assim que:
 * - For Pagar na entrega (Maquininha / Dinheiro), OU
 * - For Pix / Cartão Online com status confirmado como "PAGO" pela API do Mercado Pago.
 */
export function isOrderReadyForStorePreparation(order: Pedido): boolean {
  if (order.status === "CANCELADO" || order.status === "ENTREGUE") return false;
  return !isAwaitingOnlinePayment(order);
}

/**
 * Um pedido aparece na tela do motoboy (/motoboy) assim que o pagamento for confirmado
 * (ou quando for Pagar na entrega), inicialmente na aba "Separar (Adega)" (status === "PENDENTE")
 * onde a dona da adega separa os itens e clica em "Liberar Pedido e Entregar p/ Motoboy"
 * (mudando para status === "PREPARANDO").
 */
export function isOrderReleasedForMotoboy(order: Pedido): boolean {
  if (order.status === "CANCELADO" || order.status === "ENTREGUE") return false;
  return !isAwaitingOnlinePayment(order);
}

/**
 * Prepara imediatamente o estado de pagamento/estorno ao cancelar um pedido,
 * diferenciando PIX (devolução automática ao banco), Cartão (estorno na fatura) e WhatsApp.
 */
export function prepareCancellationPaymentState(
  order: Pedido,
  options?: RefundRequestOptions,
): PaymentMetadata {
  const now = new Date().toISOString();
  const prev = order.pagamento;
  const refundMethod = getRefundDestinationForMethod(order.metodoPgto);

  if (order.metodoPgto === "WHATSAPP" || order.metodoPgto === "PAGAR_NA_ENTREGA") {
    return {
      gateway: prev?.gateway ?? "MANUAL",
      status: "NAO_APLICAVEL",
      refundMethod: "NENHUM",
      ...(options?.reason ? { refundReason: options.reason } : {}),
      cancelledBy: options?.cancelledBy ?? "CLIENTE",
      refundRequestedAt: now,
      refundMessage: "Pedido cancelado (sem cobrança online).",
    };
  }

  if (prev?.gateway === "MERCADO_PAGO" && prev?.status !== "PAGO") {
    return {
      ...prev,
      gateway: "MERCADO_PAGO",
      status: "NAO_APLICAVEL",
      refundMethod: "NENHUM",
      ...(options?.reason ? { refundReason: options.reason } : {}),
      cancelledBy: options?.cancelledBy ?? "CLIENTE",
      refundRequestedAt: now,
      refundMessage: "Pedido cancelado antes da confirmação do pagamento (sem cobrança).",
    };
  }

  const defaultMessage =
    order.metodoPgto === "PIX"
      ? "PIX: devolução automática para o banco do cliente solicitada."
      : order.metodoPgto === "CARTAO_DEBITO"
        ? "Cartão de Débito: estorno automático solicitado para a operadora."
        : "Cartão: estorno automático na fatura solicitado.";

  return {
    ...prev,
    gateway: prev?.gateway ?? activeGatewayAdapter?.gateway ?? "MANUAL",
    status: "ESTORNO_SOLICITADO",
    refundMethod,
    ...(options?.reason ? { refundReason: options.reason } : {}),
    cancelledBy: options?.cancelledBy ?? "CLIENTE",
    refundRequestedAt: now,
    refundMessage: defaultMessage,
  };
}

/**
 * Dispara o estorno automático no gateway configurado (Mercado Pago / outro provedor)
 * quando um pedido pago via PIX ou Cartão é cancelado.
 */
export async function requestAutomaticRefund(
  order: Pedido,
  options?: RefundRequestOptions,
): Promise<RefundResult> {
  if (order.metodoPgto === "WHATSAPP" || order.metodoPgto === "PAGAR_NA_ENTREGA") {
    return {
      ok: true,
      gateway: order.pagamento?.gateway ?? "MANUAL",
      status: "NAO_APLICAVEL",
      message: "Pedido sem pagamento online.",
    };
  }

  if (
    order.pagamento?.status === "NAO_APLICAVEL" ||
    (order.pagamento?.gateway === "MERCADO_PAGO" &&
      order.pagamento?.status !== "PAGO" &&
      order.pagamento?.status !== "ESTORNO_SOLICITADO")
  ) {
    return {
      ok: true,
      gateway: order.pagamento?.gateway ?? "MERCADO_PAGO",
      status: "NAO_APLICAVEL",
      message: "Pedido cancelado antes da confirmação do pagamento (sem cobrança).",
    };
  }

  const adapter = activeGatewayAdapter;
  if (!adapter || !order.pagamento?.externalPaymentId) {
    return {
      ok: true,
      gateway: order.pagamento?.gateway ?? "MANUAL",
      status: "ESTORNO_SOLICITADO",
      message:
        order.metodoPgto === "PIX"
          ? "Estorno do PIX preparado para envio automático ao banco assim que a API de pagamento for conectada."
          : "Estorno do cartão preparado para envio automático à operadora assim que a API de pagamento for conectada.",
    };
  }

  try {
    return await adapter.refundPayment(order, options);
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Erro ao solicitar estorno na API";
    return {
      ok: false,
      gateway: adapter.gateway,
      status: "FALHA_ESTORNO",
      message: "Falha ao processar estorno automático.",
      error: errorMessage,
    };
  }
}

/**
 * Exemplo pronto para Mercado Pago (Mercado Livre):
 * No seu endpoint backend (com MP_ACCESS_TOKEN no servidor), faça POST para:
 * https://api.mercadopago.com/v1/payments/{externalPaymentId}/refunds
 * e registre este adaptador com `registerPaymentGatewayAdapter(createMercadoPagoProxyAdapter())`.
 */
export function createMercadoPagoProxyAdapter(
  refundEndpoint = "/api/mercadopago/refund",
): PaymentGatewayAdapter {
  return {
    gateway: "MERCADO_PAGO",
    async refundPayment(order, options) {
      const paymentId = order.pagamento?.externalPaymentId;
      if (!paymentId) {
        return {
          ok: false,
          gateway: "MERCADO_PAGO",
          status: "FALHA_ESTORNO",
          message: "Pedido sem ID de pagamento externo do Mercado Pago.",
          error: "MISSING_EXTERNAL_PAYMENT_ID",
        };
      }

      const res = await fetch(refundEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          orderCode: order.codigo,
          paymentId,
          metodoPgto: order.metodoPgto,
          amount: order.total,
          reason: options?.reason ?? "Cancelado pelo cliente",
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return {
          ok: false,
          gateway: "MERCADO_PAGO",
          status: "FALHA_ESTORNO",
          message: "API de estorno retornou erro.",
          error: text || `HTTP ${res.status}`,
        };
      }

      const data = (await res.json().catch(() => ({}))) as {
        refundId?: string;
        status?: string;
      };
      const refundedAt = new Date().toISOString();
      return {
        ok: true,
        gateway: "MERCADO_PAGO",
        status: "ESTORNADO",
        ...(data.refundId ? { refundId: data.refundId } : {}),
        refundedAt,
        message:
          order.metodoPgto === "PIX"
            ? "PIX devolvido automaticamente para a conta bancária do cliente."
            : "Estorno no cartão confirmado pelo Mercado Pago.",
      };
    },
  };
}

if (isMercadoPagoConfigured) {
  registerPaymentGatewayAdapter(createMercadoPagoProxyAdapter("/api/mercadopago/refund"));
}
