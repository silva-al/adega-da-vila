import type { PaymentMethod, Pedido } from "@/lib/store";

export const PIX_KEY = "68184839000160";
export const MP_PUBLIC_KEY = (import.meta.env["VITE_MP_PUBLIC_KEY"] ?? "").trim();
export const isMercadoPagoConfigured = Boolean(MP_PUBLIC_KEY);

const REFUND_TOKENS_STORAGE_KEY = "adega_refund_tokens_v1";
const utf8Encoder = new TextEncoder();

function sanitizePixAscii(value: string, maxLen: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

function tlv(id: string, value: string): string {
  const bytes = utf8Encoder.encode(value);
  if (bytes.length > 99) {
    // Trunca com segurança em bytes UTF-8 para respeitar o padrão EMV (tamanho 2 dígitos)
    let safe = value;
    while (utf8Encoder.encode(safe).length > 99 && safe.length > 0) {
      safe = safe.slice(0, -1);
    }
    const len = utf8Encoder.encode(safe).length;
    return `${id}${String(len).padStart(2, "0")}${safe}`;
  }
  return `${id}${String(bytes.length).padStart(2, "0")}${value}`;
}

function crc16Ccitt(payload: string): string {
  const bytes = utf8Encoder.encode(payload);
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= (bytes[i] ?? 0) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Gera o código Pix Copia e Cola (EMV BR Code) válido com CRC16-CCITT sobre bytes UTF-8.
 */
export function generatePixPayload(
  amount: number,
  pixKey = PIX_KEY,
  merchantName = "ADEGA DA VILA",
  merchantCity = "HORTOLANDIA",
): string {
  const cleanKey = pixKey.trim().slice(0, 77);
  const cleanName = sanitizePixAscii(merchantName, 25) || "ADEGA DA VILA";
  const cleanCity = sanitizePixAscii(merchantCity, 15) || "HORTOLANDIA";

  const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", cleanKey);
  const hasValidAmount = Number.isFinite(amount) && amount > 0 && amount <= 9999999.99;
  const amountField = hasValidAmount ? tlv("54", amount.toFixed(2)) : "";

  const payloadWithoutCrc =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    amountField +
    tlv("58", "BR") +
    tlv("59", cleanName) +
    tlv("60", cleanCity) +
    tlv("62", tlv("05", "***")) +
    "6304";

  return payloadWithoutCrc + crc16Ccitt(payloadWithoutCrc);
}

export function saveOrderRefundToken(orderId: string, token: string): void {
  if (typeof window === "undefined" || !orderId || !token) return;
  try {
    const raw = window.localStorage.getItem(REFUND_TOKENS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const entries = Object.entries({ ...map, [orderId]: token }).slice(-30);
    window.localStorage.setItem(REFUND_TOKENS_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage errors
  }
}

export function getOrderRefundToken(orderId: string): string | undefined {
  if (typeof window === "undefined" || !orderId) return undefined;
  try {
    const raw = window.localStorage.getItem(REFUND_TOKENS_STORAGE_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, unknown>;
    const token = map[orderId];
    return typeof token === "string" && token.trim() ? token.trim() : undefined;
  } catch {
    return undefined;
  }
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
  refundToken?: string;
  /** Quando true, consulta/cancela/estorna no gateway mesmo se o status local ainda era PENDENTE */
  checkPendingGateway?: boolean;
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
  refundPayment: (order: Pedido, options?: RefundRequestOptions) => Promise<RefundResult>;
}

let activeGatewayAdapter: PaymentGatewayAdapter | null = null;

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
 * Indica se o pedido exige confirmação online via API (Mercado Pago) antes de ir para a loja/motoboy
 * e ainda está aguardando a aprovação do pagamento.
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
 * Um pedido só aparece para o motoboy aceitar (/motoboy) depois que:
 * 1) O pagamento foi confirmado (ou é Pagar na entrega), E
 * 2) A dona da adega separou o pedido em `/pedidos` e clicou em "Enviar para o Motoboy" (status === "PREPARANDO").
 */
export function isOrderReleasedForMotoboy(order: Pedido): boolean {
  if (order.status !== "PREPARANDO") return false;
  return !isAwaitingOnlinePayment(order);
}

/**
 * Prepara imediatamente o estado de pagamento/estorno ao cancelar um pedido,
 * diferenciando PIX (devolução automática ao banco), Cartão (estorno na fatura) e Pagar na Entrega.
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

  if (prev?.status === "ESTORNADO") {
    return prev;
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

  const isManualGateway = (prev?.gateway ?? "MANUAL") === "MANUAL";
  const defaultMessage = isManualGateway
    ? "Pedido cancelado. Caso já tenha transferido via Pix manual, fale com a Adega no WhatsApp para devolução."
    : order.metodoPgto === "PIX"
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

  const canCheckPendingOnGateway = Boolean(
    options?.checkPendingGateway &&
      order.pagamento?.gateway === "MERCADO_PAGO" &&
      order.pagamento?.externalPaymentId,
  );

  if (
    !canCheckPendingOnGateway &&
    (order.pagamento?.status === "NAO_APLICAVEL" ||
      (order.pagamento?.gateway === "MERCADO_PAGO" &&
        order.pagamento?.status !== "PAGO" &&
        order.pagamento?.status !== "ESTORNO_SOLICITADO" &&
        order.pagamento?.status !== "FALHA_ESTORNO"))
  ) {
    return {
      ok: true,
      gateway: order.pagamento?.gateway ?? "MERCADO_PAGO",
      status: "NAO_APLICAVEL",
      message: "Pedido cancelado antes da confirmação do pagamento (sem cobrança).",
    };
  }

  const adapter =
    activeGatewayAdapter ??
    (order.pagamento?.gateway === "MERCADO_PAGO" && order.pagamento?.externalPaymentId
      ? createMercadoPagoProxyAdapter("/api/mercadopago/refund")
      : null);
  if (!adapter || !order.pagamento?.externalPaymentId) {
    return {
      ok: true,
      gateway: order.pagamento?.gateway ?? "MANUAL",
      status: "ESTORNO_SOLICITADO",
      message:
        order.metodoPgto === "PIX"
          ? "Caso já tenha realizado o Pix manual, entre em contato com a Adega para devolução."
          : "Estorno manual pendente de confirmação com a loja.",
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

      const refundToken = options?.refundToken ?? getOrderRefundToken(order.id);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25_000);
      const payload = JSON.stringify({
        orderId: order.id,
        orderCode: order.codigo,
        paymentId,
        reason: options?.reason ?? "Cancelado pelo cliente",
        ...(refundToken ? { refundToken } : {}),
      });

      let res: Response;
      try {
        try {
          res = await fetch(refundEndpoint, {
            method: "POST",
            credentials: "same-origin",
            keepalive: true,
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: payload,
          });
        } catch (err) {
          if (err instanceof TypeError) {
            res = await fetch(refundEndpoint, {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: payload,
            });
          } else {
            throw err;
          }
        }
      } finally {
        clearTimeout(timer);
      }

      if (!res.ok) {
        const parsedErr = (await res.json().catch(() => null)) as { error?: string } | null;
        return {
          ok: false,
          gateway: "MERCADO_PAGO",
          status: "FALHA_ESTORNO",
          message: "API de estorno retornou erro.",
          error: parsedErr?.error || `HTTP ${res.status}`,
        };
      }

      const data = (await res.json().catch(() => ({}))) as {
        refundId?: string;
        status?: string;
        notCharged?: boolean;
        cancelledBeforeCapture?: boolean;
      };
      if (data.notCharged) {
        if (data.cancelledBeforeCapture) {
          return {
            ok: true,
            gateway: "MERCADO_PAGO",
            status: "ESTORNADO",
            refundedAt: new Date().toISOString(),
            message:
              order.metodoPgto === "CARTAO_DEBITO"
                ? "Cobrança no cartão de débito cancelada na hora (sem débito na conta)."
                : "Autorização no cartão de crédito cancelada na hora (sem cobrança na fatura).",
          };
        }
        return {
          ok: true,
          gateway: "MERCADO_PAGO",
          status: "NAO_APLICAVEL",
          message: "Pedido cancelado antes da confirmação do pagamento (sem cobrança).",
        };
      }
      const refundedAt = new Date().toISOString();
      return {
        ok: true,
        gateway: "MERCADO_PAGO",
        status: "ESTORNADO",
        ...(data.refundId ? { refundId: data.refundId } : {}),
        refundedAt,
        message:
          order.metodoPgto === "PIX"
            ? "PIX devolvido na hora para a conta bancária do cliente."
            : order.metodoPgto === "CARTAO_DEBITO"
              ? "Estorno no cartão de débito confirmado na hora pelo Mercado Pago."
              : "Estorno no cartão de crédito confirmado na hora pelo Mercado Pago.",
      };
    },
  };
}

if (isMercadoPagoConfigured) {
  registerPaymentGatewayAdapter(createMercadoPagoProxyAdapter("/api/mercadopago/refund"));
}
