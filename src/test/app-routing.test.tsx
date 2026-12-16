import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches all 4 application routes (/, /pedidos, /motoboy, /admin)", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    for (const path of ["/", "/pedidos", "/motoboy", "/admin"]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("configures PWA manifests for store (/), pedidos (/pedidos), and motoboy (/motoboy) with minimal-ui", () => {
    const cases = [
      { file: "public/manifest.json", id: "/", startUrl: "/", scope: "/" },
      {
        file: "public/manifest-pedidos.json",
        id: "/pedidos",
        startUrl: "/pedidos?source=pwa",
        scope: "/pedidos",
      },
      {
        file: "public/manifest-motoboy.json",
        id: "/motoboy",
        startUrl: "/motoboy?source=pwa",
        scope: "/motoboy",
      },
    ];

    for (const c of cases) {
      const raw = readFileSync(resolve(process.cwd(), c.file), "utf8");
      const manifest = JSON.parse(raw) as {
        id?: string;
        start_url?: string;
        scope?: string;
        display?: string;
        theme_color?: string;
        background_color?: string;
      };

      expect(manifest.id).toBe(c.id);
      expect(manifest.start_url).toBe(c.startUrl);
      expect(manifest.scope).toBe(c.scope);
      expect(manifest.display).toBe("minimal-ui");
      expect(manifest.theme_color).toBe("#0e0b06");
      expect(manifest.background_color).toBe("#0e0b06");
    }

    const rootRaw = readFileSync(resolve(process.cwd(), "src/routes/__root.tsx"), "utf8");
    expect(rootRaw).toContain("/manifest-pedidos.json");
    expect(rootRaw).toContain("/manifest-motoboy.json");
  });

  it("renders PWA install prompt banners in /pedidos and /motoboy and tracks motoboy live GPS", () => {
    const pedidosRaw = readFileSync(resolve(process.cwd(), "src/routes/pedidos.tsx"), "utf8");
    expect(pedidosRaw).toContain("<PwaInstallPrompt");
    expect(pedidosRaw).toContain("Baixe o App de Pedidos no celular!");

    const motoboyRaw = readFileSync(resolve(process.cwd(), "src/routes/motoboy.tsx"), "utf8");
    expect(motoboyRaw).toContain("<PwaInstallPrompt");
    expect(motoboyRaw).toContain("Baixe o App do Motoboy no celular!");
    expect(motoboyRaw).toContain("driverOriginParam");
    expect(motoboyRaw).toContain("setDriverLiveSnapshot");
  });

  it("registers fetch handler in public/sw.js and install prompt banner in store home without standalone popup", () => {
    const swRaw = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
    expect(swRaw).toContain('addEventListener("fetch"');
    expect(swRaw).toContain('addEventListener("notificationclick"');

    const indexRaw = readFileSync(resolve(process.cwd(), "src/routes/index.tsx"), "utf8");
    expect(indexRaw).toContain("beforeinstallprompt");
    expect(indexRaw).toContain("Baixe o App da Adega da Vila no celular!");
    expect(indexRaw).toContain('cardType={paymentMethod === "CARTAO_DEBITO" ? "debit" : "credit"}');
    expect(indexRaw).not.toContain('key="mp-brick-credit"');
    expect(indexRaw).not.toContain('key="mp-brick-debit"');
    expect(indexRaw).toContain("allowGeoRetry: !options?.silentFocus");
    expect(indexRaw).not.toContain("Copiar CNPJ");
    expect(indexRaw).toContain("Copiar Código Pix (Confirmação Automática)");
    expect(indexRaw).toContain("<PixQrCode");
    expect(indexRaw).not.toContain('<QrCode className="h-28 w-28"');
  });

  it("allows all CEP and geocoding providers in server CSP connect-src", () => {
    const serverRaw = readFileSync(resolve(process.cwd(), "src/server.ts"), "utf8");
    expect(serverRaw).toContain("https://viacep.com.br");
    expect(serverRaw).toContain("https://brasilapi.com.br");
    expect(serverRaw).toContain("https://cep.awesomeapi.com.br");
    expect(serverRaw).toContain("https://photon.komoot.io");
    expect(serverRaw).toContain("https://nominatim.openstreetmap.org");
  });
});
