type EnvLike = Record<string, unknown> | undefined;

function readEnv(env: EnvLike, key: string): string {
  const fromBinding = env && typeof env[key] === "string" ? (env[key] as string) : "";
  if (fromBinding) return fromBinding.trim();
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return (process.env[key] ?? "").trim();
  }
  return "";
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface CreateOrderBody {
  orderId?: string;
  orderCode?: string;
  amount?: number;
  description?: string;
  token?: string;
  paymentMethodId?: string;
  paymentTypeId?: string;
  installments?: number;
  issuerId?: string;
  payerEmail?: string;
  identificationType?: string;
  identificationNumber?: string;
}

interface MercadoPagoOrderResponse {
  id?: string;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  transactions?: {
    payments?: Array<{
      id?: string;
      status?: string;
      status_detail?: string;
    }>;
  };
  errors?: Array<{ message?: string; code?: string }>;
  message?: string;
}

async function handleCreateOrder(request: Request, env: EnvLike): Promise<Response> {
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse(
      { ok: false, error: "MP_ACCESS_TOKEN não configurado no servidor." },
      500,
    );
  }

  let body: CreateOrderBody;
  try {
    body = (await request.json()) as CreateOrderBody;
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
  }

  const amount = Number(body.amount);
  const token = (body.token ?? "").trim();
  const paymentMethodId = (body.paymentMethodId ?? "").trim();
  const paymentTypeId = (body.paymentTypeId ?? "credit_card").trim() || "credit_card";
  const orderId = (body.orderId ?? `ped-${Date.now()}`).trim();

  if (!Number.isFinite(amount) || amount <= 0 || !token || !paymentMethodId) {
    return jsonResponse(
      { ok: false, error: "Dados de pagamento incompletos (valor, token ou bandeira)." },
      400,
    );
  }

  const amountStr = amount.toFixed(2);
  const payerEmail = (body.payerEmail ?? "").trim() || "cliente@adegadavila.com.br";
  const idNumber = (body.identificationNumber ?? "").replace(/\D/g, "");
  const idType = (body.identificationType ?? "CPF").trim() || "CPF";

  const origin = new URL(request.url).origin;
  const isPublicHttps = origin.startsWith("https://") && !origin.includes("localhost");

  const mpPayload: Record<string, unknown> = {
    type: "online",
    processing_mode: "automatic",
    external_reference: orderId,
    total_amount: amountStr,
    description: (body.description ?? `Pedido ${body.orderCode ?? orderId} - Adega da Vila`).slice(
      0,
      200,
    ),
    ...(isPublicHttps ? { notification_url: `${origin}/api/mercadopago/webhook` } : {}),
    transactions: {
      payments: [
        {
          amount: amountStr,
          payment_method: {
            id: paymentMethodId,
            type: paymentTypeId,
            token,
            installments: Math.max(1, Math.min(12, Number(body.installments) || 1)),
            ...(body.issuerId ? { issuer_id: String(body.issuerId) } : {}),
          },
        },
      ],
    },
    payer: {
      email: payerEmail,
      ...(idNumber
        ? {
            identification: {
              type: idType,
              number: idNumber,
            },
          }
        : {}),
    },
  };

  const mpRes = await fetch("https://api.mercadopago.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": createIdempotencyKey(),
    },
    body: JSON.stringify(mpPayload),
  });

  const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse;

  if (!mpRes.ok) {
    const firstErr = mpData.errors?.[0]?.message || mpData.message || `HTTP ${mpRes.status}`;
    return jsonResponse(
      {
        ok: false,
        error: firstErr,
        details: mpData,
      },
      mpRes.status >= 400 && mpRes.status < 500 ? 400 : 502,
    );
  }

  const firstPayment = mpData.transactions?.payments?.[0];
  const orderStatus = (mpData.status ?? "").toLowerCase();
  const paymentStatus = (firstPayment?.status ?? "").toLowerCase();
  const statusDetail = firstPayment?.status_detail || mpData.status_detail || "";

  const approved =
    orderStatus === "processed" ||
    orderStatus === "approved" ||
    paymentStatus === "processed" ||
    paymentStatus === "approved";

  const rejected =
    orderStatus === "failed" ||
    orderStatus === "cancelled" ||
    orderStatus === "rejected" ||
    paymentStatus === "failed" ||
    paymentStatus === "rejected";

  if (rejected) {
    return jsonResponse(
      {
        ok: false,
        approved: false,
        mpOrderId: mpData.id,
        mpPaymentId: firstPayment?.id,
        status: paymentStatus || orderStatus,
        statusDetail,
        error: "Pagamento recusado pela operadora do cartão. Verifique os dados ou tente outro cartão.",
      },
      402,
    );
  }

  return jsonResponse({
    ok: true,
    approved,
    mpOrderId: mpData.id,
    mpPaymentId: firstPayment?.id,
    status: paymentStatus || orderStatus || "in_process",
    statusDetail,
  });
}

async function handleRefund(request: Request, env: EnvLike): Promise<Response> {
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ ok: false, error: "MP_ACCESS_TOKEN não configurado." }, 500);
  }

  let body: { paymentId?: string; orderId?: string; reason?: string };
  try {
    body = (await request.json()) as { paymentId?: string; orderId?: string; reason?: string };
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
  }

  const externalId = (body.paymentId ?? "").trim();
  if (!externalId) {
    return jsonResponse({ ok: false, error: "paymentId obrigatório." }, 400);
  }

  // Orders API usa IDs prefixados com ORD... (ou fallback para /v1/payments/{id}/refunds se numérico)
  const isLegacyNumericPayment = /^\d+$/.test(externalId);
  const endpoint = isLegacyNumericPayment
    ? `https://api.mercadopago.com/v1/payments/${encodeURIComponent(externalId)}/refunds`
    : `https://api.mercadopago.com/v1/orders/${encodeURIComponent(externalId)}/refund`;

  const mpRes = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": createIdempotencyKey(),
    },
    body: JSON.stringify({}),
  });

  const data = (await mpRes.json().catch(() => ({}))) as {
    id?: string | number;
    status?: string;
    message?: string;
    errors?: Array<{ message?: string }>;
  };

  if (!mpRes.ok) {
    const errMsg = data.errors?.[0]?.message || data.message || `HTTP ${mpRes.status}`;
    return jsonResponse({ ok: false, error: errMsg }, 502);
  }

  return jsonResponse({
    ok: true,
    refundId: data.id ? String(data.id) : undefined,
    status: data.status ?? "refunded",
  });
}

async function syncOrderPaymentToSupabase(
  env: EnvLike,
  externalReference: string,
  mpOrderId: string,
  mpStatus: string,
): Promise<void> {
  const supabaseUrl = readEnv(env, "VITE_SUPABASE_URL");
  const supabaseKey = readEnv(env, "VITE_SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseKey || !externalReference) return;

  const normalized = mpStatus.toLowerCase();
  let paymentStatus: "PAGO" | "ESTORNADO" | "PENDENTE" = "PENDENTE";
  if (normalized === "processed" || normalized === "approved") {
    paymentStatus = "PAGO";
  } else if (normalized === "refunded" || normalized === "cancelled") {
    paymentStatus = "ESTORNADO";
  }

  const selectUrl = `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(externalReference)}&select=id,pagamento`;
  const existingRes = await fetch(selectUrl, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
    },
  });
  if (!existingRes.ok) return;

  const rows = (await existingRes.json().catch(() => [])) as Array<{
    id?: string;
    pagamento?: Record<string, unknown>;
  }>;
  const row = rows[0];
  if (!row) return;

  const updatedPagamento = {
    ...(row.pagamento ?? {}),
    gateway: "MERCADO_PAGO",
    externalPaymentId: mpOrderId,
    status: paymentStatus,
    ...(paymentStatus === "PAGO"
      ? {
          paidAt: (row.pagamento as { paidAt?: string } | undefined)?.paidAt ?? new Date().toISOString(),
          refundMessage: "Pagamento confirmado automaticamente via Mercado Pago.",
        }
      : {}),
  };

  await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(externalReference)}`, {
    method: "PATCH",
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ pagamento: updatedPagamento }),
  });
}

async function handleWebhook(request: Request, env: EnvLike): Promise<Response> {
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ received: true, skipped: "no_token" });
  }

  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as {
    type?: string;
    topic?: string;
    action?: string;
    data?: { id?: string | number };
    id?: string | number;
  };

  const resourceId = String(body.data?.id ?? url.searchParams.get("data.id") ?? body.id ?? "").trim();
  const topic = (body.type ?? body.topic ?? url.searchParams.get("type") ?? "").toLowerCase();

  if (!resourceId) {
    return jsonResponse({ received: true });
  }

  try {
    const isPaymentTopic = topic === "payment" && /^\d+$/.test(resourceId);
    const lookupUrl = isPaymentTopic
      ? `https://api.mercadopago.com/v1/payments/${encodeURIComponent(resourceId)}`
      : `https://api.mercadopago.com/v1/orders/${encodeURIComponent(resourceId)}`;

    const mpRes = await fetch(lookupUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (mpRes.ok) {
      const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse;
      const extRef = (mpData.external_reference ?? "").trim();
      const status = mpData.status ?? mpData.transactions?.payments?.[0]?.status ?? "";
      if (extRef && status) {
        await syncOrderPaymentToSupabase(env, extRef, String(mpData.id ?? resourceId), status);
      }
    }
  } catch (err) {
    console.error("[MP Webhook]", err);
  }

  return jsonResponse({ received: true });
}

interface CreatePixBody {
  orderId?: string;
  orderCode?: string;
  amount?: number;
  description?: string;
  payerName?: string;
  payerEmail?: string;
  identificationType?: string;
  identificationNumber?: string;
}

interface MercadoPagoPaymentResponse {
  id?: string | number;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  date_of_expiration?: string;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
  message?: string;
  cause?: Array<{ description?: string; code?: string }>;
}

async function handleCreatePix(request: Request, env: EnvLike): Promise<Response> {
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse(
      { ok: false, error: "MP_ACCESS_TOKEN não configurado no servidor." },
      500,
    );
  }

  let body: CreatePixBody;
  try {
    body = (await request.json()) as CreatePixBody;
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
  }

  const amount = Number(body.amount);
  const orderId = (body.orderId ?? `ped-${Date.now()}`).trim();
  if (!Number.isFinite(amount) || amount <= 0) {
    return jsonResponse({ ok: false, error: "Valor do Pix inválido." }, 400);
  }

  const payerEmail = (body.payerEmail ?? "").trim() || "cliente@adegadavila19.com.br";
  const firstName = (body.payerName ?? "").trim().split(/\s+/)[0] || "Cliente";
  const idNumber = (body.identificationNumber ?? "").replace(/\D/g, "");
  const idType = (body.identificationType ?? "CPF").trim() || "CPF";

  const origin = new URL(request.url).origin;
  const isPublicHttps = origin.startsWith("https://") && !origin.includes("localhost");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const mpPayload: Record<string, unknown> = {
    transaction_amount: Number(amount.toFixed(2)),
    description: (body.description ?? `Pedido ${body.orderCode ?? orderId} - Adega da Vila`).slice(
      0,
      200,
    ),
    payment_method_id: "pix",
    external_reference: orderId,
    date_of_expiration: expiresAt,
    ...(isPublicHttps ? { notification_url: `${origin}/api/mercadopago/webhook` } : {}),
    payer: {
      email: payerEmail,
      first_name: firstName,
      ...(idNumber
        ? {
            identification: {
              type: idType,
              number: idNumber,
            },
          }
        : {}),
    },
  };

  const mpRes = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": createIdempotencyKey(),
    },
    body: JSON.stringify(mpPayload),
  });

  const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoPaymentResponse;
  if (!mpRes.ok || !mpData.id) {
    const firstErr =
      mpData.cause?.[0]?.description || mpData.message || `HTTP ${mpRes.status}`;
    return jsonResponse({ ok: false, error: firstErr, details: mpData }, 502);
  }

  const txData = mpData.point_of_interaction?.transaction_data;
  const qrCode = txData?.qr_code ?? "";
  if (!qrCode) {
    return jsonResponse(
      { ok: false, error: "Mercado Pago não retornou o código Pix Copia e Cola." },
      502,
    );
  }

  const normalizedStatus = (mpData.status ?? "pending").toLowerCase();
  const paid = normalizedStatus === "approved" || normalizedStatus === "processed";

  return jsonResponse({
    ok: true,
    paid,
    mpPaymentId: String(mpData.id),
    status: normalizedStatus,
    statusDetail: mpData.status_detail ?? "",
    qrCode,
    qrCodeBase64: txData?.qr_code_base64 ?? "",
    ticketUrl: txData?.ticket_url ?? "",
    expiresAt: mpData.date_of_expiration ?? expiresAt,
  });
}

async function handlePaymentStatus(request: Request, env: EnvLike): Promise<Response> {
  const accessToken = readEnv(env, "MP_ACCESS_TOKEN");
  if (!accessToken) {
    return jsonResponse({ ok: false, error: "MP_ACCESS_TOKEN não configurado." }, 500);
  }

  const url = new URL(request.url);
  const paymentId = (url.searchParams.get("paymentId") ?? "").trim();
  const orderId = (url.searchParams.get("orderId") ?? "").trim();

  if (!paymentId) {
    return jsonResponse({ ok: false, error: "paymentId obrigatório." }, 400);
  }

  const isOrderApi = paymentId.toUpperCase().startsWith("ORD");
  const lookupUrl = isOrderApi
    ? `https://api.mercadopago.com/v1/orders/${encodeURIComponent(paymentId)}`
    : `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`;

  const mpRes = await fetch(lookupUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!mpRes.ok) {
    return jsonResponse({ ok: false, error: `Erro ao consultar Mercado Pago (HTTP ${mpRes.status}).` }, 502);
  }

  const mpData = (await mpRes.json().catch(() => ({}))) as MercadoPagoOrderResponse & {
    status_detail?: string;
  };
  const rawStatus = (
    mpData.status ??
    mpData.transactions?.payments?.[0]?.status ??
    "pending"
  ).toLowerCase();
  const statusDetail =
    mpData.transactions?.payments?.[0]?.status_detail ?? mpData.status_detail ?? "";

  const paid = rawStatus === "approved" || rawStatus === "processed";
  const failed =
    rawStatus === "rejected" ||
    rawStatus === "cancelled" ||
    rawStatus === "expired" ||
    rawStatus === "failed";

  const resolvedOrderId = orderId || (mpData.external_reference ?? "").trim();
  if (resolvedOrderId && (paid || rawStatus === "refunded" || rawStatus === "cancelled")) {
    await syncOrderPaymentToSupabase(
      env,
      resolvedOrderId,
      String(mpData.id ?? paymentId),
      rawStatus,
    );
  }

  return jsonResponse({
    ok: true,
    paid,
    failed,
    status: rawStatus,
    statusDetail,
    mpPaymentId: String(mpData.id ?? paymentId),
  });
}

export async function handleMercadoPagoApi(request: Request, env: EnvLike): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/api/mercadopago/health" && request.method === "GET") {
    return jsonResponse({ ok: true, configured: Boolean(readEnv(env, "MP_ACCESS_TOKEN")) });
  }

  if (path === "/api/mercadopago/create-order" && request.method === "POST") {
    return handleCreateOrder(request, env);
  }

  if (path === "/api/mercadopago/create-pix" && request.method === "POST") {
    return handleCreatePix(request, env);
  }

  if (path === "/api/mercadopago/payment-status" && request.method === "GET") {
    return handlePaymentStatus(request, env);
  }

  if (path === "/api/mercadopago/refund" && request.method === "POST") {
    return handleRefund(request, env);
  }

  if (path === "/api/mercadopago/webhook" && request.method === "POST") {
    return handleWebhook(request, env);
  }

  return jsonResponse({ ok: false, error: "Endpoint não encontrado." }, 404);
}
