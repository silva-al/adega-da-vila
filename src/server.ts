import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { handleAuthApi } from "./server/auth";
import { handleDataApi } from "./server/data";
import { handleMercadoPagoApi } from "./server/mercadopago";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://sdk.mercadopago.com https://http2.mlstatic.com https://*.mercadopago.com https://*.mercadopago.com.br https://*.mercadolivre.com https://*.mercadolivre.com.br https://*.mercadolibre.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.mlstatic.com https://*.mercadopago.com https://*.mercadopago.com.br",
  "font-src 'self' data: https://fonts.gstatic.com https://*.mlstatic.com",
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://server.arcgisonline.com https://*.mlstatic.com https://*.mercadopago.com https://*.mercadopago.com.br https://*.supabase.co https:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.mercadopago.com https://sdk.mercadopago.com https://*.mercadopago.com https://*.mercadopago.com.br https://*.mercadolivre.com https://*.mercadolivre.com.br https://*.mercadolibre.com https://*.mlstatic.com https://viacep.com.br https://brasilapi.com.br https://cep.awesomeapi.com.br https://photon.komoot.io https://nominatim.openstreetmap.org https://router.project-osrm.org https://api.open-meteo.com",
  "frame-src 'self' https://*.mercadopago.com https://*.mercadopago.com.br https://*.mercadolivre.com https://*.mercadolivre.com.br https://*.mercadolibre.com https://*.mlstatic.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  headers.set(
    "Permissions-Policy",
    'geolocation=(self), camera=(), microphone=(), payment=(self "https://*.mercadopago.com" "https://*.mercadolivre.com")',
  );
  headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith("/api/auth/")) {
        const authRes = await handleAuthApi(
          request,
          env as Record<string, unknown> | undefined,
        );
        return applySecurityHeaders(authRes);
      }
      if (url.pathname.startsWith("/api/mercadopago/")) {
        const apiRes = await handleMercadoPagoApi(
          request,
          env as Record<string, unknown> | undefined,
        );
        return applySecurityHeaders(apiRes);
      }
      if (
        url.pathname.startsWith("/api/catalog/") ||
        url.pathname === "/api/orders" ||
        url.pathname.startsWith("/api/orders/")
      ) {
        const dataRes = await handleDataApi(
          request,
          env as Record<string, unknown> | undefined,
        );
        return applySecurityHeaders(dataRes);
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      return applySecurityHeaders(normalized);
    } catch (error) {
      console.error(error);
      let isApiRequest = false;
      try {
        isApiRequest = new URL(request.url).pathname.startsWith("/api/");
      } catch {
        // ignore invalid URL
      }
      if (isApiRequest) {
        return applySecurityHeaders(
          new Response(JSON.stringify({ ok: false, error: "Erro interno no servidor." }), {
            status: 500,
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "no-store",
            },
          }),
        );
      }
      return applySecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          },
        }),
      );
    }
  },
};
