import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertMock = vi.fn();
const deleteEqMock = vi.fn();
const selectMock = vi.fn();

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => {
      if (table !== "product_overrides") {
        throw new Error(`Unexpected table: ${table}`);
      }
      return {
        upsert: upsertMock,
        delete: () => ({ eq: deleteEqMock, gte: deleteEqMock }),
        select: selectMock,
      };
    },
    channel: () => ({
      on: function () {
        return this;
      },
      subscribe: () => ({}),
    }),
  },
}));

import {
  PRODUCT_SYNC_ERROR_EVENT,
  PRODUCT_SYNC_OK_EVENT,
  fetchProductOverridesFromSupabase,
  resetStoreStateForTests,
  updateProductOverride,
} from "@/lib/store";

describe("Sincronização de product_overrides entre /admin e loja", () => {
  beforeEach(() => {
    resetStoreStateForTests();
    upsertMock.mockReset();
    deleteEqMock.mockReset();
    selectMock.mockReset();
  });

  it("emite PRODUCT_SYNC_ERROR_EVENT com instrução clara quando a tabela falta (PGRST205)", async () => {
    upsertMock.mockResolvedValueOnce({
      error: {
        code: "PGRST205",
        message: "Could not find the table 'public.product_overrides' in the schema cache",
      },
    });

    const errors: string[] = [];
    const onError = (e: Event) => errors.push((e as CustomEvent<string>).detail);
    window.addEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);

    try {
      updateProductOverride(1, { price: 9.99 });
      await new Promise((r) => setTimeout(r, 0));

      expect(upsertMock).toHaveBeenCalledTimes(1);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain("supabase/schema.sql");
    } finally {
      window.removeEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);
    }
  });

  it("emite PRODUCT_SYNC_OK_EVENT quando o upsert funciona no Supabase", async () => {
    upsertMock.mockResolvedValueOnce({ error: null });

    let okCount = 0;
    const onOk = () => {
      okCount += 1;
    };
    window.addEventListener(PRODUCT_SYNC_OK_EVENT, onOk);

    try {
      updateProductOverride(1, { price: 12.5 });
      await new Promise((r) => setTimeout(r, 0));

      expect(upsertMock).toHaveBeenCalledTimes(1);
      expect(okCount).toBe(1);
    } finally {
      window.removeEventListener(PRODUCT_SYNC_OK_EVENT, onOk);
    }
  });

  it("deduplica aviso de tabela ausente (PGRST205) em fetchProductOverridesFromSupabase", async () => {
    selectMock.mockResolvedValue({
      data: null,
      error: {
        code: "PGRST205",
        message: "Could not find the table 'public.product_overrides' in the schema cache",
      },
    });

    const errors: string[] = [];
    const onError = (e: Event) => errors.push((e as CustomEvent<string>).detail);
    window.addEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);

    try {
      fetchProductOverridesFromSupabase();
      fetchProductOverridesFromSupabase();
      await new Promise((r) => setTimeout(r, 0));

      expect(selectMock).toHaveBeenCalledTimes(2);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain("public.product_overrides");
    } finally {
      window.removeEventListener(PRODUCT_SYNC_ERROR_EVENT, onError);
    }
  });

  it("converte price retornado como string do Supabase e salva em localStorage", async () => {
    selectMock.mockResolvedValueOnce({
      data: [
        {
          product_id: 1,
          name: "Brahma 300ml | Promo",
          price: "7.89",
          image: "/products/brahma-300.png",
          volume: null,
          available: true,
        },
      ],
      error: null,
    });

    fetchProductOverridesFromSupabase();
    await new Promise((r) => setTimeout(r, 0));

    const saved = JSON.parse(
      window.localStorage.getItem("adega_da_vila_product_overrides_v1") || "{}",
    ) as Record<string, { price?: number; name?: string }>;
    expect(saved["1"]?.price).toBe(7.89);
    expect(saved["1"]?.name).toBe("Brahma 300ml | Promo");
  });
});
