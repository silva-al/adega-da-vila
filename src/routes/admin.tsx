import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Camera,
  Check,
  ChevronLeft,
  CopyCheck,
  Crown,
  ImagePlus,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  Trash2,
  Wine,
  X,
} from "lucide-react";
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import StaffAuthGate, { fetchStaffSessionStatus } from "@/components/StaffAuthGate";
import { getInitialStaffSessionFn } from "@/lib/staffSession";
import {
  CATEGORIES,
  PRODUCTS,
  addCustomProduct,
  brl,
  isReturnableProduct,
  isZeroFitProduct,
  resetProductOverride,
  sanitizeImageUrl,
  updateProductOverride,
  PRODUCT_SYNC_ERROR_EVENT,
  PRODUCT_SYNC_OK_EVENT,
  useStore,
  type FlavorOption,
  type Product,
} from "@/lib/store";

export const Route = createFileRoute("/admin")({
  loader: async () => {
    try {
      if (typeof window === "undefined") {
        return await getInitialStaffSessionFn({ data: "admin" });
      }
      return await fetchStaffSessionStatus("admin");
    } catch {
      return null;
    }
  },
  head: () => ({
    meta: [
      { title: "Admin • Adega da Vila" },
      {
        name: "description",
        content:
          "Painel administrativo no mesmo formato da loja para editar fotos, preços e sabores dos combos.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const SAFE_CATALOG_PAYLOAD_BYTES = 3_800_000; // margem segura abaixo de 4.2 MB (server) e 4.5 MB (Vercel)
const SAFE_IMAGE_CHARS = 2_400_000;
const SAFE_VOLUME_CHARS = 3_800_000;
const utf8Encoder = new TextEncoder();

const DEFAULT_ICE_OPTIONS: FlavorOption[] = [
  { name: "Gelo de Coco", image: "/products/gelo-coco.png?v=2" },
  { name: "Melancia", image: "/products/gelo-melancia.png?v=2" },
  { name: "Maracujá", image: "/products/gelo-maracuja.png?v=2" },
  { name: "Morango", image: "/products/gelo-morango.png?v=2" },
];

const ICE_IMAGE_BY_NAME: Record<string, string> = {
  "Gelo de Coco": "/products/gelo-coco.png?v=2",
  Coco: "/products/gelo-coco.png?v=2",
  Melancia: "/products/gelo-melancia.png?v=2",
  Maracujá: "/products/gelo-maracuja.png?v=2",
  Tropical: "/products/gelo-maracuja.png?v=2",
  Morango: "/products/gelo-morango.png?v=2",
};

const GIN_PRESETS: FlavorOption[] = [
  { name: "Tropical Fruits", image: "/products/gins/eternity-tropical.png?v=3" },
  { name: "Melancia", image: "/products/gins/eternity-melancia.png?v=3" },
  { name: "Morango", image: "/products/gins/eternity-morango.png?v=3" },
  { name: "Maracujá", image: "/products/gins/dober-maracuja.png?v=3" },
  { name: "Dober Melancia", image: "/products/gins/dober-melancia.png?v=3" },
  { name: "Dober Morango", image: "/products/gins/dober-morango.png?v=3" },
  { name: "London Dry", image: "/products/gins/beefeater-london-dry.png?v=3" },
  { name: "Pink Strawberry", image: "/products/gins/beefeater-pink-strawberry.png?v=3" },
  { name: "Blackberry", image: "/products/gins/beefeater-blackberry.png?v=3" },
  { name: "Gordon's London Dry", image: "/products/gins/gordons-london-dry.png?v=3" },
  { name: "Gordon's Pink", image: "/products/gins/gordons-premium-pink.png?v=3" },
  { name: "Dry Gin", image: "/products/gins/rocks-dry.png?v=3" },
  { name: "Rocks Strawberry", image: "/products/gins/rocks-strawberry.png?v=3" },
];

const ENERGETICO_PRESETS: FlavorOption[] = [
  { name: "Morango & Pêssego", image: "/products/baly/baly-morango-pessego.png?v=4" },
  { name: "Coco & Açaí", image: "/products/baly/baly-coco-acai.png?v=6" },
  { name: "Melancia", image: "/products/baly/baly-melancia.png?v=4" },
  { name: "Maçã Verde", image: "/products/baly/baly-maca-verde.png?v=4" },
  { name: "Tropical", image: "/products/baly/baly-tropical.png?v=4" },
  { name: "Tradicional", image: "/products/baly/baly-tradicional.png?v=4" },
  { name: "Red Bull Tradicional", image: "/products/redbull-250.png" },
  { name: "Red Bull Melancia", image: "/products/redbull-melancia-250.png" },
  { name: "Red Bull Tropical", image: "/products/redbull-maracuja-250.png" },
  { name: "Red Bull Cereja", image: "/products/redbull-cereja-250.png" },
  { name: "Red Bull Amora", image: "/products/redbull-amora-250.png" },
  { name: "Red Bull Zero", image: "/products/redbull-zero-250.png" },
];

export function parseBrlInput(raw: string): number {
  const cleaned = raw.trim().replace(/^R\$\s*/i, "");
  if (!cleaned || cleaned.startsWith("-")) return Number.NaN;
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, "").replace(",", "."));
  }
  if (!/^\d+([.,]\d{1,2})?$/.test(cleaned)) {
    return Number.NaN;
  }
  return Number(cleaned.replace(",", "."));
}

function inferImageMime(file: File): string {
  const raw = file.type.toLowerCase();
  if (raw) return raw;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".webp")) return "image/webp";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

function canvasHasTransparency(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): boolean {
  try {
    const pixels = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if ((pixels[i] ?? 255) < 250) return true;
    }
    return false;
  } catch {
    return true;
  }
}

function estimateCatalogPayloadBytes(params: {
  productId: number;
  name?: string | null | undefined;
  price?: number | null | undefined;
  image?: string | null | undefined;
  available?: boolean | undefined;
  cat?: string | undefined;
  desc?: string | undefined;
  brand?: string | undefined;
  isCustom?: boolean | undefined;
  comboPrice?: number | null | undefined;
  comboLabel?: string | undefined;
  comboIceCount?: number | undefined;
  ginFlavors?: FlavorOption[] | undefined;
  comboBalyFlavors?: string[] | undefined;
  comboBalyOptions?: FlavorOption[] | undefined;
  comboIceFlavors?: string[] | undefined;
  comboIceOptions?: FlavorOption[] | undefined;
}): { totalBytes: number; imageChars: number; volumeChars: number } {
  const meta: {
    cat?: string;
    desc?: string;
    brand?: string;
    isCustom?: boolean;
    comboPrice?: number | null;
    comboLabel?: string;
    comboIceCount?: number;
    ginFlavors?: FlavorOption[];
    comboBalyFlavors?: string[];
    comboBalyOptions?: FlavorOption[];
    comboIceFlavors?: string[];
    comboIceOptions?: FlavorOption[];
  } = {};
  if (params.cat) meta.cat = params.cat;
  if (params.desc) meta.desc = params.desc;
  if (params.brand) meta.brand = params.brand;
  if (params.isCustom) meta.isCustom = true;
  if (params.comboPrice !== undefined) meta.comboPrice = params.comboPrice;
  if (params.comboLabel) meta.comboLabel = params.comboLabel;
  if (params.comboIceCount !== undefined) meta.comboIceCount = params.comboIceCount;
  if (Array.isArray(params.ginFlavors)) meta.ginFlavors = params.ginFlavors;
  if (Array.isArray(params.comboBalyFlavors)) meta.comboBalyFlavors = params.comboBalyFlavors;
  if (Array.isArray(params.comboBalyOptions)) meta.comboBalyOptions = params.comboBalyOptions;
  if (Array.isArray(params.comboIceFlavors)) meta.comboIceFlavors = params.comboIceFlavors;
  if (Array.isArray(params.comboIceOptions)) meta.comboIceOptions = params.comboIceOptions;

  const volume = Object.keys(meta).length > 0 ? JSON.stringify(meta) : null;
  const body = JSON.stringify({
    productId: params.productId,
    name: params.name ?? null,
    price: params.price ?? null,
    image: params.image ?? null,
    volume,
    available: typeof params.available === "boolean" ? params.available : true,
  });
  return {
    totalBytes: utf8Encoder.encode(body).byteLength,
    imageChars: params.image?.length ?? 0,
    volumeChars: volume?.length ?? 0,
  };
}

function isCatalogPayloadWithinLimit(metrics: {
  totalBytes: number;
  imageChars: number;
  volumeChars: number;
}): boolean {
  return (
    metrics.totalBytes <= SAFE_CATALOG_PAYLOAD_BYTES &&
    metrics.imageChars <= SAFE_IMAGE_CHARS &&
    metrics.volumeChars <= SAFE_VOLUME_CHARS
  );
}

function compressImageFileToDataUrl(
  file: File,
  maxDim = 480,
  maxDataUrlChars = maxDim >= 450 ? 280_000 : 140_000,
): Promise<string> {
  const mime = inferImageMime(file);
  if (!ALLOWED_IMAGE_MIME.has(mime)) {
    return Promise.reject(new Error("Formato inválido. Envie apenas JPG, PNG ou WebP."));
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return Promise.reject(new Error("Imagem muito grande. Envie um arquivo de até 5 MB."));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Erro ao ler arquivo de imagem"));
    reader.onload = () => {
      if (typeof reader.result !== "string" || !reader.result) {
        reject(new Error("Erro ao ler arquivo de imagem"));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo não é uma imagem válida"));
      img.onload = () => {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (natW <= 0 || natH <= 0) {
          reject(new Error("Arquivo não é uma imagem válida"));
          return;
        }
        const canvas = document.createElement("canvas");
        try {
          const steps: Array<{ dimScale: number; quality: number }> = [
            { dimScale: 1, quality: 0.82 },
            { dimScale: 0.85, quality: 0.72 },
            { dimScale: 0.7, quality: 0.62 },
            { dimScale: 0.55, quality: 0.52 },
          ];
          const mayHaveAlpha = mime === "image/png" || mime === "image/webp";
          let bestDataUrl = "";
          let hasAlpha: boolean | null = null;

          for (const step of steps) {
            const targetDim = Math.max(96, Math.round(maxDim * step.dimScale));
            const scale = Math.min(1, targetDim / Math.max(natW, natH));
            const width = Math.max(1, Math.round(natW * scale));
            const height = Math.max(1, Math.round(natH * scale));
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext("2d", { willReadFrequently: mayHaveAlpha });
            if (!ctx) {
              reject(new Error("Não foi possível processar a imagem neste navegador."));
              return;
            }

            if (mayHaveAlpha) {
              ctx.clearRect(0, 0, width, height);
              ctx.drawImage(img, 0, 0, width, height);
              if (hasAlpha === null) {
                hasAlpha = canvasHasTransparency(ctx, width, height);
              }
              if (hasAlpha) {
                const webpUrl = canvas.toDataURL("image/webp", step.quality);
                if (webpUrl.startsWith("data:image/webp")) {
                  bestDataUrl = webpUrl;
                } else {
                  bestDataUrl = canvas.toDataURL("image/png");
                }
              } else {
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);
                bestDataUrl = canvas.toDataURL("image/jpeg", step.quality);
              }
            } else {
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(0, 0, width, height);
              ctx.drawImage(img, 0, 0, width, height);
              bestDataUrl = canvas.toDataURL("image/jpeg", step.quality);
            }

            if (bestDataUrl.length <= maxDataUrlChars) {
              break;
            }
          }

          resolve(bestDataUrl);
        } finally {
          canvas.width = 0;
          canvas.height = 0;
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function getInitialBalyOptions(p: Product): FlavorOption[] {
  if (p.comboBalyOptions && p.comboBalyOptions.length > 0) {
    return p.comboBalyOptions.map((o) => ({ name: o.name, image: o.image }));
  }
  return (p.comboBalyFlavors ?? []).map((name) => {
    const preset = ENERGETICO_PRESETS.find((e) => e.name.toLowerCase() === name.toLowerCase());
    return {
      name,
      image: preset?.image ?? "/products/baly-2l.png?v=3",
    };
  });
}

function getInitialIceOptions(p: Product): FlavorOption[] {
  if (p.comboIceOptions && p.comboIceOptions.length > 0) {
    return p.comboIceOptions.map((o) => ({ name: o.name, image: o.image }));
  }
  const names = p.comboIceFlavors && p.comboIceFlavors.length > 0 ? p.comboIceFlavors : [];
  if (names.length === 0) {
    return DEFAULT_ICE_OPTIONS.map((o) => ({ ...o }));
  }
  return names.map((name) => ({
    name,
    image: ICE_IMAGE_BY_NAME[name] ?? "/products/gelo-coco.png?v=2",
  }));
}

interface AdminProductCardProps {
  product: Product;
  isEdited: boolean;
  isBroken: boolean;
  onEdit: (product: Product) => void;
  onToggleAvailable: (product: Product) => void;
  onImageError: (productId: number, imageSrc: string) => void;
}

const AdminProductCard = memo(function AdminProductCard({
  product: p,
  isEdited,
  isBroken,
  onEdit,
  onToggleAvailable,
  onImageError,
}: AdminProductCardProps) {
  return (
    <div
      onClick={() => onEdit(p)}
      className={`adega-card adega-card-hover adega-admin-card group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-3 ${
        isEdited ? "!border-primary/60 ring-1 ring-primary/30" : ""
      }`}
    >
      {isEdited && (
        <span className="absolute top-2.5 left-2.5 z-10 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-black text-primary-foreground shadow">
          Editado
        </span>
      )}

      <div className="relative mb-3 flex h-32 items-center justify-center overflow-hidden rounded-xl bg-white p-2.5 shadow-inner ring-1 ring-black/5">
        {!isBroken ? (
          <img
            src={p.image}
            alt={p.name}
            loading="lazy"
            decoding="async"
            onError={() => onImageError(p.id, p.image)}
            className="max-h-full max-w-full object-contain transition duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="text-4xl">{p.emoji}</span>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
          {p.cat}
        </p>
        <h3 className="line-clamp-2 text-xs font-extrabold leading-snug text-foreground">
          {p.name}
        </h3>
        {p.comboPrice != null && (
          <p className="tabular-price text-[10px] font-extrabold text-amber-300">
            Combo: {brl(p.comboPrice)}
            {p.ginFlavors?.length ? ` • ${p.ginFlavors.length} Gin` : ""}
            {(p.comboBalyOptions?.length ?? p.comboBalyFlavors?.length)
              ? ` • ${p.comboBalyOptions?.length ?? p.comboBalyFlavors?.length} Energ.`
              : ""}
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5">
        <span className="tabular-price font-display text-base font-black text-primary">
          {brl(p.price)}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(p);
          }}
          className="adega-btn-primary inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-black"
        >
          <Pencil className="h-3 w-3" />
          <span>Editar</span>
        </button>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleAvailable(p);
        }}
        className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
          p.available === false
            ? "border-destructive/50 bg-destructive/15 text-destructive hover:bg-destructive/25"
            : "border-emerald-500/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            p.available === false ? "bg-destructive" : "bg-emerald-400"
          }`}
        />
        <span>{p.available === false ? "Indisponível (clique p/ ativar)" : "Ativo na loja"}</span>
      </button>
    </div>
  );
});

/**
 * Card VIP Black & Gold idêntico ao da loja (cat === "Combos" em index.tsx)
 * para abrir o combo exatamente como no site e trocar rápido imagens de Gin, Energético e Gelo.
 */
const AdminVipComboCard = memo(function AdminVipComboCard({
  product: p,
  isEdited,
  isBroken,
  onEdit,
  onToggleAvailable,
  onImageError,
}: AdminProductCardProps) {
  const ginList = p.ginFlavors ?? [];
  const balyList = getInitialBalyOptions(p);
  const iceList = getInitialIceOptions(p);
  const iceCount = p.comboIceCount ?? 3;

  return (
    <div
      onClick={() => onEdit(p)}
      className={`adega-card-hover group relative flex cursor-pointer items-center gap-3 rounded-2xl border bg-gradient-to-br from-[#19140a] via-[#100d07] to-[#161108] p-3 shadow-lg ${
        isEdited
          ? "border-amber-400 ring-1 ring-amber-400/40"
          : "border-amber-500/30 hover:border-amber-400/70"
      }`}
    >
      <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5 ring-1 ring-amber-400/40">
        {!isBroken ? (
          <img
            src={p.image}
            alt={p.name}
            loading="lazy"
            decoding="async"
            onError={() => onImageError(p.id, p.image)}
            className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-3xl">{p.emoji}</div>
        )}
        <span className="pointer-events-none absolute right-1 bottom-1 inline-flex items-center gap-0.5 rounded-full bg-black/75 px-1.5 py-0.5 text-[8px] font-black text-amber-300">
          <Camera className="h-2.5 w-2.5" />
          Foto
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-display text-sm font-extrabold text-amber-50 transition group-hover:text-amber-300">
            {p.name}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {isEdited && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[9px] font-black text-primary-foreground">
                Editado
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAvailable(p);
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-extrabold transition ${
                p.available === false
                  ? "border-destructive/50 bg-destructive/20 text-destructive"
                  : "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  p.available === false ? "bg-destructive" : "bg-emerald-400"
                }`}
              />
              {p.available === false ? "Oculto" : "Ativo"}
            </button>
          </div>
        </div>

        {/* Miniaturas rápidas das imagens atuais de Gin, Energético e Gelo */}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-amber-100/75">
          {ginList.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5">
              <span className="flex -space-x-1">
                {ginList.slice(0, 3).map((g, i) => (
                  <img
                    key={`g-thumb-${i}`}
                    src={g.image}
                    alt={g.name}
                    className="h-3.5 w-3.5 object-contain"
                  />
                ))}
              </span>
              <span>{ginList.length} Gin</span>
            </span>
          )}
          {balyList.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5">
              <span className="flex -space-x-1">
                {balyList.slice(0, 3).map((b, i) => (
                  <img
                    key={`b-thumb-${i}`}
                    src={b.image}
                    alt={b.name}
                    className="h-3.5 w-3.5 object-contain"
                  />
                ))}
              </span>
              <span>{balyList.length} Energ.</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5">
            <span className="flex -space-x-1">
              {iceList.slice(0, 4).map((ic, i) => (
                <img
                  key={`i-thumb-${i}`}
                  src={ic.image}
                  alt={ic.name}
                  className="h-3.5 w-3.5 object-contain"
                />
              ))}
            </span>
            <span>{iceCount} Gelos</span>
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-amber-500/35 bg-black/50 px-2.5 py-1.5 text-left">
            <span className="block text-[9px] font-bold text-amber-200/70 uppercase">
              Só Garrafa
            </span>
            <span className="tabular-price text-xs font-black text-amber-100">
              {brl(p.price)}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(p);
            }}
            className="adega-btn-primary flex-1 rounded-xl px-3 py-1.5 text-left"
          >
            <span className="block text-[9px] font-black uppercase">
              {p.comboLabel ?? "Combo"} •{" "}
              {balyList.length > 0
                ? `1 Baly + ${iceCount} Gelos`
                : `4 Red Bull + ${iceCount} Gelos`}
            </span>
            <span className="tabular-price inline-flex items-center gap-1 text-xs font-black">
              <span>{p.comboPrice != null ? brl(p.comboPrice) : "Ativar Combo"}</span>
              <span>• Editar fotos →</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
});

type FlavorUploadTarget =
  | { kind: "main" }
  | { kind: "gin"; index: number }
  | { kind: "baly"; index: number }
  | { kind: "ice"; index: number };

function AdminContent() {
  const { products, productOverrides } = useStore("catalog");
  const [syncError, setSyncError] = useState<string | null>(null);
  useEffect(() => {
    const onSyncError = (e: Event) => setSyncError((e as CustomEvent<string>).detail);
    const onSyncOk = () => setSyncError(null);
    window.addEventListener(PRODUCT_SYNC_ERROR_EVENT, onSyncError);
    window.addEventListener(PRODUCT_SYNC_OK_EVENT, onSyncOk);
    return () => {
      window.removeEventListener(PRODUCT_SYNC_ERROR_EVENT, onSyncError);
      window.removeEventListener(PRODUCT_SYNC_OK_EVENT, onSyncOk);
    };
  }, []);
  const [cat, setCat] = useState("Todas");
  const [comboTab, setComboTab] = useState<"all" | "whisky" | "gin" | "vodka">("all");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showMainUrlInput, setShowMainUrlInput] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCat, setEditCat] = useState("Cervejas");
  const [editPrice, setEditPrice] = useState("");
  const [editImage, setEditImage] = useState("");
  const [editAvailable, setEditAvailable] = useState(true);

  // Combo & visual flavors state (mesma estrutura em cards da vitrine)
  const [editHasCombo, setEditHasCombo] = useState(false);
  const [editComboPrice, setEditComboPrice] = useState("");
  const [editComboIceCount, setEditComboIceCount] = useState(3);
  const [editGinFlavors, setEditGinFlavors] = useState<FlavorOption[]>([]);
  const [editBalyOptions, setEditBalyOptions] = useState<FlavorOption[]>([]);
  const [editIceOptions, setEditIceOptions] = useState<FlavorOption[]>(DEFAULT_ICE_OPTIONS);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadingTargetLabel, setUploadingTargetLabel] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<number, string>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<FlavorUploadTarget>({ kind: "main" });
  const editorSessionRef = useRef(0);
  const latestFlavorDraftRef = useRef({
    gin: editGinFlavors,
    baly: editBalyOptions,
    ice: editIceOptions,
  });
  latestFlavorDraftRef.current = {
    gin: editGinFlavors,
    baly: editBalyOptions,
    ice: editIceOptions,
  };
  const toastTimerRef = useRef<number | null>(null);
  const modalNoticeTimerRef = useRef<number | null>(null);

  const isEditorOpen = Boolean(editingProduct);

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1;
    setEditingProduct(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (modalNoticeTimerRef.current !== null) window.clearTimeout(modalNoticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isEditorOpen) return;
    let closedByPopState = false;
    window.history.pushState({ adegaAdminEditor: true }, "");
    const onPopState = () => {
      closedByPopState = true;
      closeEditor();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeEditor();
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown);
      if (
        !closedByPopState &&
        window.history.state?.adegaAdminEditor &&
        window.location.pathname === "/admin"
      ) {
        window.history.back();
      }
    };
  }, [isEditorOpen, closeEditor]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const notifyModal = useCallback((msg: string) => {
    setModalNotice(msg);
    if (modalNoticeTimerRef.current !== null) window.clearTimeout(modalNoticeTimerRef.current);
    modalNoticeTimerRef.current = window.setTimeout(() => setModalNotice(null), 3200);
  }, []);

  const filteredProducts = useMemo(() => {
    const convenienciaCats = new Set(["Churrasco", "Chocolates", "Salgadinhos"]);
    const q = deferredSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        cat === "Todas" ||
        (cat === "Retornáveis"
          ? isReturnableProduct(p)
          : cat === "Zero e Fit"
            ? isZeroFitProduct(p)
            : cat === "Conveniência"
          ? convenienciaCats.has(p.cat) || p.id === 11
          : cat === "Combos"
            ? Boolean(p.comboPrice != null) || (p.sections?.includes("combos") ?? false)
            : cat === "Energéticos"
              ? p.cat === cat ||
                (p.sections?.includes("energeticos") ?? false) ||
                /energ[eé]tico|\bbaly\b|red\s*bull/i.test(p.name)
              : cat === "Ice"
                ? p.cat === cat || (/\bice\b/i.test(p.name) && !/ice\s*edition/i.test(p.desc))
                : cat === "Destilados"
                  ? p.cat === "Destilados" ||
                    Boolean(p.comboPrice != null) ||
                    (p.sections?.includes("combos") ?? false)
                  : p.cat === cat ||
                    (cat === "Ofertas" && Boolean(p.discountPct || p.originalPrice)));
      if (!matchesCat) return false;
      if (cat === "Combos" && comboTab !== "all") {
        const lower = p.name.toLowerCase();
        if (comboTab === "whisky" && !lower.includes("whisky")) return false;
        if (comboTab === "gin" && !lower.includes("gin")) return false;
        if (comboTab === "vodka" && !lower.includes("vodka")) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.cat.toLowerCase().includes(q) ||
        (p.brand?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, cat, comboTab, deferredSearch]);

  const populateFormFromProduct = useCallback((p: Product) => {
    setEditName(p.name);
    setEditCat(p.cat || "Cervejas");
    setEditPrice(p.price > 0 ? p.price.toFixed(2).replace(".", ",") : "");
    setEditImage(p.image);
    setEditAvailable(p.available !== false);

    const hasCombo = p.comboPrice != null && p.comboPrice > 0;
    setEditHasCombo(hasCombo);
    setEditComboPrice(hasCombo && p.comboPrice ? p.comboPrice.toFixed(2).replace(".", ",") : "");
    setEditComboIceCount(p.comboIceCount ?? 3);
    setEditGinFlavors((p.ginFlavors ?? []).map((gf) => ({ name: gf.name, image: gf.image })));
    setEditBalyOptions(getInitialBalyOptions(p));
    setEditIceOptions(getInitialIceOptions(p));
    setShowMainUrlInput(false);
    setModalNotice(null);
    setUploadError(null);
  }, []);

  const openEditor = useCallback(
    (p: Product) => {
      editorSessionRef.current += 1;
      setIsCreating(false);
      setEditingProduct(p);
      populateFormFromProduct(p);
    },
    [populateFormFromProduct],
  );

  const openCreator = () => {
    editorSessionRef.current += 1;
    const draft: Product = {
      id: 0,
      name: "",
      cat:
        cat !== "Todas" && cat !== "Ofertas" && cat !== "Conveniência" && cat !== "Combos"
          ? cat
          : "Destilados",
      price: 0,
      ...(cat === "Combos" ? { comboPrice: 60 } : {}),
      ...(cat === "Retornáveis" ? { returnable: true } : {}),
      comboIceCount: 3,
      image: "/logo.png",
      emoji: "🛒",
      desc: "",
      temp: "Gelada",
      available: true,
    };
    setIsCreating(true);
    setEditingProduct(draft);
    populateFormFromProduct(draft);
    setEditImage("");
  };

  const handleToggleAvailable = useCallback(
    (p: Product) => {
      const nextAvailable = p.available === false;
      updateProductOverride(p.id, { available: nextAvailable });
      notify(
        nextAvailable
          ? `"${p.name}" agora está ATIVO na loja!`
          : `"${p.name}" foi DESATIVADO (oculto na loja).`,
      );
    },
    [notify],
  );

  const handleBrokenImage = useCallback((productId: number, imageSrc: string) => {
    setBrokenImages((prev) =>
      prev[productId] === imageSrc ? prev : { ...prev, [productId]: imageSrc },
    );
  }, []);

  const buildSanitizedDraftPayload = useCallback(
    (overrides?: {
      nextMainImg?: string;
      nextGin?: FlavorOption[];
      nextBaly?: FlavorOption[];
      nextIce?: FlavorOption[];
    }) => {
      if (!editingProduct) return null;
      const safeMain =
        sanitizeImageUrl((overrides?.nextMainImg ?? editImage).trim()) ||
        sanitizeImageUrl(editingProduct.image) ||
        "/logo.png";
      const parsedPrice = parseBrlInput(editPrice);
      const fallbackPrice =
        Number.isFinite(editingProduct.price) && editingProduct.price > 0
          ? Number(editingProduct.price.toFixed(2))
          : undefined;
      const safePrice =
        Number.isFinite(parsedPrice) && parsedPrice > 0
          ? Number(parsedPrice.toFixed(2))
          : fallbackPrice;

      const cleanGin = (overrides?.nextGin ?? latestFlavorDraftRef.current.gin)
        .map((item) => ({
          name: item.name.trim(),
          image: sanitizeImageUrl(item.image) || safeMain,
        }))
        .filter((item) => Boolean(item.name));

      const cleanBaly = (overrides?.nextBaly ?? latestFlavorDraftRef.current.baly)
        .map((item) => ({
          name: item.name.trim(),
          image: sanitizeImageUrl(item.image) || "/products/baly-2l.png?v=3",
        }))
        .filter((item) => Boolean(item.name));

      const cleanIce = (overrides?.nextIce ?? latestFlavorDraftRef.current.ice)
        .map((item) => ({
          name: item.name.trim(),
          image: sanitizeImageUrl(item.image) || "/products/gelo-coco.png?v=2",
        }))
        .filter((item) => Boolean(item.name));

      const parsedCp = parseBrlInput(editComboPrice);
      const safeComboPrice = editHasCombo
        ? Number.isFinite(parsedCp) && parsedCp > 0
          ? Number(parsedCp.toFixed(2))
          : editingProduct.comboPrice && editingProduct.comboPrice > 0
            ? Number(editingProduct.comboPrice.toFixed(2))
            : 60
        : null;

      const resolvedIce = cleanIce.length > 0 ? cleanIce : DEFAULT_ICE_OPTIONS;
      const patch = {
        name: editName.trim() || editingProduct.name || "Produto",
        cat: editCat || editingProduct.cat || "Cervejas",
        ...(safePrice !== undefined ? { price: safePrice } : {}),
        image: safeMain,
        available: editAvailable,
        ...(editHasCombo
          ? {
              comboPrice: safeComboPrice,
              comboIceCount: Math.max(1, Math.min(12, editComboIceCount)),
              ginFlavors: cleanGin,
              comboBalyOptions: cleanBaly,
              comboBalyFlavors: cleanBaly.map((o) => o.name),
              comboIceOptions: resolvedIce,
              comboIceFlavors: resolvedIce.map((o) => o.name),
            }
          : { comboPrice: null }),
      };

      const metrics = estimateCatalogPayloadBytes({
        productId: editingProduct.id,
        ...patch,
      });

      return { patch, metrics, cleanGin, cleanBaly, cleanIce };
    },
    [
      editingProduct,
      editImage,
      editPrice,
      editComboPrice,
      editHasCombo,
      editName,
      editCat,
      editAvailable,
      editComboIceCount,
    ],
  );

  const persistCurrentComboDraft = useCallback(
    (overrides?: {
      nextMainImg?: string;
      nextGin?: FlavorOption[];
      nextBaly?: FlavorOption[];
      nextIce?: FlavorOption[];
    }): boolean => {
      if (isCreating || !editingProduct) return true;
      const built = buildSanitizedDraftPayload(overrides);
      if (!built) return false;
      if (!isCatalogPayloadWithinLimit(built.metrics)) {
        return false;
      }
      updateProductOverride(editingProduct.id, built.patch);
      return true;
    },
    [isCreating, editingProduct, buildSanitizedDraftPayload],
  );

  const triggerUploadFor = (target: FlavorUploadTarget, label?: string) => {
    uploadTargetRef.current = target;
    setUploadingTargetLabel(label ?? null);
    fileInputRef.current?.click();
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const target = uploadTargetRef.current;
    const sessionId = editorSessionRef.current;
    const targetProductId = editingProduct?.id ?? null;
    const creatingAtStart = isCreating;
    setUploadError(null);
    setIsUploading(true);
    try {
      const maxDim = target.kind === "main" ? 480 : 360;
      const maxChars = target.kind === "main" ? 280_000 : 140_000;
      let dataUrl = await compressImageFileToDataUrl(file, maxDim, maxChars);
      if (editorSessionRef.current !== sessionId) return;

      const buildOverridesForDataUrl = (url: string) => {
        if (target.kind === "main") {
          return { nextMainImg: url };
        }
        if (target.kind === "gin") {
          return {
            nextGin: latestFlavorDraftRef.current.gin.map((item, idx) =>
              idx === target.index ? { ...item, image: url } : item,
            ),
          };
        }
        if (target.kind === "baly") {
          return {
            nextBaly: latestFlavorDraftRef.current.baly.map((item, idx) =>
              idx === target.index ? { ...item, image: url } : item,
            ),
          };
        }
        return {
          nextIce: latestFlavorDraftRef.current.ice.map((item, idx) =>
            idx === target.index ? { ...item, image: url } : item,
          ),
        };
      };

      let candidateOverrides = buildOverridesForDataUrl(dataUrl);
      let builtCheck = buildSanitizedDraftPayload(candidateOverrides);
      if (builtCheck && !isCatalogPayloadWithinLimit(builtCheck.metrics)) {
        dataUrl = await compressImageFileToDataUrl(file, 240, 65_000);
        if (editorSessionRef.current !== sessionId) return;
        candidateOverrides = buildOverridesForDataUrl(dataUrl);
        builtCheck = buildSanitizedDraftPayload(candidateOverrides);
        if (builtCheck && !isCatalogPayloadWithinLimit(builtCheck.metrics)) {
          setUploadError(
            "O conjunto de fotos deste combo atingiu o limite máximo do servidor (3,8 MB). Remova ou reduza alguma foto antiga antes de adicionar esta.",
          );
          return;
        }
      }

      if (target.kind === "main") {
        setEditImage(dataUrl);
        if (targetProductId !== null && !creatingAtStart) {
          setBrokenImages((prev) => {
            if (!prev[targetProductId]) return prev;
            const next = { ...prev };
            delete next[targetProductId];
            return next;
          });
        }
        persistCurrentComboDraft(candidateOverrides);
        if (!creatingAtStart) {
          notifyModal("✓ Foto da garrafa salva automaticamente na loja!");
        }
      } else if (target.kind === "gin") {
        const nextGin = candidateOverrides.nextGin ?? latestFlavorDraftRef.current.gin;
        setEditGinFlavors(nextGin);
        persistCurrentComboDraft({ nextGin });
        if (!creatingAtStart) {
          const flavorName = nextGin[target.index]?.name ?? "Gin";
          notifyModal(`✓ Foto de "${flavorName}" salva na loja! Pode trocar a próxima.`);
        }
      } else if (target.kind === "baly") {
        const nextBaly = candidateOverrides.nextBaly ?? latestFlavorDraftRef.current.baly;
        setEditBalyOptions(nextBaly);
        persistCurrentComboDraft({ nextBaly });
        if (!creatingAtStart) {
          const flavorName = nextBaly[target.index]?.name ?? "Energético";
          notifyModal(`✓ Foto do energético "${flavorName}" salva na loja!`);
        }
      } else if (target.kind === "ice") {
        const nextIce = candidateOverrides.nextIce ?? latestFlavorDraftRef.current.ice;
        setEditIceOptions(nextIce);
        persistCurrentComboDraft({ nextIce });
        if (!creatingAtStart) {
          const flavorName = nextIce[target.index]?.name ?? "Gelo";
          notifyModal(`✓ Foto do gelo "${flavorName}" salva na loja!`);
        }
      }
    } catch (err) {
      if (editorSessionRef.current === sessionId) {
        setUploadError(err instanceof Error ? err.message : "Não foi possível carregar a imagem.");
      }
    } finally {
      setIsUploading(false);
      setUploadingTargetLabel(null);
      e.target.value = "";
    }
  };

  const applyEnergeticosToAllBalyCombos = () => {
    const cleanBaly = editBalyOptions
      .map((item) => ({
        name: item.name.trim(),
        image: sanitizeImageUrl(item.image) || "/products/baly-2l.png?v=3",
      }))
      .filter((item) => Boolean(item.name));

    if (cleanBaly.length === 0) {
      setUploadError("Adicione pelo menos 1 sabor de energético antes de replicar.");
      return;
    }

    const targets = products.filter(
      (p) =>
        Boolean(p.comboPrice != null) &&
        (Boolean(p.comboBalyOptions?.length) ||
          Boolean(p.comboBalyFlavors?.length) ||
          p.name.toLowerCase().includes("gin")),
    );
    const balyNames = cleanBaly.map((o) => o.name);
    for (const p of targets) {
      const metrics = estimateCatalogPayloadBytes({
        productId: p.id,
        name: p.name,
        price: p.price,
        image: p.image,
        available: p.available,
        cat: p.cat,
        comboPrice: p.comboPrice ?? null,
        comboIceCount: p.comboIceCount,
        ginFlavors: p.ginFlavors,
        comboBalyOptions: cleanBaly,
        comboBalyFlavors: balyNames,
        comboIceOptions: p.comboIceOptions,
        comboIceFlavors: p.comboIceFlavors,
      });
      if (!isCatalogPayloadWithinLimit(metrics)) {
        setUploadError(
          `As imagens de energético ultrapassam o limite de tamanho para o combo "${p.name}". Reduza ou remova alguma foto antes de replicar.`,
        );
        return;
      }
    }

    let count = 0;
    for (const p of targets) {
      updateProductOverride(p.id, {
        comboBalyOptions: cleanBaly,
        comboBalyFlavors: balyNames,
      });
      count++;
    }
    notifyModal(`✓ Fotos e sabores de Energético aplicados em ${count} combos de Gin!`);
    notify(`Energéticos sincronizados em ${count} combos!`);
  };

  const applyGelosToAllCombos = () => {
    const cleanIce = editIceOptions
      .map((item) => ({
        name: item.name.trim(),
        image: sanitizeImageUrl(item.image) || "/products/gelo-coco.png?v=2",
      }))
      .filter((item) => Boolean(item.name));

    if (cleanIce.length === 0) {
      setUploadError("Adicione pelo menos 1 sabor de gelo antes de replicar.");
      return;
    }

    const targets = products.filter(
      (p) => Boolean(p.comboPrice != null) || (p.sections?.includes("combos") ?? false),
    );
    const iceCount = Math.max(1, Math.min(12, editComboIceCount));
    const iceNames = cleanIce.map((o) => o.name);
    for (const p of targets) {
      const metrics = estimateCatalogPayloadBytes({
        productId: p.id,
        name: p.name,
        price: p.price,
        image: p.image,
        available: p.available,
        cat: p.cat,
        comboPrice: p.comboPrice ?? null,
        comboIceCount: iceCount,
        ginFlavors: p.ginFlavors,
        comboBalyOptions: p.comboBalyOptions,
        comboBalyFlavors: p.comboBalyFlavors,
        comboIceOptions: cleanIce,
        comboIceFlavors: iceNames,
      });
      if (!isCatalogPayloadWithinLimit(metrics)) {
        setUploadError(
          `As imagens de gelo ultrapassam o limite de tamanho para o combo "${p.name}". Reduza ou remova alguma foto antes de replicar.`,
        );
        return;
      }
    }

    let count = 0;
    for (const p of targets) {
      updateProductOverride(p.id, {
        comboIceCount: iceCount,
        comboIceOptions: cleanIce,
        comboIceFlavors: iceNames,
      });
      count++;
    }
    notifyModal(`✓ Fotos e sabores de Gelo aplicados em todos os ${count} combos!`);
    notify(`Gelos sincronizados em todos os ${count} combos!`);
  };

  const handleSave = (e?: FormEvent) => {
    e?.preventDefault();
    if (!editingProduct || isUploading) return;
    const trimmedName = editName.trim();
    const parsedPrice = parseBrlInput(editPrice);
    if (!trimmedName) {
      setUploadError("Informe o título do produto.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 50000) {
      setUploadError("Informe um preço válido maior que zero (ex: 5,99 ou 120,00).");
      return;
    }

    let parsedComboPrice: number | null = null;
    if (editHasCombo) {
      const cp = parseBrlInput(editComboPrice);
      if (!Number.isFinite(cp) || cp <= 0 || cp > 50000) {
        setUploadError("Informe um preço válido para o Combo (ex: 60,00) ou desative o Combo.");
        return;
      }
      parsedComboPrice = Number(cp.toFixed(2));
    }

    const rawImg =
      editImage.trim() || (isCreating ? "/logo.png" : editingProduct.image || "/logo.png");
    const safeImage = sanitizeImageUrl(rawImg);
    if (!safeImage) {
      setUploadError(
        "URL de imagem inválida. Use https://..., um arquivo enviado ou caminho /products/...",
      );
      return;
    }

    const cleanGinFlavors: FlavorOption[] = editGinFlavors
      .map((item) => ({
        name: item.name.trim(),
        image: sanitizeImageUrl(item.image) || safeImage,
      }))
      .filter((item) => Boolean(item.name));

    const cleanBalyOptions: FlavorOption[] = editBalyOptions
      .map((item) => ({
        name: item.name.trim(),
        image: sanitizeImageUrl(item.image) || "/products/baly-2l.png?v=3",
      }))
      .filter((item) => Boolean(item.name));

    const cleanIceOptions: FlavorOption[] = editIceOptions
      .map((item) => ({
        name: item.name.trim(),
        image: sanitizeImageUrl(item.image) || "/products/gelo-coco.png?v=2",
      }))
      .filter((item) => Boolean(item.name));

    if (editHasCombo && cleanIceOptions.length === 0) {
      setUploadError("Adicione pelo menos 1 sabor de gelo para o combo.");
      return;
    }

    const comboPatch = editHasCombo
      ? {
          comboPrice: parsedComboPrice,
          comboIceCount: Math.max(1, Math.min(12, editComboIceCount)),
          ginFlavors: cleanGinFlavors,
          comboBalyOptions: cleanBalyOptions,
          comboBalyFlavors: cleanBalyOptions.map((o) => o.name),
          comboIceOptions: cleanIceOptions,
          comboIceFlavors: cleanIceOptions.map((o) => o.name),
        }
      : {
          comboPrice: null,
        };

    const payloadMetrics = estimateCatalogPayloadBytes({
      productId: editingProduct.id,
      name: trimmedName,
      cat: editCat || editingProduct.cat || "Cervejas",
      price: Number(parsedPrice.toFixed(2)),
      image: safeImage,
      available: editAvailable,
      ...(isCreating ? { desc: trimmedName, isCustom: true } : {}),
      ...comboPatch,
    });
    if (!isCatalogPayloadWithinLimit(payloadMetrics)) {
      setUploadError(
        "As fotos deste produto ultrapassam o limite máximo de envio (3,8 MB). Remova ou substitua algumas imagens antes de salvar.",
      );
      return;
    }

    if (isCreating) {
      addCustomProduct({
        name: trimmedName,
        desc: trimmedName,
        cat: editCat || "Cervejas",
        price: Number(parsedPrice.toFixed(2)),
        image: safeImage,
        available: editAvailable,
        ...comboPatch,
      });
      notify(`Novo produto "${trimmedName}" adicionado à loja!`);
      closeEditor();
      setIsCreating(false);
      return;
    }

    updateProductOverride(editingProduct.id, {
      name: trimmedName,
      cat: editCat || editingProduct.cat,
      price: Number(parsedPrice.toFixed(2)),
      image: safeImage,
      available: editAvailable,
      ...comboPatch,
    });
    setBrokenImages((prev) => {
      if (!prev[editingProduct.id]) return prev;
      const next = { ...prev };
      delete next[editingProduct.id];
      return next;
    });
    notify(`Produto "${trimmedName}" atualizado na loja!`);
    closeEditor();
  };

  const handleResetOne = (productId: number) => {
    const original = PRODUCTS.find((p) => p.id === productId);
    resetProductOverride(productId);
    setBrokenImages((prev) => {
      if (!prev[productId]) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    if (original && editingProduct?.id === productId) {
      populateFormFromProduct(original);
      notifyModal("✓ Produto restaurado para o padrão original.");
      notify("Produto restaurado para o padrão original.");
      return;
    }
    closeEditor();
    notify(original ? "Produto restaurado para o padrão original." : "Produto removido do catálogo.");
  };

  let comboStep = 1;
  const ginStepNum = comboStep++;
  const balyStepNum = comboStep++;
  const iceStepNum = comboStep;

  return (
    <div className="min-h-screen pb-16 text-foreground">
      {syncError && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-xl rounded-xl bg-red-700 p-4 text-sm text-white shadow-lg"
        >
          <p className="font-bold">A alteração NÃO foi salva na loja.</p>
          <p className="break-words">{syncError}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            {/autentica[çc][ãa]o|sess[ãa]o|permiss[ãa]o|401|403/i.test(syncError) && (
              <button
                type="button"
                onClick={() => {
                  const msg = syncError;
                  setSyncError(null);
                  window.dispatchEvent(
                    new CustomEvent("adega:staff-auth-expired", {
                      detail: {
                        message: `${msg} Digite o PIN de administrador novamente para salvar.`,
                      },
                    }),
                  );
                }}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-black text-red-800 shadow transition hover:bg-amber-100"
              >
                Entrar novamente (PIN)
              </button>
            )}
            <button type="button" onClick={() => setSyncError(null)} className="text-xs underline">
              Fechar
            </button>
          </div>
        </div>
      )}
      {/* Input único oculto para upload rápido de foto principal ou de qualquer card de Gin / Energético / Gelo */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleImageFileChange(e)}
        className="hidden"
      />

      {/* Header premium em vidro líquido */}
      <header className="adega-glass-header sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5 px-4 py-3.5 md:flex-row md:items-center md:justify-between md:gap-3">
          <div className="flex min-w-0 items-center gap-3 md:flex-1">
            <div className="relative h-10 w-10 shrink-0">
              <div className="absolute -inset-0.5 rounded-full bg-primary/35 blur-sm" />
              <img
                src="/logo.png"
                alt="Logo Adega da Vila"
                className="relative h-10 w-10 shrink-0 rounded-full border border-primary/50 object-cover shadow-md"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-base font-extrabold tracking-tight whitespace-nowrap sm:text-lg">
                  Adega da Vila
                </h1>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-[10px] font-black tracking-wide text-primary">
                  <Sparkles className="h-3 w-3" />
                  ADMIN • FORMATO DA LOJA
                </span>
              </div>
              <p className="truncate text-[11px] text-muted-foreground sm:whitespace-normal">
                Entre em Combos igual ao site para trocar rápido as fotos de Gin, Energético e Gelo
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:justify-end">
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCat((prev) => (prev === "Combos" ? "Todas" : "Combos"));
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black transition ${
                cat === "Combos"
                  ? "border-amber-400 bg-amber-500/25 text-amber-200 shadow-glow"
                  : "border-amber-500/45 bg-amber-500/10 text-amber-300 hover:border-amber-400 hover:bg-amber-500/20"
              }`}
            >
              <Crown className="h-3.5 w-3.5 text-amber-400" />
              <span>Combos VIP</span>
            </button>
            <button
              type="button"
              onClick={openCreator}
              className="adega-btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Novo produto</span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-bold transition hover:border-primary/60 hover:bg-white/[0.08]"
            >
              <Store className="h-3.5 w-3.5 text-primary" />
              <span>Ver Loja</span>
            </Link>
            <Link
              to="/pedidos"
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-1.5 text-xs font-extrabold text-primary transition hover:bg-primary/25"
            >
              <span>Separar Pedidos</span>
            </Link>
            <Link
              to="/motoboy"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-extrabold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <span>Motoboy</span>
            </Link>
          </div>
        </div>

        {/* Busca rápida */}
        <div className="mx-auto max-w-6xl space-y-2.5 px-4 pb-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              aria-label="Buscar produto para editar"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto ou combo para editar (nome, marca ou categoria)..."
              className="adega-input w-full rounded-full py-2.5 pr-10 pl-10 text-base outline-none sm:text-sm"
            />
            {search && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-3.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div role="status" className="mx-auto mt-3.5 max-w-6xl px-4">
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200 shadow-lg backdrop-blur-md">
            <Check className="h-4 w-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pt-4">
        {/* Grade Visual de Categorias IDÊNTICA à da Loja (2 fileiras horizontais com card VIP de Combos) */}
        {!search.trim() && (
          <section className="mb-5">
            <div className="grid auto-cols-[124px] grid-flow-col grid-rows-2 gap-2.5 overflow-x-auto pb-1.5 scrollbar-none sm:auto-cols-[156px] sm:gap-3">
              {CATEGORIES.map((c) => {
                const active = cat === c.id;
                const isComboTile = c.id === "Combos";
                if (isComboTile) {
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setCat("Combos");
                      }}
                      className="group flex flex-col items-center gap-1.5 text-center transition active:scale-95"
                    >
                      <div
                        className={`relative flex h-20 w-full flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-br from-[#1b150b] via-[#120f0a] to-[#1a1409] p-1 shadow-md transition duration-200 sm:h-24 sm:p-1.5 ${
                          active
                            ? "border-amber-400 ring-2 ring-amber-400/45 shadow-glow"
                            : "border-amber-500/45 group-hover:-translate-y-0.5 group-hover:border-amber-400"
                        }`}
                      >
                        <div className="flex items-center justify-between px-0.5">
                          <span className="rounded-full border border-orange-400/60 bg-orange-500/10 px-1.5 py-px text-[6px] font-bold tracking-wider text-orange-300 uppercase sm:text-[7px]">
                            Especial
                          </span>
                          <Wine className="h-2.5 w-2.5 shrink-0 text-amber-400 sm:h-3 sm:w-3" />
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {c.images.map((img, idx) => (
                            <div
                              key={idx}
                              className="flex h-11 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 shadow-sm sm:h-14"
                            >
                              <img src={img} alt={c.label} className="h-full w-full object-contain" />
                            </div>
                          ))}
                        </div>
                      </div>
                      <span className="line-clamp-1 text-[11px] font-bold text-amber-300 sm:text-xs">
                        {c.label}
                      </span>
                    </button>
                  );
                }
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setCat(c.id);
                    }}
                    className="group flex flex-col items-center gap-1.5 text-center transition active:scale-95"
                  >
                    <div
                      className={`relative flex h-20 w-full items-center justify-center overflow-hidden rounded-2xl border bg-gradient-to-b from-white to-[#f4f0e6] px-1 py-1 shadow-md transition duration-200 sm:h-24 sm:px-1.5 ${
                        active
                          ? "border-primary ring-2 ring-primary/40 shadow-glow"
                          : "border-white/15 group-hover:-translate-y-0.5 group-hover:border-primary/70"
                      }`}
                    >
                      {c.badge && (
                        <span className="absolute top-1 left-1 z-10 rounded-md bg-[#E74C3C] px-1.5 py-0.5 text-[9px] font-black text-white shadow-sm">
                          {c.badge}
                        </span>
                      )}
                      <div
                        className={`flex h-full w-full items-center justify-center ${
                          c.images.length >= 5
                            ? "-space-x-2.5 sm:-space-x-2"
                            : c.images.length >= 3
                              ? "-space-x-2"
                              : "-space-x-1.5"
                        }`}
                      >
                        {c.images.map((img, idx) => (
                          <img
                            key={idx}
                            src={img}
                            alt={c.label}
                            className={`shrink-0 rounded object-contain mix-blend-multiply transition duration-300 group-hover:scale-105 ${
                              c.images.length >= 5
                                ? "h-16 w-8 sm:h-20 sm:w-10"
                                : c.images.length >= 3
                                  ? "h-16 w-11 sm:h-20 sm:w-14"
                                  : "h-16 w-14 sm:h-20 sm:w-16"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <span
                      className={`line-clamp-1 text-[11px] font-bold sm:text-xs ${
                        active ? "text-primary" : "text-foreground/90 group-hover:text-primary"
                      }`}
                    >
                      {c.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-extrabold text-foreground">
              {search.trim() ? `Busca: "${search}"` : cat === "Todas" ? "Todos os Produtos" : cat}
            </span>
            <span className="tabular-price rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs font-semibold">
              {filteredProducts.length} {filteredProducts.length === 1 ? "item" : "itens"}
            </span>
          </div>
          {cat !== "Todas" && (
            <button
              type="button"
              onClick={() => {
                setCat("Todas");
                setComboTab("all");
              }}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-bold text-primary transition hover:border-primary/60 hover:bg-white/[0.08]"
            >
              Ver todas as categorias ✕
            </button>
          )}
        </div>

        {/* SEÇÃO DE COMBOS IGUAL À DA LOJA (Header VIP Black & Gold + Cards VIP em 2 colunas) */}
        {cat === "Combos" ? (
          <div className="space-y-4">
            <div className="adega-card-vip relative overflow-hidden rounded-3xl p-4 sm:p-6">
              <div className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-amber-500/20 blur-3xl" />
              <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-[10px] font-black tracking-widest text-amber-300 uppercase">
                    <Crown className="h-3 w-3" /> Adega da Vila • Editar Combos VIP
                  </span>
                  <h2 className="mt-2 bg-gradient-to-r from-amber-100 via-yellow-300 to-amber-500 bg-clip-text font-display text-xl font-black text-transparent sm:text-2xl">
                    Brindar com os Amigos
                  </h2>
                  <p className="mt-0.5 text-xs text-amber-100/75">
                    Toque em qualquer combo abaixo para abrir igual ao site e trocar rápido as fotos de Gin, Energético e Gelo
                  </p>
                </div>
                <div className="flex shrink-0 flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none">
                  {[
                    { id: "all" as const, label: "Todos" },
                    { id: "whisky" as const, label: "🥃 Whisky" },
                    { id: "gin" as const, label: "🍸 Gin" },
                    { id: "vodka" as const, label: "🧊 Vodka" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setComboTab(tab.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                        comboTab === tab.id
                          ? "adega-btn-primary"
                          : "border border-amber-500/30 bg-black/40 text-amber-200 hover:border-amber-400"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="adega-card rounded-3xl p-10 text-center text-sm text-muted-foreground">
                Nenhum combo encontrado nessa aba.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredProducts.map((p) => (
                  <AdminVipComboCard
                    key={`vip-admin-${p.id}`}
                    product={p}
                    isEdited={Boolean(productOverrides[p.id])}
                    isBroken={brokenImages[p.id] === p.image}
                    onEdit={openEditor}
                    onToggleAvailable={handleToggleAvailable}
                    onImageError={handleBrokenImage}
                  />
                ))}
              </div>
            )}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="adega-card rounded-3xl p-10 text-center text-sm text-muted-foreground">
            Nenhum produto encontrado para esse filtro.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredProducts.map((p) => (
              <AdminProductCard
                key={p.id}
                product={p}
                isEdited={Boolean(productOverrides[p.id])}
                isBroken={brokenImages[p.id] === p.image}
                onEdit={openEditor}
                onToggleAvailable={handleToggleAvailable}
                onImageError={handleBrokenImage}
              />
            ))}
          </div>
        )}
      </main>

      {/* MODAL DE EDIÇÃO NO MESMO FORMATO DO MODAL DO SITE (index.tsx) */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
          onClick={closeEditor}
        >
          <div
            className="adega-card-premium max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl px-5 pb-5 sm:rounded-3xl sm:px-6 sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="admin-edit-title" className="sr-only">
              {isCreating ? "Novo produto" : `Editar ${editingProduct.name}`}
            </h2>
            {/* Barra superior idêntica ao modal da vitrine */}
            <div className="sticky top-0 z-20 mb-4 flex items-center justify-between gap-2 border-b border-white/[0.08] bg-card/95 pt-4 pb-3 backdrop-blur-xl sm:pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-bold text-foreground transition hover:border-primary/60 hover:bg-white/[0.09]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Voltar</span>
                </button>
                <span className="rounded-full border border-primary/35 bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
                  {isCreating ? "Novo Produto" : editCat}
                </span>
                {editHasCombo && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-black text-amber-300">
                    <Crown className="h-3 w-3" />
                    Combo VIP
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!isCreating && productOverrides[editingProduct.id] && (
                  <button
                    type="button"
                    onClick={() => handleResetOne(editingProduct.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-muted-foreground transition hover:text-foreground"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>
                      {PRODUCTS.some((p) => p.id === editingProduct.id) ? "Restaurar" : "Excluir"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Fechar editor"
                  onClick={closeEditor}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-foreground shadow-sm transition hover:border-white/20 hover:bg-white/[0.12]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Aviso instantâneo de foto salva automaticamente */}
            {isUploading && (
              <div
                role="status"
                aria-live="polite"
                className="mb-3 flex items-center gap-2 rounded-2xl border border-primary/40 bg-primary/15 px-3.5 py-2.5 text-xs font-extrabold text-primary"
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  Processando foto{uploadingTargetLabel ? ` de ${uploadingTargetLabel}` : ""}...
                </span>
              </div>
            )}
            {modalNotice && !isUploading && (
              <div
                role="status"
                aria-live="polite"
                className="mb-3 flex items-center gap-2 rounded-2xl border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-extrabold text-emerald-300"
              >
                <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{modalNotice}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              {/* Cabeçalho lado a lado IDÊNTICO ao modal do site: Foto à esquerda + Título e Botões Só Garrafa / Combo à direita */}
              <div className="flex flex-row items-start gap-3.5 sm:items-center sm:gap-5">
                <div className="flex shrink-0 flex-col items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => triggerUploadFor({ kind: "main" }, editName || "garrafa")}
                    title="Toque para trocar a foto principal da garrafa"
                    className="group relative aspect-square w-24 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-white to-[#f6f3ec] shadow-md transition hover:border-primary sm:w-40"
                  >
                    <img
                      src={sanitizeImageUrl(editImage) || editingProduct.image}
                      alt={editName || editingProduct.name}
                      onError={(e) => {
                        if (e.currentTarget.src !== editingProduct.image) {
                          e.currentTarget.src = editingProduct.image;
                        }
                      }}
                      className="h-full w-full object-contain p-1.5 transition group-hover:scale-105 sm:p-2"
                    />
                    <span className="absolute inset-x-1.5 bottom-1.5 inline-flex items-center justify-center gap-1 rounded-xl bg-black/80 px-2 py-1 text-[10px] font-extrabold text-amber-300 shadow ring-1 ring-white/15">
                      <ImagePlus className="h-3 w-3 shrink-0" />
                      <span>Trocar foto</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMainUrlInput((v) => !v)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground hover:text-primary"
                  >
                    <Link2 className="h-3 w-3" />
                    <span>{showMainUrlInput ? "Ocultar link" : "Usar link URL"}</span>
                  </button>
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <label htmlFor="admin-prod-name" className="sr-only">
                      Título do produto
                    </label>
                    <input
                      id="admin-prod-name"
                      type="text"
                      maxLength={140}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nome da bebida (ex: Gin Eternit 900ml)"
                      className="adega-input w-full rounded-xl px-3 py-2 font-display text-base font-extrabold tracking-tight text-foreground outline-none sm:text-lg"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      id="admin-prod-cat"
                      aria-label="Categoria do produto"
                      value={editCat}
                      onChange={(e) => setEditCat(e.target.value)}
                      className="adega-input rounded-xl px-2.5 py-1.5 text-xs font-bold text-foreground outline-none"
                    >
                      {CATEGORIES.filter(
                        (c) =>
                          c.id !== "Todas" &&
                          c.id !== "Ofertas" &&
                          c.id !== "Conveniência" &&
                          c.id !== "Combos",
                      ).map((c) => (
                        <option key={c.id} value={c.id} className="bg-background text-foreground">
                          {c.label}
                        </option>
                      ))}
                      {editCat &&
                        !CATEGORIES.some(
                          (c) =>
                            c.id !== "Todas" &&
                            c.id !== "Ofertas" &&
                            c.id !== "Conveniência" &&
                            c.id !== "Combos" &&
                            c.id === editCat,
                        ) && (
                          <option value={editCat} className="bg-background text-foreground">
                            {editCat}
                          </option>
                        )}
                    </select>

                    <button
                      type="button"
                      onClick={() => setEditAvailable((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
                        editAvailable
                          ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                          : "border-destructive/50 bg-destructive/15 text-destructive"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          editAvailable ? "bg-emerald-400" : "bg-destructive"
                        }`}
                      />
                      <span>{editAvailable ? "Ativo na loja" : "Indisponível"}</span>
                    </button>
                  </div>

                  {/* Os mesmos 2 cards lado a lado do site: "Só a Garrafa" e "Combo" */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-white/12 bg-white/[0.03] px-2.5 py-2">
                      <label
                        htmlFor="admin-prod-price"
                        className="block text-[10px] font-bold text-muted-foreground"
                      >
                        Só a Garrafa (R$)
                      </label>
                      <input
                        id="admin-prod-price"
                        type="text"
                        inputMode="decimal"
                        maxLength={16}
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        placeholder="Ex: 30,00"
                        className="tabular-price mt-0.5 w-full bg-transparent text-base font-black text-foreground outline-none"
                      />
                    </div>

                    <div
                      className={`rounded-xl border px-2.5 py-2 transition ${
                        editHasCombo
                          ? "border-primary bg-primary/15 shadow-sm"
                          : "border-white/10 bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <label
                          htmlFor="admin-prod-combo-price"
                          className={`text-[10px] font-extrabold ${
                            editHasCombo ? "text-primary" : "text-muted-foreground"
                          }`}
                        >
                          Combo (R$)
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setEditHasCombo((prev) => {
                              const next = !prev;
                              if (next && !editComboPrice) {
                                const base = parseBrlInput(editPrice);
                                setEditComboPrice(
                                  Number.isFinite(base) && base > 0
                                    ? (base + 30).toFixed(2).replace(".", ",")
                                    : "60,00",
                                );
                              }
                              return next;
                            });
                          }}
                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-black transition ${
                            editHasCombo
                              ? "bg-emerald-500/25 text-emerald-300"
                              : "bg-primary/20 text-primary hover:bg-primary/30"
                          }`}
                        >
                          {editHasCombo ? "✓ Ativo" : "+ Ativar"}
                        </button>
                      </div>
                      <input
                        id="admin-prod-combo-price"
                        type="text"
                        inputMode="decimal"
                        maxLength={16}
                        disabled={!editHasCombo}
                        value={editComboPrice}
                        onChange={(e) => setEditComboPrice(e.target.value)}
                        placeholder={editHasCombo ? "Ex: 50,00" : "Desativado"}
                        className="tabular-price mt-0.5 w-full bg-transparent text-base font-black text-amber-300 outline-none disabled:opacity-40"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {showMainUrlInput && (
                <div className="adega-inset rounded-2xl p-2.5">
                  <input
                    type="text"
                    aria-label="URL da foto principal do produto"
                    value={editImage}
                    onChange={(e) => setEditImage(e.target.value)}
                    placeholder="Cole a URL HTTPS ou caminho (/products/...) da foto principal"
                    className="adega-input w-full rounded-xl px-3 py-2 text-base text-foreground outline-none sm:text-xs"
                  />
                </div>
              )}

              {/* SEÇÃO VISUAL IDÊNTICA AO SITE: 1. GIN • 2. ENERGÉTICO • 3. ESCOLHA 3 GELOS */}
              {editHasCombo && (
                <div className="space-y-5 border-t border-white/[0.08] pt-4">
                  {/* 1. ESCOLHA O SABOR DO GIN */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-extrabold text-foreground">
                          {ginStepNum}. Escolha o sabor do Gin
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Toque na garrafa de qualquer card para trocar a imagem na hora
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditGinFlavors((prev) => [
                            ...prev,
                            {
                              name: `Sabor ${prev.length + 1}`,
                              image: sanitizeImageUrl(editImage) || editingProduct.image,
                            },
                          ])
                        }
                        className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Adicionar sabor</span>
                      </button>
                    </div>

                    {/* Atalhos rápidos de garrafas sem fundo */}
                    <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                      {GIN_PRESETS.map((preset) => {
                        const already = editGinFlavors.some(
                          (g) => g.name.toLowerCase() === preset.name.toLowerCase(),
                        );
                        return (
                          <button
                            key={`${preset.name}-${preset.image}`}
                            type="button"
                            onClick={() => {
                              if (already) return;
                              setEditGinFlavors((prev) => [...prev, { ...preset }]);
                            }}
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                              already
                                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                                : "border-white/10 bg-white/[0.04] text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            }`}
                          >
                            {already ? `✓ ${preset.name}` : `+ ${preset.name}`}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {editGinFlavors.map((gf, idx) => {
                        const ginImgSrc =
                          gf.image.startsWith("/products/gins/") && !gf.image.includes("?")
                            ? `${gf.image}?v=3`
                            : gf.image;
                        return (
                          <div
                            key={`gin-card-${idx}`}
                            className="relative flex h-full w-full flex-col items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 text-center transition hover:border-primary/50"
                          >
                            <button
                              type="button"
                              aria-label={`Remover sabor ${gf.name}`}
                              onClick={() =>
                                setEditGinFlavors((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute top-2 right-2 z-10 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-destructive transition hover:bg-destructive hover:text-white"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>

                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() =>
                                triggerUploadFor({ kind: "gin", index: idx }, `Gin ${gf.name}`)
                              }
                              title="Toque para trocar a imagem deste Gin"
                              className="group relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5"
                            >
                              <img
                                src={ginImgSrc}
                                alt={gf.name}
                                className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] transition group-hover:scale-105"
                              />
                              <span className="absolute bottom-1 inline-flex items-center gap-1 rounded-full bg-black/80 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 shadow ring-1 ring-white/15">
                                <Camera className="h-3 w-3" />
                                <span>Trocar foto</span>
                              </span>
                            </button>

                            <input
                              type="text"
                              aria-label={`Nome do sabor de Gin ${idx + 1}`}
                              value={gf.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditGinFlavors((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                                );
                              }}
                              placeholder="Nome do sabor"
                              className="adega-input w-full rounded-xl px-2 py-1.5 text-center text-base font-bold text-foreground outline-none sm:text-xs"
                            />
                          </div>
                        );
                      })}

                      {/* Card + Adicionar direto no grid */}
                      <button
                        type="button"
                        onClick={() =>
                          setEditGinFlavors((prev) => [
                            ...prev,
                            {
                              name: `Sabor ${prev.length + 1}`,
                              image: sanitizeImageUrl(editImage) || editingProduct.image,
                            },
                          ])
                        }
                        className="flex min-h-[168px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-3 text-center text-xs font-bold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
                      >
                        <Plus className="h-5 w-5" />
                        <span>+ Novo sabor de Gin / Garrafa</span>
                      </button>
                    </div>
                  </div>

                  {/* 2. ESCOLHA O SABOR DO ENERGÉTICO */}
                  <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-extrabold text-foreground">
                          {balyStepNum}. Escolha o sabor do Energético
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Toque na foto de cada energético para mudar a imagem rapidamente
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {editBalyOptions.length > 0 && (
                          <button
                            type="button"
                            onClick={applyEnergeticosToAllBalyCombos}
                            title="Copia estas fotos e sabores de energético para todos os combos de Gin"
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300 transition hover:bg-emerald-500/25"
                          >
                            <CopyCheck className="h-3 w-3" />
                            <span>Aplicar em todos os Gins</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setEditBalyOptions((prev) => [
                              ...prev,
                              {
                                name: `Energético ${prev.length + 1}`,
                                image: "/products/baly-2l.png?v=3",
                              },
                            ])
                          }
                          className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Adicionar energético</span>
                        </button>
                      </div>
                    </div>

                    {/* Atalhos rápidos de energético (Baly e Red Bull) */}
                    <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                      {ENERGETICO_PRESETS.map((preset) => {
                        const already = editBalyOptions.some(
                          (b) => b.name.toLowerCase() === preset.name.toLowerCase(),
                        );
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => {
                              if (already) return;
                              setEditBalyOptions((prev) => [...prev, { ...preset }]);
                            }}
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                              already
                                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                                : "border-white/10 bg-white/[0.04] text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            }`}
                          >
                            {already ? `✓ ${preset.name}` : `+ ${preset.name}`}
                          </button>
                        );
                      })}
                    </div>

                    <div
                      className={`grid grid-cols-2 gap-2.5 ${
                        editBalyOptions.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-3"
                      }`}
                    >
                      {editBalyOptions.map((opt, idx) => {
                        const imgSrc =
                          opt.image === "/products/baly-2l.png"
                            ? "/products/baly-2l.png?v=3"
                            : opt.image || "/products/baly-2l.png?v=3";
                        return (
                          <div
                            key={`baly-card-${idx}`}
                            className="relative flex h-full w-full flex-col items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 text-center transition hover:border-primary/50"
                          >
                            <button
                              type="button"
                              aria-label={`Remover energético ${opt.name}`}
                              onClick={() =>
                                setEditBalyOptions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute top-2 right-2 z-10 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-destructive transition hover:bg-destructive hover:text-white"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>

                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() =>
                                triggerUploadFor(
                                  { kind: "baly", index: idx },
                                  `Energético ${opt.name}`,
                                )
                              }
                              title="Toque para trocar a imagem deste Energético"
                              className="group relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5"
                            >
                              <img
                                src={imgSrc}
                                alt={opt.name}
                                className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] transition group-hover:scale-105"
                              />
                              <span className="absolute bottom-1 inline-flex items-center gap-1 rounded-full bg-black/80 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 shadow ring-1 ring-white/15">
                                <Camera className="h-3 w-3" />
                                <span>Trocar foto</span>
                              </span>
                            </button>

                            <input
                              type="text"
                              aria-label={`Nome do energético ${idx + 1}`}
                              value={opt.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditBalyOptions((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                                );
                              }}
                              placeholder="Nome do energético"
                              className="adega-input w-full rounded-xl px-2 py-1.5 text-center text-base font-bold text-foreground outline-none sm:text-xs"
                            />
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() =>
                          setEditBalyOptions((prev) => [
                            ...prev,
                            {
                              name: `Energético ${prev.length + 1}`,
                              image: "/products/baly-2l.png?v=3",
                            },
                          ])
                        }
                        className="flex min-h-[168px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-3 text-center text-xs font-bold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
                      >
                        <Plus className="h-5 w-5" />
                        <span>
                          {editBalyOptions.length === 0
                            ? "+ Ativar escolha de Energético (substitui 4x Red Bull fixo)"
                            : "+ Novo sabor de Energético"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* 3. ESCOLHA 3 GELOS */}
                  <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-extrabold text-foreground">
                          {iceStepNum}. Escolha {editComboIceCount} gelos
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Toque na foto de qualquer gelo para trocar a imagem na hora
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-2 py-0.5">
                          <button
                            type="button"
                            aria-label="Diminuir quantidade de gelos"
                            onClick={() => setEditComboIceCount((c) => Math.max(1, c - 1))}
                            className="grid h-5 w-5 place-items-center rounded-full bg-secondary text-xs font-black"
                          >
                            −
                          </button>
                          <span className="tabular-price text-[11px] font-extrabold text-amber-300">
                            {editComboIceCount} gelos
                          </span>
                          <button
                            type="button"
                            aria-label="Aumentar quantidade de gelos"
                            onClick={() => setEditComboIceCount((c) => Math.min(12, c + 1))}
                            className="adega-btn-primary grid h-5 w-5 place-items-center rounded-full text-xs font-black"
                          >
                            +
                          </button>
                        </div>

                        {editIceOptions.length > 0 && (
                          <button
                            type="button"
                            onClick={applyGelosToAllCombos}
                            title="Copia estas fotos e sabores de gelo para todos os combos da loja"
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300 transition hover:bg-emerald-500/25"
                          >
                            <CopyCheck className="h-3 w-3" />
                            <span>Aplicar em todos os Combos</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                      {DEFAULT_ICE_OPTIONS.map((preset) => {
                        const already = editIceOptions.some(
                          (o) => o.name.toLowerCase() === preset.name.toLowerCase(),
                        );
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => {
                              if (already) return;
                              setEditIceOptions((prev) => [...prev, { ...preset }]);
                            }}
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                              already
                                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                                : "border-white/10 bg-white/[0.04] text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            }`}
                          >
                            {already ? `✓ ${preset.name}` : `+ ${preset.name}`}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {editIceOptions.map((opt, idx) => (
                        <div
                          key={`ice-card-${idx}`}
                          className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 transition hover:border-primary/50"
                        >
                          <button
                            type="button"
                            disabled={isUploading}
                            onClick={() =>
                              triggerUploadFor({ kind: "ice", index: idx }, `Gelo ${opt.name}`)
                            }
                            title="Toque para trocar a foto deste Gelo"
                            className="group relative flex h-16 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] p-1"
                          >
                            <img
                              src={opt.image || "/products/gelo-coco.png?v=2"}
                              alt={opt.name}
                              className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)] transition group-hover:scale-105"
                            />
                            <span className="absolute -bottom-1 inline-flex items-center gap-0.5 rounded-full bg-black/85 px-1.5 py-px text-[8px] font-extrabold text-amber-300 ring-1 ring-white/15">
                              <Camera className="h-2.5 w-2.5" />
                              Foto
                            </span>
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <input
                              type="text"
                              aria-label={`Nome do gelo ${idx + 1}`}
                              value={opt.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditIceOptions((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                                );
                              }}
                              placeholder="Nome do gelo"
                              className="adega-input w-full rounded-xl px-2.5 py-1.5 text-base font-bold text-foreground outline-none sm:text-xs"
                            />
                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() =>
                                triggerUploadFor({ kind: "ice", index: idx }, `Gelo ${opt.name}`)
                              }
                              className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-300 hover:underline"
                            >
                              <ImagePlus className="h-3 w-3" />
                              <span>Trocar imagem do gelo</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            aria-label={`Remover gelo ${opt.name}`}
                            onClick={() =>
                              setEditIceOptions((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-destructive/15 text-destructive transition hover:bg-destructive hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          setEditIceOptions((prev) => [
                            ...prev,
                            {
                              name: `Gelo ${prev.length + 1}`,
                              image: "/products/gelo-coco.png?v=2",
                            },
                          ])
                        }
                        className="flex min-h-[76px] items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-3 text-xs font-bold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
                      >
                        <Plus className="h-4 w-4" />
                        <span>+ Adicionar sabor de gelo</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {uploadError && (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive"
                >
                  {uploadError}
                </p>
              )}

              <div className="sticky bottom-0 z-10 -mx-5 border-t border-white/[0.08] bg-card/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:-mx-6 sm:px-6 sm:pb-1">
                <button
                  type="submit"
                  disabled={isUploading}
                  className="adega-btn-primary w-full rounded-2xl py-3.5 text-sm font-extrabold shadow-lg disabled:opacity-50"
                >
                  {isCreating ? "+ Adicionar produto na Loja" : "Salvar alterações na Loja"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminPage() {
  const initialAuth = Route.useLoaderData();
  return (
    <StaffAuthGate
      role="admin"
      title="Painel Admin • Adega da Vila"
      subtitle="Acesso restrito para edição de preços, fotos e catálogo."
      initialAuth={initialAuth}
    >
      <AdminContent />
    </StaffAuthGate>
  );
}
