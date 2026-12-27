import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type React from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import StaffAuthGate from "@/components/StaffAuthGate";
import { cleanSavedComboOverridesBackgrounds } from "@/lib/imageBgRemoval";
import { PRODUCT_SYNC_ERROR_EVENT } from "@/lib/store";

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

describe("/admin recheck: payload Vercel, validação e expiração de sessão", () => {
  const originalFetch = globalThis.fetch;
  let AdminComp: React.FC;

  beforeAll(async () => {
    const mod = await import("@/routes/admin");
    AdminComp = (mod.Route as unknown as { options: { component: React.FC } }).options.component;
  }, 20_000);

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ ok: true, role: "admin", authConfigured: true, authenticated: true }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    storeMocks.productOverrides = {};
    storeMocks.products = [
      {
        id: 1,
        name: "Heineken 330ml",
        cat: "Cervejas",
        price: 7.5,
        image: "/logo.png",
        emoji: "🍺",
        desc: "Cerveja",
        temp: "Gelada",
        available: true,
      },
      {
        id: 50,
        name: "Combo Gin Eternity 900ml",
        cat: "Destilados",
        price: 35,
        comboPrice: 65,
        comboIceCount: 3,
        sections: ["combos"],
        ginFlavors: [
          { name: "Tropical", image: "/products/gins/eternity-tropical.png" },
          { name: "Melancia", image: "/products/gins/eternity-melancia.png" },
        ],
        comboBalyOptions: [{ name: "Tropical", image: "/products/baly/baly-tropical.png" }],
        comboIceOptions: [{ name: "Coco", image: "/products/gelo-coco.png" }],
        image: "/logo.png",
        emoji: "🍸",
        desc: "Combo Gin",
        temp: "Gelada",
        available: true,
      },
    ];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("bloqueia salvamento de Combo VIP quando payload total ultrapassa o limite seguro (evita HTTP 413 na Vercel)", async () => {
    const hugeBase64 = `data:image/webp;base64,${"A".repeat(700_000)}`;
    storeMocks.products[1] = {
      ...storeMocks.products[1]!,
      ginFlavors: Array.from({ length: 6 }, (_, i) => ({
        name: `Gin ${i + 1}`,
        image: hugeBase64,
      })),
    };

    render(<AdminComp />);

    await waitFor(() => {
      expect(screen.getByText("Combo Gin Eternity 900ml")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Editar/i })[1]!);
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações na Loja/i }));

    expect(
      screen.getByText(/ultrapassam o limite máximo de envio/i),
    ).toBeInTheDocument();
    expect(storeMocks.updateProductOverride).not.toHaveBeenCalled();
  }, 15_000);

  it("comprime progressivamente foto de sabor enviada no Combo VIP para caber no limite seguro", async () => {
    const origImage = globalThis.Image;
    const origFileReader = globalThis.FileReader;
    const origCreateElement = document.createElement.bind(document);

    class FakeFileReader {
      result: string | null = "data:image/png;base64,fake";
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        queueMicrotask(() => this.onload?.());
      }
    }
    class FakeImage {
      naturalWidth = 1200;
      naturalHeight = 1200;
      width = 1200;
      height = 1200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
    }

    globalThis.FileReader = FakeFileReader as unknown as typeof FileReader;
    globalThis.Image = FakeImage as unknown as typeof Image;

    const toDataURLMock = vi.fn((_mime?: string, quality?: number) => {
      if ((quality ?? 0.82) > 0.65) {
        return `data:image/webp;base64,${"X".repeat(190_000)}`;
      }
      return `data:image/webp;base64,${"Y".repeat(45_000)}`;
    });

    vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
      if (tag === "canvas") {
        return {
          width: 360,
          height: 360,
          getContext: () => ({
            clearRect: vi.fn(),
            drawImage: vi.fn(),
            fillRect: vi.fn(),
            fillStyle: "#ffffff",
            getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 0]) }),
          }),
          toDataURL: toDataURLMock,
        } as unknown as HTMLCanvasElement;
      }
      return origCreateElement(tag);
    }) as typeof document.createElement);

    try {
      const { container } = render(<AdminComp />);

      await waitFor(() => {
        expect(screen.getByText("Combo Gin Eternity 900ml")).toBeInTheDocument();
      });

      fireEvent.click(screen.getAllByRole("button", { name: /Editar/i })[1]!);
      fireEvent.click(screen.getAllByTitle("Toque para trocar a imagem deste Gin")[0]!);

      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = new File(["fake"], "sabor.png", { type: "image/png" });
      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(storeMocks.updateProductOverride).toHaveBeenCalledWith(
          50,
          expect.objectContaining({
            ginFlavors: expect.arrayContaining([
              expect.objectContaining({
                name: "Tropical",
                image: `data:image/webp;base64,${"Y".repeat(45_000)}`,
              }),
            ]),
          }),
        );
      });
      expect(toDataURLMock.mock.calls.length).toBeGreaterThanOrEqual(2);
    } finally {
      globalThis.Image = origImage;
      globalThis.FileReader = origFileReader;
    }
  }, 15_000);

  it("valida título, preço, URL de imagem e comboPrice impedindo envio de NaN/0/vazio", async () => {
    render(<AdminComp />);

    await waitFor(() => {
      expect(screen.getByText("Heineken 330ml")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Editar/i })[0]!);

    const nameInput = screen.getByLabelText(/Título do produto/i);
    const priceInput = screen.getByLabelText(/Só a Garrafa/i);

    fireEvent.change(nameInput, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações na Loja/i }));
    expect(screen.getByText(/Informe o título do produto/i)).toBeInTheDocument();
    expect(storeMocks.updateProductOverride).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "Heineken Long Neck" } });
    fireEvent.change(priceInput, { target: { value: "0,00" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações na Loja/i }));
    expect(screen.getByText(/preço válido maior que zero/i)).toBeInTheDocument();
    expect(storeMocks.updateProductOverride).not.toHaveBeenCalled();

    fireEvent.change(priceInput, { target: { value: "8,90" } });
    fireEvent.click(screen.getByRole("button", { name: /Usar link URL/i }));
    const urlInput = screen.getByLabelText(/URL da foto principal do produto/i);
    fireEvent.change(urlInput, { target: { value: "http://inseguro.com/foto.png" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações na Loja/i }));
    expect(screen.getByText(/URL de imagem inválida/i)).toBeInTheDocument();
    expect(storeMocks.updateProductOverride).not.toHaveBeenCalled();

    fireEvent.change(urlInput, { target: { value: "https://cdn.exemplo.com/heineken.png" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações na Loja/i }));
    expect(storeMocks.updateProductOverride).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        name: "Heineken Long Neck",
        price: 8.9,
        image: "https://cdn.exemplo.com/heineken.png",
        comboPrice: null,
      }),
    );
  }, 15_000);

  it("avisa e permite reautenticar pelo PIN quando o servidor retorna erro 401/sessão expirada ao salvar", async () => {
    render(<AdminComp />);

    await waitFor(() => {
      expect(screen.getByText("Heineken 330ml")).toBeInTheDocument();
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent(PRODUCT_SYNC_ERROR_EVENT, {
          detail: "Autenticação de equipe obrigatória.",
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByText("A alteração NÃO foi salva na loja.")).toBeInTheDocument();
    });
    const reloginBtn = screen.getByRole("button", { name: /Entrar novamente \(PIN\)/i });
    fireEvent.click(reloginBtn);

    await waitFor(() => {
      expect(screen.getByText("Desbloquear Painel")).toBeInTheDocument();
      expect(screen.getByText(/Digite o PIN de administrador novamente/i)).toBeInTheDocument();
    });
  }, 15_000);

  it("expõe aria-labels nos controles de sabores e gelos no editor de Combo VIP", async () => {
    render(<AdminComp />);

    await waitFor(() => {
      expect(screen.getByText("Combo Gin Eternity 900ml")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Editar/i })[1]!);
    expect(screen.getByLabelText("Nome do sabor de Gin 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome do energético 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome do gelo 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Diminuir quantidade de gelos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aumentar quantidade de gelos" })).toBeInTheDocument();
  }, 15_000);

  it("cleanSavedComboOverridesBackgrounds descarta resultado que aumente demais o tamanho da imagem", async () => {
    const origImage = globalThis.Image;
    const origCreateElement = document.createElement.bind(document);

    class FakeImage {
      naturalWidth = 200;
      naturalHeight = 200;
      width = 200;
      height = 200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      crossOrigin: string | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = FakeImage as unknown as typeof Image;

    const hugeDataUrl = `data:image/png;base64,${"B".repeat(260_000)}`;
    const mockCtx = {
      imageSmoothingEnabled: true,
      imageSmoothingQuality: "high",
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      createImageData: (w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
        width: w,
        height: h,
      }),
      putImageData: vi.fn(),
      getImageData: (_x: number, _y: number, w: number, h: number) => {
        const data = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const inside = x > 60 && x < 140 && y > 40 && y < 160;
            data[idx] = inside ? 200 : 255;
            data[idx + 1] = inside ? 40 : 255;
            data[idx + 2] = inside ? 40 : 255;
            data[idx + 3] = 255;
          }
        }
        return { data, width: w, height: h };
      },
    };

    vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
      if (tag === "canvas") {
        return {
          width: 200,
          height: 200,
          getContext: () => mockCtx,
          toDataURL: () => hugeDataUrl,
        } as unknown as HTMLCanvasElement;
      }
      return origCreateElement(tag);
    }) as typeof document.createElement);

    try {
      const onUpdate = vi.fn();
      const smallSrc = `data:image/webp;base64,${"C".repeat(40_000)}`;
      const cleaned = await cleanSavedComboOverridesBackgrounds(
        {
          50: {
            ginFlavors: [{ name: "Melancia", image: smallSrc }],
          },
        },
        onUpdate,
      );
      expect(cleaned).toBe(0);
      expect(onUpdate).not.toHaveBeenCalled();
    } finally {
      globalThis.Image = origImage;
    }
  });

  it("StaffAuthGate limpa erro anterior ao fazer logout", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).startsWith("/api/auth/logout")) {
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
        <div>Painel Aberto</div>
      </StaffAuthGate>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Sair/i }));
    await waitFor(() => {
      expect(screen.getByText("Desbloquear Painel")).toBeInTheDocument();
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
