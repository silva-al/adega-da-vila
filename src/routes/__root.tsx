import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="adega-card-premium w-full max-w-md rounded-3xl p-8 text-center">
        <div className="relative mx-auto mb-4 w-fit">
          <div className="absolute -inset-1 rounded-full bg-primary/35 blur-md" />
          <img
            src="/logo.png"
            alt="Adega da Vila"
            className="relative h-14 w-14 rounded-full border border-primary/50 object-cover shadow-md"
          />
        </div>
        <h1 className="tabular-price font-display text-7xl font-extrabold tracking-tight text-primary">
          404
        </h1>
        <h2 className="mt-3 font-display text-xl font-extrabold text-foreground">
          Página não encontrada
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="adega-btn-primary inline-flex items-center justify-center rounded-2xl px-6 py-3 text-sm font-black"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });

    // Auto-reload 1x se o navegador/PWA pediu um chunk JS antigo de antes do último deploy
    if (typeof window !== "undefined") {
      const msg = error instanceof Error ? error.message : String(error ?? "");
      const isChunkLoadErr =
        /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|error loading dynamically imported module/i.test(
          msg,
        );
      if (isChunkLoadErr) {
        try {
          const reloadKey = "adega_chunk_reload_at";
          const lastReload = Number(window.sessionStorage.getItem(reloadKey) ?? "0");
          if (Date.now() - lastReload > 15_000) {
            window.sessionStorage.setItem(reloadKey, String(Date.now()));
            window.location.reload();
          }
        } catch {
          // ignore storage errors
        }
      }
    }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="adega-card-premium w-full max-w-md rounded-3xl p-8 text-center">
        <h1 className="font-display text-xl font-extrabold tracking-tight text-foreground">
          Não foi possível carregar esta página
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Ocorreu um erro inesperado. Tente atualizar ou voltar para a página inicial.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="adega-btn-primary inline-flex items-center justify-center rounded-2xl px-5 py-2.5 text-sm font-black"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="adega-pill inline-flex items-center justify-center rounded-2xl px-5 py-2.5 text-sm font-bold text-foreground"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      { name: "theme-color", content: "#0e0b06" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "google", content: "notranslate" },
      { title: "Adega da Vila • Delivery de Bebidas (+18)" },
      {
        name: "description",
        content: "Delivery de Bebidas Geladas (+18) com Entrega Rápida via Pix ou Cartão",
      },
      { name: "author", content: "Adega da Vila" },
      { property: "og:title", content: "Adega da Vila • Delivery de Bebidas (+18)" },
      {
        property: "og:description",
        content: "Delivery de Bebidas Geladas (+18) com Entrega Rápida via Pix ou Cartão",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/logo.png" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/icon-192.png?v=4", sizes: "192x192", type: "image/png" },
      { rel: "shortcut icon", href: "/favicon.ico?v=4", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=4", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.json?v=4" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://sdk.mercadopago.com", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://api.mercadopago.com" },
      { rel: "dns-prefetch", href: "https://http2.mlstatic.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" translate="no">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Registra o Service Worker globalmente em qualquer rota (/, /pedidos, /motoboy, /admin)
  // para garantir notificações e instalação PWA mesmo quando um painel é aberto diretamente.
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.isSecureContext !== false &&
      typeof navigator !== "undefined" &&
      "serviceWorker" in navigator &&
      typeof navigator.serviceWorker?.register === "function"
    ) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
