import { fireEvent, render, screen } from "@testing-library/react";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("@/lib/notifications", () => ({
  playOrderAlertSound: vi.fn(),
  sendBrowserNotification: vi.fn(),
  sendCustomerNotification: vi.fn(),
}));
vi.mock("@/lib/geocode", () => ({ geocodeAppAddress: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/imageBgRemoval", () => ({
  removeBackgroundFromImageSrc: vi.fn().mockResolvedValue(null),
}));

import {
  CATEGORIES,
  HOME_SECTIONS,
  PRODUCTS,
  getRelatedProductsForModal,
  isPackProduct,
  isReturnableProduct,
  isZeroFitProduct,
} from "@/lib/store";
import { Route as IndexRoute } from "@/routes/index";

describe("Store navigation, Retornáveis, Zero e Fit, Ice packs, and footer visibility", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("adega_da_vila_age_verified_v1", "true");
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("maps Retornáveis in CATEGORIES, HOME_SECTIONS, and isReturnableProduct", () => {
    expect(CATEGORIES.some((c) => c.id === "Retornáveis")).toBe(true);

    const retSection = HOME_SECTIONS.find((s) => s.id === "retornaveis");
    expect(retSection?.catId).toBe("Retornáveis");

    const energSection = HOME_SECTIONS.find((s) => s.id === "energeticos");
    expect(energSection?.catId).toBe("Energéticos");

    const returnables = PRODUCTS.filter((p) => isReturnableProduct(p));
    expect(returnables.length).toBeGreaterThanOrEqual(9);
    expect(returnables.some((p) => p.name.includes("Brahma 300ml"))).toBe(true);
    expect(returnables.some((p) => p.name.includes("Guaraná Antarctica 300ml"))).toBe(true);
    expect(
      isReturnableProduct({
        name: "Heineken 330ml",
        desc: "Long neck gelada",
        cat: "Cervejas",
      }),
    ).toBe(false);
    expect(
      isReturnableProduct({
        name: "Cerveja Artesanal Retornável 600ml",
        desc: "Garrafa",
        cat: "Cervejas",
      }),
    ).toBe(true);
  });

  it("identifies all Zero and Fit products via isZeroFitProduct without false positives", () => {
    const zeroItems = PRODUCTS.filter((p) => isZeroFitProduct(p));
    expect(zeroItems.length).toBeGreaterThanOrEqual(18);
    expect(zeroItems.some((p) => p.name.includes("Guaraná Antarctica Zero 350ml"))).toBe(true);
    expect(zeroItems.some((p) => p.name.includes("Pepsi Black 2L"))).toBe(true);
    expect(zeroItems.some((p) => p.name.includes("Red Bull Sugarfree"))).toBe(true);
    expect(zeroItems.some((p) => p.name.includes("Baly Tradicional Sem Açúcar"))).toBe(true);
    expect(zeroItems.some((p) => p.name.includes("Brahma Zero"))).toBe(true);
    expect(
      isZeroFitProduct({
        name: "Whisky Johnnie Walker Black Label 1L",
        desc: "Escocês 12 anos",
        cat: "Destilados",
      }),
    ).toBe(false);
  });

  it("recommends ONLY the exact same-flavor pack for every Ice flavor and ALWAYS includes Gelo and Carvão from the 4th slot onwards", () => {
    const icePairs: Array<{ singleId: number; expectedPackId: number }> = [
      { singleId: 950, expectedPackId: 952 }, // Smirnoff Ice Original
      { singleId: 951, expectedPackId: 956 }, // Smirnoff Ice Raspberry
      { singleId: 953, expectedPackId: 957 }, // Askov Ice Remix Blueberry
      { singleId: 954, expectedPackId: 958 }, // Askov Ice Remix Frutas Vermelhas
      { singleId: 955, expectedPackId: 959 }, // Askov Ice Remix Limão
    ];

    for (const { singleId, expectedPackId } of icePairs) {
      const single = PRODUCTS.find((p) => p.id === singleId)!;
      expect(single).toBeDefined();
      const related = getRelatedProductsForModal(single, PRODUCTS, 10);

      // 1º item recomendado deve ser EXATAMENTE o pack do mesmo sabor
      expect(related[0]?.id).toBe(expectedPackId);

      // Nenhum outro pack de sabor ou marca diferente pode aparecer na lista
      const recommendedPacks = related.filter((p) => isPackProduct(p));
      expect(recommendedPacks.map((p) => p.id)).toEqual([expectedPackId]);

      // Gelo (id 11) e Carvão (id 12) SEMPRE recomendados, a partir da 4ª imagem (índice >= 3)
      const geloIdx = related.findIndex((p) => p.id === 11);
      const carvaoIdx = related.findIndex((p) => p.id === 12);
      expect(geloIdx).toBeGreaterThanOrEqual(3);
      expect(carvaoIdx).toBeGreaterThanOrEqual(3);
    }
  });

  it(
    "shows all returnable and Zero e Fit products and hides top cards + footer on any filter or search",
    () => {
      const IndexPage = IndexRoute.options.component as React.ComponentType;
      render(<IndexPage />);

      // Na tela inicial: footer e carrossel de Retornáveis aparecem
      expect(screen.getByText(/Dados da Loja & Contato/i)).toBeInTheDocument();
      expect(screen.getByText(/Atendimento & Entrega/i)).toBeInTheDocument();
      expect(screen.getByText(/Retornáveis no Precinho/i)).toBeInTheDocument();

      // Clica no "Ver todas →" da prateleira "Retornáveis no Precinho"
      const retHeading = screen.getByText(/Retornáveis no Precinho/i);
      const retSectionEl = retHeading.closest("section");
      expect(retSectionEl).not.toBeNull();
      const verTodasBtn = retSectionEl!.querySelector("button");
      expect(verTodasBtn?.textContent).toMatch(/Ver todas/i);
      fireEvent.click(verTodasBtn!);

      // Deve exibir a categoria Retornáveis com TODOS os retornáveis
      expect(screen.getByRole("heading", { name: "Retornáveis" })).toBeInTheDocument();
      expect(screen.getByText(/Brahma 300ml \| Apenas o Líquido/i)).toBeInTheDocument();
      expect(screen.getByText(/Skol 300ml \| Apenas o Líquido/i)).toBeInTheDocument();
      expect(screen.getByText(/Guaraná Antarctica 300ml \| Apenas o Líquido/i)).toBeInTheDocument();
      // Não deve misturar cerveja não retornável
      expect(screen.queryByText(/Spaten 350ml/i)).not.toBeInTheDocument();

      // Cards superiores (Grandes Marcas) e Footer (Dados da Loja & Contato) devem sumir ao filtrar
      expect(screen.queryByText(/Grandes Marcas/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Dados da Loja & Contato/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Atendimento & Entrega/i)).not.toBeInTheDocument();

      // Limpar filtro volta para a tela inicial com footer e carrosséis
      fireEvent.click(screen.getByRole("button", { name: /Limpar filtro/i }));
      expect(screen.getByText(/Dados da Loja & Contato/i)).toBeInTheDocument();
      expect(screen.getByText(/Grandes Marcas/i)).toBeInTheDocument();

      // Pesquisar algum produto também oculta o footer
      const searchInput = screen.getByPlaceholderText(/O que vamos beber hoje/i);
      fireEvent.change(searchInput, { target: { value: "brahma" } });
      expect(screen.queryByText(/Dados da Loja & Contato/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Grandes Marcas/i)).not.toBeInTheDocument();

      // Limpar busca e clicar em "Ver todas →" de "Zero e Fit para Você"
      fireEvent.change(searchInput, { target: { value: "" } });
      const zeroHeading = screen.getByText(/Zero e Fit para Você/i);
      const zeroSectionEl = zeroHeading.closest("section");
      expect(zeroSectionEl).not.toBeNull();
      const zeroVerTodasBtn = zeroSectionEl!.querySelector("button");
      expect(zeroVerTodasBtn?.textContent).toMatch(/Ver todas/i);
      fireEvent.click(zeroVerTodasBtn!);

      // Deve mostrar TODOS os produtos Zero e Fit
      expect(screen.getByRole("heading", { name: "Zero e Fit" })).toBeInTheDocument();
      expect(screen.getByText(/Brahma Zero 350ml/i)).toBeInTheDocument();
      expect(screen.getByText(/Guaraná Antarctica Zero 350ml/i)).toBeInTheDocument();
      expect(screen.getByText(/Pepsi Black 350ml/i)).toBeInTheDocument();
      expect(screen.getByText(/Energético Red Bull Sugarfree 250ml/i)).toBeInTheDocument();
      expect(screen.getByText(/Energético Baly Tradicional Sem Açúcar 473ml/i)).toBeInTheDocument();
      expect(screen.getByText(/Stella Pure Gold 350ml/i)).toBeInTheDocument();
      expect(screen.queryByText(/Guaraná Antarctica 2L$/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Spaten 350ml/i)).not.toBeInTheDocument();
    },
    30000,
  );
});
