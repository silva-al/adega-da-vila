import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildCustomerUidSetCookie,
  createStaffSessionToken,
  SESSION_COOKIE_NAME,
} from "@/server/auth";
import { handleDataApi } from "@/server/data";

const BASE_ENV = {
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_ANON_KEY: "anon-key-public",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-key",
  AUTH_SESSION_SECRET: "a-very-strong-session-secret-with-32-chars-minimum",
  ADMIN_ACCESS_PIN: "9999",
  PEDIDOS_ACCESS_PIN: "2222",
  MOTOBOY_ACCESS_PIN: "3333",
};

function makeReq(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    origin?: string;
  } = {},
): Request {
  const headers = new Headers({
    origin: options.origin ?? "https://adegadavila19.com.br",
  });
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  return new Request(`https://adegadavila19.com.br${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
}

describe("Server Data API (/api/catalog/* e /api/orders/*)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("bloqueia escrita em /api/catalog/overrides sem sessão admin e aceita admin autenticado com service_role", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 201 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    // Sem cookie -> 401
    const unauth = await handleDataApi(
      makeReq("/api/catalog/overrides", {
        method: "POST",
        body: { productId: 1, price: 9.9 },
      }),
      BASE_ENV,
    );
    expect(unauth.status).toBe(401);

    // Sessão motoboy -> 403
    const motoToken = await createStaffSessionToken(BASE_ENV, "motoboy");
    const wrongRole = await handleDataApi(
      makeReq("/api/catalog/overrides", {
        method: "POST",
        cookie: `${SESSION_COOKIE_NAME}=${motoToken}`,
        body: { productId: 1, price: 9.9 },
      }),
      BASE_ENV,
    );
    expect(wrongRole.status).toBe(403);

    // Sessão admin com preço inválido / imagem perigosa -> 400
    const adminToken = await createStaffSessionToken(BASE_ENV, "admin");
    const badPayload = await handleDataApi(
      makeReq("/api/catalog/overrides", {
        method: "POST",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        body: { productId: 1, price: -5, image: "javascript:alert(1)" },
      }),
      BASE_ENV,
    );
    expect(badPayload.status).toBe(400);

    // Sessão admin válida -> 200 usando SUPABASE_SERVICE_ROLE_KEY
    const okRes = await handleDataApi(
      makeReq("/api/catalog/overrides", {
        method: "POST",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        body: { productId: 1, name: "Brahma 300ml", price: 7.995, available: true },
      }),
      BASE_ENV,
    );
    expect(okRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toContain("/rest/v1/product_overrides?on_conflict=product_id");
    expect((calledInit.headers as Record<string, string>)["apikey"]).toBe("service-role-secret-key");
    expect(JSON.parse(String(calledInit.body)).price).toBe(8);
  });

  it("retorna orientação clara se RLS bloquear escrita e SUPABASE_SERVICE_ROLE_KEY estiver ausente", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ code: "42501", message: "new row violates row-level security policy" }),
        { status: 403 },
      ),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const envWithoutService = { ...BASE_ENV, SUPABASE_SERVICE_ROLE_KEY: "" };
    const adminToken = await createStaffSessionToken(envWithoutService, "admin");
    const res = await handleDataApi(
      makeReq("/api/catalog/overrides", {
        method: "DELETE",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        body: { resetAll: true },
      }),
      envWithoutService,
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { message?: string };
    expect(body.message).toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("GET /api/orders/list exige sessão em scope=staff e anonimiza fila em scope=customer (LGPD)", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("status=in.")) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              {
                id: "other-order",
                status: "EM_ROTA",
                cliente: {
                  id: "other-user",
                  nome: "Fulano Secreto",
                  telefone: "19999990000",
                  endereco: "Rua Privada, 999",
                  lat: -22.86,
                  lng: -47.22,
                },
              },
            ]),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    // Staff sem cookie -> 401
    const staffDenied = await handleDataApi(makeReq("/api/orders/list?scope=staff"), BASE_ENV);
    expect(staffDenied.status).toBe(401);

    // Staff com cookie -> 200
    const pedidosToken = await createStaffSessionToken(BASE_ENV, "pedidos");
    const staffOk = await handleDataApi(
      makeReq("/api/orders/list?scope=staff", {
        cookie: `${SESSION_COOKIE_NAME}=${pedidosToken}`,
      }),
      BASE_ENV,
    );
    expect(staffOk.status).toBe(200);

    // Customer -> retorna fila sem PII e emite cookie assinado
    const custRes = await handleDataApi(makeReq("/api/orders/list?scope=customer"), BASE_ENV);
    expect(custRes.status).toBe(200);
    expect(custRes.headers.get("set-cookie")).toContain("adega_customer_uid=");
    const custJson = (await custRes.json()) as {
      routeQueueStops: Array<Record<string, unknown>>;
    };
    expect(custJson.routeQueueStops).toEqual([
      { id: "other-order", status: "EM_ROTA", lat: -22.86, lng: -47.22 },
    ]);
    expect(JSON.stringify(custJson.routeQueueStops)).not.toContain("Fulano Secreto");
    expect(JSON.stringify(custJson.routeQueueStops)).not.toContain("Rua Privada");
  });

  it("POST /api/orders/create impede forjar pedido online como PAGO e calcula código sequencial", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: "old-1", codigo: "#0042" }]), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response("", { status: 201 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await handleDataApi(
      makeReq("/api/orders/create", {
        method: "POST",
        body: {
          id: "ped_test_123",
          codigo: "#0000",
          metodo_pgto: "PIX",
          subtotal: 30,
          frete: 5,
          total: 35,
          cliente: {
            id: "fake-client",
            nome: "Maria",
            pagamento: { gateway: "MERCADO_PAGO", status: "PAGO" },
          },
          itens: [{ productId: 1, name: "Brahma", price: 10, qty: 3 }],
        },
      }),
      BASE_ENV,
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; codigo: string };
    expect(json.codigo).toBe("#0043");

    const [, insertInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    const savedRow = JSON.parse(String(insertInit.body)) as {
      status: string;
      codigo: string;
      cliente: { pagamento: { status: string } };
    };
    expect(savedRow.status).toBe("PENDENTE");
    expect(savedRow.codigo).toBe("#0043");
    expect(savedRow.cliente.pagamento.status).toBe("PENDENTE");
  });

  it("POST /api/orders/update bloqueia fraude de cliente e permite apenas dono cancelar pedido não entregue", async () => {
    const ownerUid = "cli-owner-123456";
    const ownerSetCookie = await buildCustomerUidSetCookie(
      makeReq("/api/orders/create"),
      BASE_ENV,
      ownerUid,
    );
    expect(ownerSetCookie).toBeTruthy();
    const ownerCookie = ownerSetCookie!.split(";")[0]!;

    const otherSetCookie = await buildCustomerUidSetCookie(
      makeReq("/api/orders/create"),
      BASE_ENV,
      "cli-attacker-9999",
    );
    expect(otherSetCookie).toBeTruthy();
    const attackerCookie = otherSetCookie!.split(";")[0]!;

    // 1) Cliente tentando promover pagamento para PAGO -> 403 imediato
    const paySpoof = await handleDataApi(
      makeReq("/api/orders/update", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          orderId: "ped_owned_1",
          mode: "customer_payment_meta",
          paymentMeta: { status: "PAGO" },
        },
      }),
      BASE_ENV,
    );
    expect(paySpoof.status).toBe(403);

    // 2) Cliente tentando alterar status para EM_ROTA sem sessão staff -> 401
    const staffEscalation = await handleDataApi(
      makeReq("/api/orders/update", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          orderId: "ped_owned_1",
          mode: "patch",
          patch: { status: "EM_ROTA" },
        },
      }),
      BASE_ENV,
    );
    expect(staffEscalation.status).toBe(401);

    // 3) Atacante tentando cancelar pedido de outro cliente -> 403
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([{ id: "ped_owned_1", status: "PENDENTE", cliente: { id: ownerUid } }]),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const cancelOther = await handleDataApi(
      makeReq("/api/orders/update", {
        method: "POST",
        cookie: attackerCookie,
        body: {
          orderId: "ped_owned_1",
          mode: "patch",
          patch: { status: "CANCELADO" },
        },
      }),
      BASE_ENV,
    );
    expect(cancelOther.status).toBe(403);

    // 4) Dono tentando cancelar pedido já ENTREGUE -> 409
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([{ id: "ped_owned_1", status: "ENTREGUE", cliente: { id: ownerUid } }]),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const cancelDelivered = await handleDataApi(
      makeReq("/api/orders/update", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          orderId: "ped_owned_1",
          mode: "patch",
          patch: { status: "CANCELADO" },
        },
      }),
      BASE_ENV,
    );
    expect(cancelDelivered.status).toBe(409);

    // 5) Dono cancelando pedido PENDENTE -> 200
    const ownerCancelFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ id: "ped_owned_1", status: "PENDENTE", cliente: { id: ownerUid } }]),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    globalThis.fetch = ownerCancelFetch as unknown as typeof fetch;

    const cancelOk = await handleDataApi(
      makeReq("/api/orders/update", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          orderId: "ped_owned_1",
          mode: "patch",
          patch: { status: "CANCELADO" },
        },
      }),
      BASE_ENV,
    );
    expect(cancelOk.status).toBe(200);
  });

  it("DELETE /api/orders exige sessão staff autenticada", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const unauth = await handleDataApi(
      makeReq("/api/orders", { method: "DELETE", body: { orderId: "ped_123" } }),
      BASE_ENV,
    );
    expect(unauth.status).toBe(401);

    const pedidosToken = await createStaffSessionToken(BASE_ENV, "pedidos");
    const ok = await handleDataApi(
      makeReq("/api/orders", {
        method: "DELETE",
        cookie: `${SESSION_COOKIE_NAME}=${pedidosToken}`,
        body: { clearCancelled: true },
      }),
      BASE_ENV,
    );
    expect(ok.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain("status=eq.CANCELADO");
  });

  it("suporta chave moderna sb_secret_ do Supabase sem enviar Authorization Bearer inválido", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 201 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const envModern = {
      ...BASE_ENV,
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_modern_key_example_123",
    };
    const adminToken = await createStaffSessionToken(envModern, "admin");
    const res = await handleDataApi(
      makeReq("/api/catalog/overrides", {
        method: "POST",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        body: { productId: 2, price: 14.5 },
      }),
      envModern,
    );
    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const hdrs = init.headers as Record<string, string>;
    expect(hdrs["apikey"]).toBe("sb_secret_modern_key_example_123");
    expect(hdrs["Authorization"]).toBeUndefined();
  });

  it("permite salvar Combo VIP com metadados grandes em volume (fotos de sabores em base64 > 16KB)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 201 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const adminToken = await createStaffSessionToken(BASE_ENV, "admin");
    const bigVolumeMeta = JSON.stringify({
      comboPrice: 189.9,
      comboBalyOptions: [
        { name: "Melancia", image: `data:image/webp;base64,${"A".repeat(40_000)}` },
      ],
      comboIceOptions: [
        { name: "Coco", image: `data:image/webp;base64,${"B".repeat(40_000)}` },
      ],
    });
    const res = await handleDataApi(
      makeReq("/api/catalog/overrides", {
        method: "POST",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        body: {
          productId: 401,
          name: "Vodka Absolut 1L",
          price: 129.9,
          volume: bigVolumeMeta,
          available: true,
        },
      }),
      BASE_ENV,
    );
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
