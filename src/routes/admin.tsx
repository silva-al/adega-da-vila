import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  Trash2,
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
  resetProductOverride,
  sanitizeImageUrl,
  updateProductOverride,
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
          "Painel administrativo para editar foto, título, preços e sabores dos combos da loja.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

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
  { name: "Tropical", image: "/products/baly-2l.png?v=3" },
  { name: "Morango & Pêssego", image: "/products/baly-2l.png?v=3" },
  { name: "Melancia", image: "/products/baly-2l.png?v=3" },
  { name: "Tradicional", image: "/products/baly-2l.png?v=3" },
  { name: "Maçã Verde", image: "/products/baly-2l.png?v=3" },
  { name: "Coco & Açaí", image: "/products/baly-2l.png?v=3" },
  { name: "Red Bull Tradicional", image: "/products/redbull-250.jpg" },
  { name: "Red Bull Melancia", image: "/products/redbull-melancia-250.jpg" },
  { name: "Red Bull Tropical", image: "/products/redbull-maracuja-250.jpg" },
  { name: "Red Bull Cereja", image: "/products/redbull-cereja-250.jpg" },
  { name: "Red Bull Amora", image: "/products/redbull-amora-250.jpg" },
  { name: "Red Bull Zero", image: "/products/redbull-zero-250.jpg" },
];

export function parseBrlInput(raw: string): number {
  const cleaned = raw.trim().replace(/^R\$\s*/i, "");
  if (!cleaned || cleaned.startsWith("-")) return Number.NaN;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(cleaned)) {
    return Number.NaN;
  }
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  return Number(normalized);
}

function compressImageFileToDataUrl(file: File, maxDim = 480): Promise<string> {
  const mime = file.type.toLowerCase();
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
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo não é uma imagem válida"));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível processar a imagem neste navegador."));
          return;
        }
        const preserveAlpha = mime === "image/png" || mime === "image/webp";
        if (preserveAlpha) {
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const webpUrl = canvas.toDataURL("image/webp", 0.86);
          if (webpUrl.startsWith("data:image/webp")) {
            resolve(webpUrl);
          } else {
            resolve(canvas.toDataURL("image/png"));
          }
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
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
  onImageError: (productId: number) => void;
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
      role="button"
      tabIndex={0}
      onClick={() => onEdit(p)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onEdit(p);
        }
      }}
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
            onError={() => onImageError(p.id)}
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

type FlavorUploadTarget =
  | { kind: "main" }
  | { kind: "gin"; index: number }
  | { kind: "baly"; index: number }
  | { kind: "ice"; index: number };

function AdminContent() {
  const { products, productOverrides } = useStore("catalog");
  const [cat, setCat] = useState("Todas");
  const [comboTab, setComboTab] = useState<"all" | "whisky" | "gin" | "vodka">("all");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreating, setIsCreating] = useState(false);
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
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<FlavorUploadTarget>({ kind: "main" });
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!editingProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditingProduct(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingProduct]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const filteredProducts = useMemo(() => {
    const convenienciaCats = new Set(["Churrasco", "Chocolates", "Salgadinhos"]);
    const q = deferredSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        cat === "Todas" ||
        (cat === "Conveniência"
          ? convenienciaCats.has(p.cat) || p.id === 11
          : cat === "Combos"
            ? Boolean(p.comboPrice != null) || (p.sections?.includes("combos") ?? false)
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
    setUploadError(null);
  }, []);

  const openEditor = useCallback(
    (p: Product) => {
      setIsCreating(false);
      setEditingProduct(p);
      populateFormFromProduct(p);
    },
    [populateFormFromProduct],
  );

  const openCreator = () => {
    const draft: Product = {
      id: 0,
      name: "",
      cat: cat !== "Todas" && cat !== "Ofertas" && cat !== "Conveniência" && cat !== "Combos" ? cat : "Destilados",
      price: 0,
      ...(cat === "Combos" ? { comboPrice: 60 } : {}),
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

  const handleBrokenImage = useCallback((productId: number) => {
    setBrokenImages((prev) => (prev[productId] ? prev : { ...prev, [productId]: true }));
  }, []);

  const triggerUploadFor = (target: FlavorUploadTarget) => {
    uploadTargetRef.current = target;
    fileInputRef.current?.click();
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const target = uploadTargetRef.current;
    setUploadError(null);
    setIsUploading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      if (target.kind === "main") {
        setEditImage(dataUrl);
      } else if (target.kind === "gin") {
        setEditGinFlavors((prev) =>
          prev.map((item, idx) => (idx === target.index ? { ...item, image: dataUrl } : item)),
        );
      } else if (target.kind === "baly") {
        setEditBalyOptions((prev) =>
          prev.map((item, idx) => (idx === target.index ? { ...item, image: dataUrl } : item)),
        );
      } else if (target.kind === "ice") {
        setEditIceOptions((prev) =>
          prev.map((item, idx) => (idx === target.index ? { ...item, image: dataUrl } : item)),
        );
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Não foi possível carregar a imagem.");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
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

    const rawImg = editImage.trim() || (isCreating ? "/logo.png" : editingProduct.image);
    const safeImage = sanitizeImageUrl(rawImg);
    if (!safeImage) {
      setUploadError("URL de imagem inválida. Use https://..., um arquivo enviado ou caminho /products/...");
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
      setEditingProduct(null);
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
    setEditingProduct(null);
  };

  const handleResetOne = (productId: number) => {
    const original = PRODUCTS.find((p) => p.id === productId);
    resetProductOverride(productId);
    if (original && editingProduct?.id === productId) {
      populateFormFromProduct(original);
      notify("Produto restaurado para o padrão original.");
      return;
    }
    setEditingProduct(null);
    notify(original ? "Produto restaurado para o padrão original." : "Produto removido do catálogo.");
  };

  return (
    <div className="min-h-screen pb-16 text-foreground">
      {/* Input único oculto para upload de foto principal ou de qualquer card de sabor */}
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
                  ADMIN EDITÁVEL
                </span>
              </div>
              <p className="truncate text-[11px] text-muted-foreground sm:whitespace-normal">
                Toque em qualquer produto para editar foto, preços e todos os sabores dos combos
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:justify-end">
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

        {/* Busca e filtro por categoria */}
        <div className="mx-auto max-w-6xl space-y-2.5 px-4 pb-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              aria-label="Buscar produto para editar"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto para editar (nome, marca ou categoria)..."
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

          {/* Categorias iguais às da loja */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {CATEGORIES.map((c) => {
              const active = cat === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "adega-btn-primary border-transparent"
                      : "border-white/10 bg-white/[0.04] text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          {/* Mesmas sub-abas de Combos da vitrine (Todos / Whisky / Gin / Vodka) */}
          {cat === "Combos" && (
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pt-0.5 scrollbar-none">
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
          )}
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

      {/* Grid de produtos no mesmo estilo premium da loja */}
      <main className="mx-auto max-w-6xl px-4 pt-5">
        <div className="mb-3.5 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Exibindo <strong className="tabular-price text-foreground">{filteredProducts.length}</strong> de{" "}
            <span className="tabular-price">{products.length}</span> produtos
          </span>
          <span className="hidden sm:inline">Sincronização automática em tempo real na vitrine</span>
        </div>

        {filteredProducts.length === 0 ? (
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
                isBroken={Boolean(brokenImages[p.id])}
                onEdit={openEditor}
                onToggleAvailable={handleToggleAvailable}
                onImageError={handleBrokenImage}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modal de Edição de Produto — Mesma estrutura visual de cards da vitrine */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setEditingProduct(null)}
        >
          <div
            className="adega-card-premium max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl p-4 sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <h2 id="admin-edit-title" className="text-base font-extrabold">
                  {isCreating ? (
                    "Novo Produto"
                  ) : (
                    <>
                      Editar Produto <span className="font-mono text-primary">#{editingProduct.id}</span>
                    </>
                  )}
                </h2>
                <p className="text-[11px] font-semibold text-muted-foreground">{editCat}</p>
              </div>
              <button
                type="button"
                aria-label="Fechar editor"
                onClick={() => setEditingProduct(null)}
                className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-muted-foreground transition hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {/* Preview e troca de foto principal */}
              <div className="adega-inset flex items-center gap-3.5 rounded-2xl p-3">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-inner">
                  <img
                    src={sanitizeImageUrl(editImage) || editingProduct.image}
                    alt={editName || editingProduct.name}
                    onError={(e) => {
                      if (e.currentTarget.src !== editingProduct.image) {
                        e.currentTarget.src = editingProduct.image;
                      }
                    }}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => triggerUploadFor({ kind: "main" })}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-primary/40 bg-primary/15 px-3 py-2 text-xs font-extrabold text-primary transition hover:bg-primary/25 disabled:opacity-50"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Processando foto...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="h-4 w-4" />
                        <span>Trocar foto principal (JPG/PNG/WebP)</span>
                      </>
                    )}
                  </button>
                  <input
                    type="text"
                    aria-label="URL da foto do produto"
                    value={editImage}
                    onChange={(e) => setEditImage(e.target.value)}
                    placeholder="Ou cole URL HTTPS / caminho (/products/...)"
                    className="adega-input w-full rounded-xl px-2.5 py-1.5 text-base outline-none sm:text-[11px]"
                  />
                </div>
              </div>

              {/* Título & Categoria */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="admin-prod-name" className="text-xs font-bold text-muted-foreground">
                    Título do produto
                  </label>
                  <input
                    id="admin-prod-name"
                    type="text"
                    maxLength={140}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Ex: Gin Eternit 900ml"
                    className="adega-input w-full rounded-xl px-3.5 py-2.5 text-base font-semibold outline-none sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="admin-prod-cat" className="text-xs font-bold text-muted-foreground">
                    Categoria
                  </label>
                  <select
                    id="admin-prod-cat"
                    value={editCat}
                    onChange={(e) => setEditCat(e.target.value)}
                    className="adega-input w-full rounded-xl px-3 py-2.5 text-base font-semibold outline-none sm:text-sm"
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
                  </select>
                </div>
              </div>

              {/* Preço Garrafa + Ativar/Editar Preço do Combo */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="admin-prod-price" className="text-xs font-bold text-muted-foreground">
                    Só a Garrafa / Unidade (R$)
                  </label>
                  <input
                    id="admin-prod-price"
                    type="text"
                    inputMode="decimal"
                    maxLength={16}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    placeholder="Ex: 30,00"
                    className="adega-input tabular-price w-full rounded-xl px-3.5 py-2.5 text-base font-black text-primary outline-none sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="admin-prod-combo-price" className="text-xs font-bold text-muted-foreground">
                      Preço do Combo (R$)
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
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black transition ${
                        editHasCombo
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-white/10 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {editHasCombo ? "✓ Combo ativo" : "+ Ativar Combo"}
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
                    placeholder={editHasCombo ? "Ex: 50,00" : "Sem combo"}
                    className="adega-input tabular-price w-full rounded-xl px-3.5 py-2.5 text-base font-black text-amber-300 outline-none disabled:opacity-40 sm:text-sm"
                  />
                </div>
              </div>

              {/* Estrutura visual idêntica ao site para editar Sabores do Gin, Energético e Gelos */}
              {editHasCombo && (
                <div className="space-y-5 rounded-2xl border border-primary/25 bg-white/[0.02] p-3.5 sm:p-4">
                  {/* 1. SABORES DA GARRAFA / GIN */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-extrabold text-foreground">
                          1. Sabores da Garrafa / Gin ({editGinFlavors.length})
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Adicione 1, 3 ou quantos sabores quiser (edite o nome e a foto em cada card)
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
                        <span>Novo sabor</span>
                      </button>
                    </div>

                    {/* Atalhos rápidos para adicionar garrafas transparentes prontas */}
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

                    {editGinFlavors.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/15 p-3 text-center text-[11px] text-muted-foreground">
                        Sem escolha de sabor da garrafa (ex: Whisky único). Clique em{" "}
                        <strong className="text-primary">+ Novo sabor</strong> ou nos atalhos acima se esta bebida tiver sabores.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {editGinFlavors.map((gf, idx) => (
                          <div
                            key={`gin-edit-${idx}`}
                            className="relative flex h-full w-full flex-col items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/[0.03] p-2.5"
                          >
                            <button
                              type="button"
                              aria-label={`Remover sabor ${gf.name}`}
                              onClick={() =>
                                setEditGinFlavors((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute top-1.5 right-1.5 z-10 grid h-6 w-6 place-items-center rounded-full bg-destructive/20 text-destructive transition hover:bg-destructive hover:text-white"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => triggerUploadFor({ kind: "gin", index: idx })}
                              title="Toque para trocar a foto deste sabor"
                              className="group relative flex h-24 w-full items-center justify-center overflow-hidden p-1"
                            >
                              <img
                                src={gf.image}
                                alt={gf.name}
                                className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                              />
                              <span className="absolute bottom-1 rounded-full bg-black/75 px-2 py-0.5 text-[9px] font-extrabold text-amber-300 ring-1 ring-white/15">
                                Trocar foto
                              </span>
                            </button>

                            <input
                              type="text"
                              value={gf.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditGinFlavors((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                                );
                              }}
                              placeholder="Nome do sabor"
                              className="adega-input w-full rounded-lg px-2 py-1 text-center text-xs font-bold text-foreground outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 2. SABORES DO ENERGÉTICO / BALY */}
                  <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-extrabold text-foreground">
                          2. Sabores do Energético / Baly ({editBalyOptions.length})
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Edite os 3 sabores ou adicione quantos sabores de energético quiser
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditBalyOptions((prev) => [
                            ...prev,
                            {
                              name: `Sabor ${prev.length + 1}`,
                              image: "/products/baly-2l.png?v=3",
                            },
                          ])
                        }
                        className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Novo energético</span>
                      </button>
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

                    {editBalyOptions.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/15 p-3 text-center text-[11px] text-muted-foreground">
                        Sem escolha de sabor de energético (padrão: 4x Red Bull fixo). Toque nos sabores acima ou em{" "}
                        <strong className="text-primary">+ Novo energético</strong> para ativar a escolha!
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {editBalyOptions.map((opt, idx) => (
                          <div
                            key={`baly-edit-${idx}`}
                            className="relative flex h-full w-full flex-col items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/[0.03] p-2.5"
                          >
                            <button
                              type="button"
                              aria-label={`Remover energético ${opt.name}`}
                              onClick={() =>
                                setEditBalyOptions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute top-1.5 right-1.5 z-10 grid h-6 w-6 place-items-center rounded-full bg-destructive/20 text-destructive transition hover:bg-destructive hover:text-white"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => triggerUploadFor({ kind: "baly", index: idx })}
                              title="Toque para trocar a foto deste energético"
                              className="relative flex h-24 w-full items-center justify-center overflow-hidden p-1"
                            >
                              <img
                                src={opt.image}
                                alt={opt.name}
                                className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                              />
                              <span className="absolute bottom-1 rounded-full bg-black/75 px-2 py-0.5 text-[9px] font-extrabold text-amber-300 ring-1 ring-white/15">
                                Trocar foto
                              </span>
                            </button>

                            <input
                              type="text"
                              value={opt.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditBalyOptions((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                                );
                              }}
                              placeholder="Nome do sabor"
                              className="adega-input w-full rounded-lg px-2 py-1 text-center text-xs font-bold text-foreground outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 3. ESCOLHA DE GELOS (Qtd + Cards de sabores) */}
                  <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-extrabold text-foreground">
                          3. Escolha {editComboIceCount} gelos ({editIceOptions.length} sabores)
                        </h4>
                        <p className="text-[11px] text-muted-foreground">
                          Defina quantos gelos vêm no combo e quais sabores aparecem
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-2 py-0.5">
                          <button
                            type="button"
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
                            onClick={() => setEditComboIceCount((c) => Math.min(12, c + 1))}
                            className="adega-btn-primary grid h-5 w-5 place-items-center rounded-full text-xs font-black"
                          >
                            +
                          </button>
                        </div>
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
                          className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Novo gelo</span>
                        </button>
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
                          key={`ice-edit-${idx}`}
                          className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/12 bg-white/[0.03] p-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => triggerUploadFor({ kind: "ice", index: idx })}
                            title="Toque para trocar a foto deste gelo"
                            className="relative h-14 w-12 shrink-0"
                          >
                            <img
                              src={opt.image}
                              alt={opt.name}
                              className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]"
                            />
                          </button>
                          <input
                            type="text"
                            value={opt.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditIceOptions((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                              );
                            }}
                            placeholder="Nome do gelo"
                            className="adega-input min-w-0 flex-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-foreground outline-none"
                          />
                          <button
                            type="button"
                            aria-label={`Remover gelo ${opt.name}`}
                            onClick={() =>
                              setEditIceOptions((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-destructive/15 text-destructive transition hover:bg-destructive hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Disponibilidade na loja */}
              <div className="adega-inset flex items-center justify-between gap-3 rounded-2xl p-3">
                <div>
                  <p className="text-xs font-extrabold text-foreground">
                    {editAvailable ? "Produto ativo na loja" : "Produto indisponível"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {editAvailable
                      ? "Visível para os clientes comprarem."
                      : "Oculto na loja enquanto estiver sem estoque."}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={editAvailable}
                  aria-label={editAvailable ? "Desativar produto" : "Ativar produto"}
                  onClick={() => setEditAvailable((prev) => !prev)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition ${
                    editAvailable
                      ? "border-emerald-400/60 bg-emerald-500/80"
                      : "border-white/15 bg-white/10"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      editAvailable ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {uploadError && (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive"
                >
                  {uploadError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-2">
                {!isCreating && productOverrides[editingProduct.id] && (
                  <button
                    type="button"
                    onClick={() => handleResetOne(editingProduct.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-bold text-muted-foreground transition hover:text-foreground"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>
                      {PRODUCTS.some((p) => p.id === editingProduct.id) ? "Restaurar" : "Excluir"}
                    </span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isUploading}
                  className="adega-btn-primary flex-1 rounded-xl py-3 text-sm font-black disabled:opacity-50"
                >
                  {isCreating ? "Adicionar produto" : "Salvar alterações"}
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
