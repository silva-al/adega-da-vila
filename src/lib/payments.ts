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
  const amountCents = Number.isFinite(amount) ? Math.round(amount * 100) : 0;
  const hasValidAmount = amountCents > 0 && amountCents <= 999999999;
  const amountField = hasValidAmount ? tlv("54", (amountCents / 100).toFixed(2)) : "";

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
    const parsed = raw ? JSON.parse(raw) : null;
    const map =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, string>)
        : {};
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
    const map = JSON.parse(raw) as unknown;
    if (!map || typeof map !== "object" || Array.isArray(map)) return undefined;
    if (!Object.prototype.hasOwnProperty.call(map, orderId)) return undefined;
    const token = (map as Record<string, unknown>)[orderId];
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
 * e ainda está aguardando a aprovação REAL do pagamento.
 * Segurança nos dois lados: nenhum pedido PIX/Crédito/Débito online entra em preparação sem
 * status === "PAGO" E externalPaymentId válido registrado pelo gateway.
 */
export function isAwaitingOnlinePayment(order: Pedido): boolean {
  if (order.status === "CANCELADO" || order.status === "ENTREGUE") return false;

  const isOnlineMethod =
    order.metodoPgto === "PIX" ||
    order.metodoPgto === "CARTAO_CREDITO" ||
    order.metodoPgto === "CARTAO_DEBITO";

  const requiresOnlineConfirmation =
    order.pagamento?.gateway === "MERCADO_PAGO" || (isMercadoPagoConfigured && isOnlineMethod);
  if (!requiresOnlineConfirmation) return false;

  const hasVerifiedExternalId = Boolean(order.pagamento?.externalPaymentId?.trim());
  return order.pagamento?.status !== "PAGO" || !hasVerifiedExternalId;
}

/**
 * Texto transparente e tranquilizador exibido ao cliente sobre o andamento/prazo do reembolso
 * em cada forma de pagamento (PIX, Cartão de Débito e Cartão de Crédito).
 */
export function getRefundCustomerGuidance(metodoPgto: PaymentMethod): {
  methodLabel: string;
  inProgressTitle: string;
  inProgressSubtitle: string;
  completedTitle: string;
  completedTimeline: string;
} {
  if (metodoPgto === "PIX") {
    return {
      methodLabel: "PIX",
      inProgressTitle: "Seu reembolso via PIX está a caminho!",
      inProgressSubtitle:
        "Estamos devolvendo o valor automaticamente para a mesma conta bancária usada no pagamento.",
      completedTitle: "Reembolso via PIX enviado!",
      completedTimeline:
        "O valor foi devolvido pelo Mercado Pago para sua conta bancária — geralmente cai em instantes (até 15 min).",
    };
  }
  if (metodoPgto === "CARTAO_DEBITO") {
    return {
      methodLabel: "Cartão de Débito",
      inProgressTitle: "Seu reembolso no Débito está em andamento!",
      inProgressSubtitle:
        "Estamos solicitando o estorno imediato junto ao Mercado Pago e ao seu banco.",
      completedTitle: "Reembolso no Cartão de Débito confirmado!",
      completedTimeline:
        "Estorno enviado na hora pelo Mercado Pago — seu banco devolve o saldo na conta na hora ou em até 2 dias úteis.",
    };
  }
  return {
    methodLabel: "Cartão de Crédito",
    inProgressTitle: "Seu reembolso no Crédito está em andamento!",
    inProgressSubtitle:
      "Estamos solicitando o estorno imediato junto ao Mercado Pago e à operadora do seu cartão.",
    completedTitle: "Reembolso no Cartão de Crédito confirmado!",
    completedTimeline:
      "Estorno confirmado na hora pelo Mercado Pago — aparecerá como crédito na sua fatura conforme o fechamento do cartão.",
  };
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

  if (prev?.status === "ESTORNADO" || prev?.status === "ESTORNO_SOLICITADO") {
    return prev;
  }

  if (prev?.gateway === "MERCADO_PAGO" && prev?.status !== "PAGO") {
    // Se já existe cobrança criada no Mercado Pago (externalPaymentId), mantemos em
    // ESTORNO_SOLICITADO até o servidor confirmar cancelamento sem cobrança ou estorno real
    // (evita mascarar race-condition de pagamento aprovado no segundo anterior).
    if (prev.externalPaymentId && (prev.status === "PENDENTE" || prev.status === "FALHA_ESTORNO")) {
      return {
        ...prev,
        gateway: "MERCADO_PAGO",
        status: "ESTORNO_SOLICITADO",
        refundMethod,
        ...(options?.reason ? { refundReason: options.reason } : {}),
        cancelledBy: options?.cancelledBy ?? "CLIENTE",
        refundRequestedAt: now,
        refundMessage:
          order.metodoPgto === "PIX"
            ? "Cancelando cobrança e verificando seu reembolso via PIX em andamento..."
            : order.metodoPgto === "CARTAO_DEBITO"
              ? "Cancelando cobrança e verificando seu reembolso no cartão de débito..."
              : "Cancelando cobrança e verificando seu reembolso no cartão de crédito...",
      };
    }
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
      ? "Seu reembolso via PIX está em andamento — devolução automática para sua conta bancária."
      : order.metodoPgto === "CARTAO_DEBITO"
        ? "Seu reembolso no cartão de débito está em andamento — estorno automático solicitado."
        : "Seu reembolso no cartão de crédito está em andamento — estorno automático solicitado.";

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

  if (order.pagamento?.status === "ESTORNADO") {
    return {
      ok: true,
      gateway: order.pagamento.gateway ?? "MERCADO_PAGO",
      status: "ESTORNADO",
      ...(order.pagamento.refundId ? { refundId: order.pagamento.refundId } : {}),
      ...(order.pagamento.refundedAt ? { refundedAt: order.pagamento.refundedAt } : {}),
      message: order.pagamento.refundMessage || "Estorno já confirmado.",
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
      const timer = setTimeout(() => controller.abort(), 35_000);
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
        ok?: boolean;
        error?: string;
        refundId?: string;
        status?: string;
        notCharged?: boolean;
        cancelledBeforeCapture?: boolean;
      };
      if (data.ok === false) {
        return {
          ok: false,
          gateway: "MERCADO_PAGO",
          status: "FALHA_ESTORNO",
          message: "API de estorno retornou erro.",
          error: data.error || "REFUND_FAILED",
        };
      }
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
            ? "Seu PIX foi devolvido na hora para sua conta bancária."
            : order.metodoPgto === "CARTAO_DEBITO"
              ? "Seu estorno no cartão de débito foi confirmado na hora pelo Mercado Pago."
              : "Seu estorno no cartão de crédito foi confirmado na hora pelo Mercado Pago.",
      };
    },
  };
}

if (isMercadoPagoConfigured) {
  registerPaymentGatewayAdapter(createMercadoPagoProxyAdapter("/api/mercadopago/refund"));
}
