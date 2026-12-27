import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Loader2, Lock, RotateCw } from "lucide-react";

import { MP_PUBLIC_KEY, saveOrderRefundToken } from "@/lib/payments";

type BrickController = {
  unmount: () => void;
  update?: (settings: Record<string, unknown>) => Promise<void> | void;
};

declare global {
  interface Window {
    MercadoPago?: new (
      publicKey: string,
      options?: { locale?: string },
    ) => {
      bricks: () => {
        create: (
          brickType: "cardPayment",
          containerId: string,
          settings: Record<string, unknown>,
        ) => Promise<BrickController>;
      };
    };
  }
}

let mpSdkPromise: Promise<void> | null = null;
let activeGlobalBrickController: BrickController | null = null;
let brickLifecycleQueue: Promise<void> = Promise.resolve();

function enqueueBrickLifecycle(task: () => Promise<void>): Promise<void> {
  const next = brickLifecycleQueue.then(task, task);
  brickLifecycleQueue = next.catch(() => undefined);
  return next;
}

function safeUnmountController(controller: BrickController | null) {
  if (!controller) return;
  try {
    controller.unmount();
  } catch {
    // ignore unmount errors
  }
  if (activeGlobalBrickController === controller) {
    activeGlobalBrickController = null;
  }
}

export function preloadMercadoPagoSdk(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.MercadoPago) return Promise.resolve();
  if (mpSdkPromise) return mpSdkPromise;

  mpSdkPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.mercadopago.com/js/v2"]',
    );
    if (existing && existing.dataset["mpStatus"] === "error") {
      existing.remove();
    } else if (existing) {
      if (window.MercadoPago) {
        resolve();
        return;
      }
      const timeoutId = window.setTimeout(() => {
        mpSdkPromise = null;
        existing.dataset["mpStatus"] = "error";
        existing.remove();
        reject(new Error("Tempo esgotado ao carregar SDK Mercado Pago"));
      }, 15_000);
      existing.addEventListener(
        "load",
        () => {
          window.clearTimeout(timeoutId);
          resolve();
        },
        { once: true },
      );
      existing.addEventListener(
        "error",
        () => {
          window.clearTimeout(timeoutId);
          mpSdkPromise = null;
          existing.dataset["mpStatus"] = "error";
          existing.remove();
          reject(new Error("Falha ao carregar SDK Mercado Pago"));
        },
        { once: true },
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.async = true;
    const timeoutId = window.setTimeout(() => {
      mpSdkPromise = null;
      script.dataset["mpStatus"] = "error";
      script.remove();
      reject(new Error("Tempo esgotado ao carregar SDK Mercado Pago"));
    }, 15_000);
    script.onload = () => {
      window.clearTimeout(timeoutId);
      resolve();
    };
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      mpSdkPromise = null;
      script.dataset["mpStatus"] = "error";
      script.remove();
      reject(new Error("Falha ao carregar SDK Mercado Pago"));
    };
    document.head.appendChild(script);
  });

  return mpSdkPromise;
}

function createMercadoPagoInstance() {
  if (!window.MercadoPago || !MP_PUBLIC_KEY) return null;
  return new window.MercadoPago(MP_PUBLIC_KEY, { locale: "pt-BR" });
}

const CREDIT_TO_DEBIT_METHOD: Record<string, string> = {
  visa: "debvisa",
  debvisa: "debvisa",
  master: "debmaster",
  debmaster: "debmaster",
  maestro: "maestro",
  elo: "debelo",
  debelo: "debelo",
  cabal: "debcabal",
  debcabal: "debcabal",
};

const DEBIT_TO_CREDIT_METHOD: Record<string, string> = {
  visa: "visa",
  debvisa: "visa",
  master: "master",
  debmaster: "master",
  elo: "elo",
  debelo: "elo",
  cabal: "cabal",
  debcabal: "cabal",
  amex: "amex",
  hipercard: "hipercard",
};

const CREDIT_ONLY_METHODS = new Set(["amex", "hipercard", "diners"]);
const DEBIT_ONLY_METHODS = new Set(["maestro"]);

export function enforceCardRailMethodId(
  rawMethodId: string | undefined,
  cardType: "credit" | "debit",
): { ok: true; paymentMethodId: string; paymentTypeId: "credit_card" | "debit_card" } | { ok: false; error: string } {
  const clean = (rawMethodId ?? "").trim().toLowerCase();
  if (!clean) {
    return {
      ok: false,
      error: "Não foi possível identificar a bandeira do cartão. Confira o número digitado.",
    };
  }
  if (cardType === "debit") {
    if (CREDIT_ONLY_METHODS.has(clean)) {
      return {
        ok: false,
        error:
          "Este cartão é exclusivo de Crédito. Para pagar no Débito, use um cartão com função débito (Visa, Mastercard ou Elo) ou mude para Crédito.",
      };
    }
    const mapped =
      CREDIT_TO_DEBIT_METHOD[clean] ?? (clean.startsWith("deb") ? clean : `deb${clean}`);
    return {
      ok: true,
      paymentMethodId: mapped,
      paymentTypeId: "debit_card",
    };
  }

  if (DEBIT_ONLY_METHODS.has(clean)) {
    return {
      ok: false,
      error:
        "Este cartão é exclusivo de Débito. Para pagar no Crédito, use um cartão com função crédito ou mude para Débito.",
    };
  }
  const mapped =
    DEBIT_TO_CREDIT_METHOD[clean] ?? (clean.startsWith("deb") ? clean.slice(3) : clean);
  return {
    ok: true,
    paymentMethodId: mapped,
    paymentTypeId: "credit_card",
  };
}

export interface MercadoPagoCardSuccess {
  orderId: string;
  mpOrderId: string;
  mpPaymentId?: string;
  approved: boolean;
  status: string;
  refundToken?: string;
}

interface MercadoPagoCardFormProps {
  amount: number;
  cardType?: "credit" | "debit";
  active?: boolean;
  items?: Array<{ productId: number; qty: number; isCombo?: boolean }>;
  disabled?: boolean;
  disabledReason?: string;
  description: string;
  customerUid?: string;
  payerName?: string;
  payerEmail?: string;
  onBeforeSubmit?: () => boolean | Promise<boolean>;
  onSubmittingChange?: (submitting: boolean) => void;
  onPaymentSuccess: (result: MercadoPagoCardSuccess) => void;
}

export function MercadoPagoCardForm({
  amount,
  cardType = "credit",
  active = true,
  items,
  disabled = false,
  disabledReason,
  description,
  customerUid,
  payerName,
  payerEmail,
  onBeforeSubmit,
  onSubmittingChange,
  onPaymentSuccess,
}: MercadoPagoCardFormProps) {
  const reactId = useId().replace(/:/g, "");
  const [retrySeed, setRetrySeed] = useState(0);
  const autoRetryCountRef = useRef(0);
  // Único containerId estável: não recria o Brick ao alternar entre Crédito e Débito (troca em 0ms)
  const containerId = `mp-card-brick-${reactId}-${retrySeed}`;
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const isMountedRef = useRef(true);
  const brickControllerRef = useRef<BrickController | null>(null);
  const amountRef = useRef(amount);
  amountRef.current = amount;
  const hasValidAmount = amount > 0;

  useEffect(() => {
    setErrorMsg(null);
  }, [cardType]);

  const callbacksRef = useRef({
    onBeforeSubmit,
    onSubmittingChange,
    onPaymentSuccess,
    description,
    customerUid,
    payerName,
    payerEmail,
    cardType,
    items,
    disabled,
  });
  callbacksRef.current = {
    items,
    onBeforeSubmit,
    onSubmittingChange,
    onPaymentSuccess,
    description,
    customerUid,
    payerName,
    payerEmail,
    cardType,
    disabled,
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!MP_PUBLIC_KEY || !hasValidAmount) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    let localController: BrickController | null = null;
    let retryTimer: number | null = null;

    setLoading(true);
    setErrorMsg(null);

    void enqueueBrickLifecycle(async () => {
      if (cancelled) return;

      if (activeGlobalBrickController) {
        safeUnmountController(activeGlobalBrickController);
        await new Promise((r) => window.setTimeout(r, 45));
      }
      if (cancelled) return;

      try {
        await preloadMercadoPagoSdk();
        if (cancelled) return;

        const containerEl = document.getElementById(containerId);
        if (!containerEl || !containerEl.isConnected) return;
        containerEl.replaceChildren();

        const mp = createMercadoPagoInstance();
        if (!mp) return;
        const bricksBuilder = mp.bricks();

        const controller = await bricksBuilder.create("cardPayment", containerId, {
          initialization: {
            amount: Number(Math.max(0.5, amountRef.current).toFixed(2)),
            ...(callbacksRef.current.payerEmail
              ? { payer: { email: callbacksRef.current.payerEmail } }
              : {}),
          },
          customization: {
            visual: {
              hideFormTitle: true,
              style: {
                theme: "dark",
              },
            },
            paymentMethods: {
              maxInstallments: 1,
              minInstallments: 1,
            },
          },
          callbacks: {
            onReady: () => {
              if (!cancelled && isMountedRef.current) {
                autoRetryCountRef.current = 0;
                setLoading(false);
                setErrorMsg(null);
              }
            },
            onError: (err: unknown) => {
              if (cancelled || !isMountedRef.current) return;
              const rawMsg =
                err && typeof err === "object" && "message" in err
                  ? String((err as { message?: unknown }).message)
                  : "Erro no formulário de cartão.";
              const cause =
                err && typeof err === "object" && "cause" in err
                  ? String((err as { cause?: unknown }).cause)
                  : "";
              const isSecureFieldsInitError =
                /secure fields/i.test(rawMsg) || /fields_setup_failed/i.test(cause);

              if (isSecureFieldsInitError && autoRetryCountRef.current < 2) {
                autoRetryCountRef.current += 1;
                const el = document.getElementById(containerId);
                if (el) el.replaceChildren();
                retryTimer = window.setTimeout(() => {
                  if (!cancelled && isMountedRef.current) {
                    setRetrySeed((s) => s + 1);
                  }
                }, 160);
                return;
              }

              setLoading(false);
              setErrorMsg(
                isSecureFieldsInitError
                  ? "Não foi possível carregar os campos seguros do cartão. Toque em Recarregar abaixo."
                  : rawMsg,
              );
            },
            onSubmit: async (cardFormData: {
              token?: string;
              payment_method_id?: string;
              payment_type_id?: string;
              installments?: number;
              issuer_id?: string | number;
              payer?: {
                email?: string;
                identification?: { type?: string; number?: string };
              };
            }) => {
              // Trava síncrona contra duplo clique / cobrança duplicada
              if (submittingRef.current || callbacksRef.current.disabled) return;
              const currentCardType = callbacksRef.current.cardType;
              const rail = enforceCardRailMethodId(cardFormData.payment_method_id, currentCardType);
              if (!rail.ok) {
                if (isMountedRef.current) {
                  setErrorMsg(rail.error);
                }
                return;
              }
              const cardToken =
                typeof cardFormData?.token === "string" ? cardFormData.token.trim() : "";
              if (cardToken.length < 6) {
                if (isMountedRef.current) {
                  setErrorMsg(
                    "Não foi possível validar os dados do cartão. Confira os campos e tente novamente.",
                  );
                }
                return;
              }

              submittingRef.current = true;
              setSubmitting(true);
              callbacksRef.current.onSubmittingChange?.(true);
              setErrorMsg(null);

              let timer: number | null = null;

              try {
                if (callbacksRef.current.onBeforeSubmit) {
                  let canProceed = false;
                  try {
                    canProceed = await Promise.resolve(callbacksRef.current.onBeforeSubmit());
                  } catch {
                    canProceed = false;
                  }
                  if (!canProceed) return;
                }

                const rand =
                  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                    ? crypto.randomUUID().slice(0, 6)
                    : Math.random().toString(36).slice(2, 8);
                const orderId = `ped-${Date.now()}-${rand}`;

                const controllerAbort = new AbortController();
                timer = window.setTimeout(() => controllerAbort.abort(), 25_000);

                const res = await fetch("/api/mercadopago/create-order", {
                  method: "POST",
                  credentials: "same-origin",
                  headers: { "Content-Type": "application/json" },
                  signal: controllerAbort.signal,
                  body: JSON.stringify({
                    orderId,
                    ...(callbacksRef.current.items?.length
                      ? { items: callbacksRef.current.items }
                      : {}),
                    ...(callbacksRef.current.customerUid
                      ? { customerUid: callbacksRef.current.customerUid }
                      : {}),
                    amount: Number(amountRef.current.toFixed(2)),
                    description: callbacksRef.current.description,
                    token: cardToken,
                    paymentMethodId: rail.paymentMethodId,
                    paymentTypeId: rail.paymentTypeId,
                    installments: 1,
                    ...(cardFormData.issuer_id != null
                      ? { issuerId: String(cardFormData.issuer_id) }
                      : {}),
                    payerName: callbacksRef.current.payerName,
                    ...(cardFormData.payer?.email || callbacksRef.current.payerEmail
                      ? {
                          payerEmail:
                            cardFormData.payer?.email || callbacksRef.current.payerEmail,
                        }
                      : {}),
                    identificationType: cardFormData.payer?.identification?.type ?? "CPF",
                    identificationNumber: cardFormData.payer?.identification?.number ?? "",
                  }),
                });

                const data = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  approved?: boolean;
                  mpOrderId?: string;
                  mpPaymentId?: string;
                  status?: string;
                  error?: string;
                  refundToken?: string;
                };

                if (!res.ok || !data.ok) {
                  if (isMountedRef.current) {
                    setErrorMsg(
                      data.error ||
                        "Não foi possível aprovar o cartão. Verifique os dados ou tente outro cartão.",
                    );
                  }
                  return;
                }

                const resolvedMpId = data.mpPaymentId || data.mpOrderId;
                if (!resolvedMpId) {
                  if (isMountedRef.current) {
                    setErrorMsg("Resposta incompleta do Mercado Pago. Tente novamente.");
                  }
                  return;
                }

                if (data.refundToken) {
                  saveOrderRefundToken(orderId, data.refundToken);
                }

                callbacksRef.current.onPaymentSuccess({
                  orderId,
                  mpOrderId: resolvedMpId,
                  mpPaymentId: resolvedMpId,
                  approved: Boolean(data.approved),
                  status: data.status || "in_process",
                  ...(data.refundToken ? { refundToken: data.refundToken } : {}),
                });
              } catch (err) {
                if (isMountedRef.current) {
                  const isTimeout = err instanceof Error && err.name === "AbortError";
                  setErrorMsg(
                    isTimeout
                      ? "Tempo esgotado ao comunicar com o Mercado Pago. Verifique seus pedidos antes de tentar novamente."
                      : "Erro de conexão ao processar pagamento. Tente novamente.",
                  );
                }
              } finally {
                if (timer !== null) {
                  window.clearTimeout(timer);
                }
                submittingRef.current = false;
                if (isMountedRef.current) {
                  setSubmitting(false);
                }
                callbacksRef.current.onSubmittingChange?.(false);
              }
            },
          },
        });

        if (cancelled) {
          safeUnmountController(controller);
          return;
        }
        localController = controller;
        activeGlobalBrickController = controller;
        brickControllerRef.current = controller;
        const latestAmount = Number(Math.max(0.5, amountRef.current).toFixed(2));
        if (controller.update && latestAmount > 0) {
          try {
            void Promise.resolve(controller.update({ amount: latestAmount })).catch(() => undefined);
          } catch {
            // ignore update errors right after mount
          }
        }
      } catch (err) {
        if (!cancelled && isMountedRef.current) {
          setLoading(false);
          setErrorMsg(err instanceof Error ? err.message : "Falha ao iniciar pagamento.");
        }
      }
    });

    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      brickControllerRef.current = null;
      const toUnmount = localController;
      localController = null;
      void enqueueBrickLifecycle(async () => {
        if (toUnmount) {
          safeUnmountController(toUnmount);
        }
      });
    };
  }, [containerId, hasValidAmount]);

  useEffect(() => {
    const controller = brickControllerRef.current;
    if (!controller?.update || amount <= 0) return;
    try {
      void Promise.resolve(controller.update({ amount: Number(amount.toFixed(2)) })).catch(
        () => undefined,
      );
    } catch {
      // ignore update errors while brick initializes
    }
  }, [amount]);

  if (!MP_PUBLIC_KEY) {
    return (
      <div
        className={
          active
            ? "rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200"
            : "sr-only"
        }
      >
        Chave pública do Mercado Pago não configurada (`VITE_MP_PUBLIC_KEY`).
      </div>
    );
  }

  return (
    <div
      aria-hidden={!active}
      inert={!active}
      className={
        active
          ? "adega-inset space-y-2.5 rounded-2xl p-3.5"
          : "pointer-events-none fixed -top-[9999px] -left-[9999px] w-[340px] overflow-hidden opacity-0"
      }
    >
      <div className="flex items-center justify-between text-xs font-extrabold text-foreground">
        <span className="text-sm font-black text-white">
          {cardType === "debit" ? "Débito" : "Crédito"}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
          <Lock className="h-3 w-3" /> Mercado Pago
        </span>
      </div>

      {disabled && disabledReason && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-200">
          {disabledReason}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-semibold text-destructive"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              autoRetryCountRef.current = 0;
              setErrorMsg(null);
              setLoading(true);
              setRetrySeed((s) => s + 1);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-destructive/40 bg-destructive/15 px-2.5 py-1 text-[10px] font-extrabold text-white transition hover:bg-destructive/25"
          >
            <RotateCw className="h-3 w-3" />
            <span>Recarregar</span>
          </button>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Carregando formulário seguro de cartão...</span>
        </div>
      )}

      <div className={disabled || submitting ? "pointer-events-none opacity-60" : ""}>
        <div key={containerId} id={containerId} />
      </div>

      {submitting && (
        <div className="flex items-center justify-center gap-2 text-xs font-semibold text-primary">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Processando pagamento no Mercado Pago...</span>
        </div>
      )}
    </div>
  );
}

export default MercadoPagoCardForm;
