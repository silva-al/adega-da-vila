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

  it("configures PWA manifest with minimal-ui to suppress Chrome Android URL copy popup", () => {
    const raw = readFileSync(resolve(process.cwd(), "public/manifest.json"), "utf8");
    const manifest = JSON.parse(raw) as {
      id?: string;
      start_url?: string;
      scope?: string;
      display?: string;
      theme_color?: string;
      background_color?: string;
    };

    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("minimal-ui");
    expect(manifest.theme_color).toBe("#0e0b06");
    expect(manifest.background_color).toBe("#0e0b06");
  });

  it("tracks motoboy live GPS from current location without fixed origin lock", () => {
    const motoboyRaw = readFileSync(resolve(process.cwd(), "src/routes/motoboy.tsx"), "utf8");
    expect(motoboyRaw).toContain("driverOriginParam");
    expect(motoboyRaw).toContain("setDriverLiveSnapshot");
    expect(motoboyRaw).not.toContain("standby_far");
  });

  it("registers fetch handler in public/sw.js and install prompt banner in store home without standalone popup", () => {
    const swRaw = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
    expect(swRaw).toContain('addEventListener("fetch"');
    expect(swRaw).toContain('addEventListener("notificationclick"');

    const indexRaw = readFileSync(resolve(process.cwd(), "src/routes/index.tsx"), "utf8");
    expect(indexRaw).toContain("beforeinstallprompt");
    expect(indexRaw).toContain("Baixe o App da Adega da Vila no celular!");
    // Checkout aceita somente Pix (Mercado Pago) e Pagar na entrega — sem Crédito/Débito online
    expect(indexRaw).not.toContain("<MercadoPagoCardForm");
    expect(indexRaw).not.toContain('setPaymentMethod("CARTAO_CREDITO")');
    expect(indexRaw).not.toContain('setPaymentMethod("CARTAO_DEBITO")');
    expect(indexRaw).toContain('setPaymentMethod("PIX")');
    expect(indexRaw).toContain('setPaymentMethod("PAGAR_NA_ENTREGA")');
    expect(indexRaw).not.toContain('key="mp-brick-credit"');
    expect(indexRaw).not.toContain('key="mp-brick-debit"');
    expect(indexRaw).toContain("allowGeoRetry: !options?.silentFocus");
    expect(indexRaw).not.toContain("Copiar CNPJ");
    expect(indexRaw).toContain("Copiar Código Pix (Confirmação Automática)");
    expect(indexRaw).toContain("<PixQrCode");
    expect(indexRaw).not.toContain('<QrCode className="h-28 w-28"');
  });

  it("keeps /pedidos screen clean without multi-motoboy roster panel", () => {
    const pedidosRaw = readFileSync(resolve(process.cwd(), "src/routes/pedidos.tsx"), "utf8");
    expect(pedidosRaw).toContain("Confira itens e endereço e libere direto para o motoboy");
    expect(pedidosRaw).toContain("Enviar para o Motoboy");
    expect(pedidosRaw).not.toContain("Equipe de Motoboys & Rotas Automáticas");
    expect(pedidosRaw).not.toContain("MotoboysPanel");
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
