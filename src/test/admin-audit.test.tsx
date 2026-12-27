import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StaffAuthGate, { fetchStaffSessionStatus } from "@/components/StaffAuthGate";
import {
  processImageElementToDataUrl,
  removeBackgroundFromImageSrc,
} from "@/lib/imageBgRemoval";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => ({
    options: opts,
    useLoaderData: () => null,
  }),
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const storeMocks = vi.hoisted(() => ({
  products: [] as Array<Record<string, unknown>>,
  productOverrides: {} as Record<number, Record<string, unknown>>,
  updateProductOverride: vi.fn(),
  addCustomProduct: vi.fn(),
  resetProductOverride: vi.fn(),
}));

vi.mock("@/lib/staffSession", () => ({ getInitialStaffSessionFn: vi.fn() }));

vi.mock("@/lib/store", async (orig) => {
  const actual = await orig<typeof import("@/lib/store")>();
  return {
    ...actual,
    useStore: () => ({
      products: storeMocks.products,
      productOverrides: storeMocks.productOverrides,
    }),
    updateProductOverride: storeMocks.updateProductOverride,
    addCustomProduct: storeMocks.addCustomProduct,
    resetProductOverride: storeMocks.resetProductOverride,
  };
});

describe("parseBrlInput (pt-BR milhar e decimais)", () => {
  it("interpreta separador de milhar pt-BR corretamente sem confundir com decimal", async () => {
    const { parseBrlInput } = await import("@/routes/admin");
    expect(parseBrlInput("1.250")).toBe(1250);
    expect(parseBrlInput("1.250,50")).toBe(1250.5);
    expect(parseBrlInput("R$ 1.250.000,90")).toBe(1250000.9);
    expect(parseBrlInput("5,99")).toBe(5.99);
    expect(parseBrlInput("12.50")).toBe(12.5);
    expect(parseBrlInput("0.123")).toBeNaN();
    expect(parseBrlInput("-10,00")).toBeNaN();
    expect(parseBrlInput("12,345")).toBeNaN();
  });
});

describe("StaffAuthGate sem bypass via sessionStorage e abort limpo", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    try {
      window.sessionStorage.clear();
    } catch {
      // ignore
    }
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("nunca libera o painel via sessionStorage adulterado antes/sem confirmação do servidor", async () => {
    window.sessionStorage.setItem(
      "adega_staff_gate_cache_v1:admin",
      JSON.stringify({ authConfigured: false, authenticated: true, at: Date.now() }),
    );

    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline"));

    render(
      <StaffAuthGate role="admin" title="Admin" subtitle="Restrito">
        <div>Segredo Admin</div>
      </StaffAuthGate>,
    );

    await waitFor(() => {
      expect(screen.getByText("Tentar novamente")).toBeInTheDocument();
    });
    expect(screen.queryByText("Segredo Admin")).not.toBeInTheDocument();
  });

  it("interrompe retries imediatamente quando AbortSignal é abortado durante o backoff", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network glitch"));
    globalThis.fetch = fetchMock as typeof fetch;

    const controller = new AbortController();
    const promise = fetchStaffSessionStatus("admin", controller.signal);
    await Promise.resolve();
    controller.abort();

    await expect(promise).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("envia logout com JSON válido e mantém painel bloqueado", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith("/api/auth/logout")) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, authConfigured: true, authenticated: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    render(
      <StaffAuthGate
        role="admin"
        title="Admin"
        subtitle="Restrito"
        initialAuth={{ authConfigured: true, authenticated: true }}
      >
        <div>Conteúdo Aberto</div>
      </StaffAuthGate>,
    );

    expect(screen.getByText("Conteúdo Aberto")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sair/i }));

    await waitFor(() => {
      expect(screen.getByText("Desbloquear Painel")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }),
    );
  });
});

describe("imageBgRemoval robustez e limpeza de canvas", () => {
  it("rejeita imagem com dimensões 0x0 em processImageElementToDataUrl", () => {
    const img = document.createElement("img");
    Object.defineProperty(img, "naturalWidth", { value: 0 });
    Object.defineProperty(img, "naturalHeight", { value: 0 });
    expect(() => processImageElementToDataUrl(img)).toThrow(/inválida/i);
  });

  it("retorna changed=false sem travar quando src falha ao carregar em removeBackgroundFromImageSrc", async () => {
    const origImage = globalThis.Image;
    class FailingImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      crossOrigin: string | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    globalThis.Image = FailingImage as unknown as typeof Image;
    try {
      const res = await removeBackgroundFromImageSrc("https://exemplo.com/quebrada.png");
      expect(res).toEqual({ dataUrl: "https://exemplo.com/quebrada.png", changed: false });
    } finally {
      globalThis.Image = origImage;
    }
  });
});

describe("/admin catálogo, filtros e acessibilidade do modal", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ ok: true, role: "admin", authConfigured: false, authenticated: true }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    storeMocks.productOverrides = {};
    storeMocks.products = [
      {
        id: 2001,
        name: "Monster Mango Loco 473ml",
        cat: "Energéticos",
        price: 11.9,
        image: "/logo.png",
        emoji: "⚡",
        desc: "Bebida energética",
        temp: "Gelada",
        available: true,
      },
      {
        id: 2002,
        name: "Smirnoff Citrus 275ml",
        cat: "Ice",
        price: 8.5,
        image: "/logo.png",
        emoji: "🧊",
        desc: "Drink cítrico",
        temp: "Gelada",
        available: true,
      },
    ];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("exibe produtos customizados nas abas Energéticos e Ice e liga aria-labelledby do modal", async () => {
    const mod = await import("@/routes/admin");
    const Comp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
    render(<Comp />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Energéticos/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Energéticos/i }));
    expect(screen.getByText("Monster Mango Loco 473ml")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Ice(\s+Ice)*$/i }));
    expect(screen.getByText("Smirnoff Citrus 275ml")).toBeInTheDocument();

    // Abre o editor e valida aria-labelledby apontando para um título existente
    fireEvent.click(screen.getAllByRole("button", { name: /Editar/i })[0]!);
    const dialog = screen.getByRole("dialog");
    const labelledBy = dialog.getAttribute("aria-labelledby");
    expect(labelledBy).toBe("admin-edit-title");
    expect(document.getElementById("admin-edit-title")).not.toBeNull();
  }, 15_000);
});
