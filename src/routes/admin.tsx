import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  ImagePlus,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import StaffAuthGate from "@/components/StaffAuthGate";
import {
  CATEGORIES,
  PRODUCTS,
  brl,
  resetAllProductOverrides,
  resetProductOverride,
  sanitizeImageUrl,
  updateProductOverride,
  useStore,
  type Product,
} from "@/lib/store";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin • Adega da Vila" },
      {
        name: "description",
        content: "Painel administrativo para editar foto, título e preço dos produtos da loja.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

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
  if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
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
        // Fundo branco para evitar fundo preto em PNGs transparentes convertidos para JPEG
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

function AdminContent() {
  const { products, productOverrides } = useStore();
  const [cat, setCat] = useState("Todas");
  const [search, setSearch] = useState("");
  const [onlyEdited, setOnlyEdited] = useState(false);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editImage, setEditImage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  };

  const editedCount = Object.keys(productOverrides).length;

  const filteredProducts = useMemo(() => {
    const convenienciaCats = new Set(["Churrasco", "Chocolates", "Salgadinhos"]);
    return products.filter((p) => {
      if (onlyEdited && !productOverrides[p.id]) return false;
      const matchesCat =
        cat === "Todas" ||
        (cat === "Conveniência"
          ? convenienciaCats.has(p.cat) || p.id === 11
          : cat === "Combos"
            ? Boolean(p.comboPrice) || (p.sections?.includes("combos") ?? false)
            : p.cat === cat ||
              (cat === "Ofertas" && Boolean(p.discountPct || p.originalPrice)));
      const matchesSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.cat.toLowerCase().includes(search.toLowerCase()) ||
        (p.brand?.toLowerCase().includes(search.toLowerCase()) ?? false);
      return matchesCat && matchesSearch;
    });
  }, [products, productOverrides, onlyEdited, cat, search]);

  const openEditor = (p: Product) => {
    setEditingProduct(p);
    setEditName(p.name);
    setEditPrice(p.price.toFixed(2).replace(".", ","));
    setEditImage(p.image);
    setUploadError(null);
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsUploading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setEditImage(dataUrl);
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

    const rawImg = editImage.trim() || editingProduct.image;
    const safeImage = sanitizeImageUrl(rawImg);
    if (!safeImage) {
      setUploadError("URL de imagem inválida. Use https://..., um arquivo enviado ou caminho /products/...");
      return;
    }

    updateProductOverride(editingProduct.id, {
      name: trimmedName,
      price: Number(parsedPrice.toFixed(2)),
      image: safeImage,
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
      setEditName(original.name);
      setEditPrice(original.price.toFixed(2).replace(".", ","));
      setEditImage(original.image);
    }
    notify("Produto restaurado para o padrão original.");
  };

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      {/* Header idêntico ao da loja com barra Admin */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Logo Adega da Vila"
              className="h-10 w-10 rounded-full border border-primary/40 object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight">Adega da Vila</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-black text-primary">
                  <Sparkles className="h-3 w-3" />
                  ADMIN EDITÁVEL
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Clique em qualquer produto para editar foto, título e preço em tempo real
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {editedCount > 0 &&
              (confirmResetAll ? (
                <div className="flex items-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs">
                  <span className="font-bold text-destructive">Restaurar {editedCount}?</span>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="rounded-lg border bg-background px-2 py-0.5 text-[11px] font-bold text-foreground"
                  >
                    Não
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetAllProductOverrides();
                      setConfirmResetAll(false);
                      notify("Todos os produtos restaurados ao catálogo original.");
                    }}
                    className="rounded-lg bg-destructive px-2 py-0.5 text-[11px] font-extrabold text-destructive-foreground"
                  >
                    Sim
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs font-bold text-destructive transition hover:bg-destructive/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restaurar tudo ({editedCount})</span>
                </button>
              ))}
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold transition hover:border-primary"
            >
              <Store className="h-3.5 w-3.5 text-primary" />
              <span>Ver Loja</span>
            </Link>
            <Link
              to="/pedidos"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-300 transition hover:border-amber-400"
            >
              <span>Separar Pedidos</span>
            </Link>
            <Link
              to="/motoboy"
              className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold transition hover:border-primary"
            >
              <span>Motoboy</span>
            </Link>
          </div>
        </div>

        {/* Busca + filtro de editados */}
        <div className="mx-auto max-w-6xl space-y-2.5 px-4 pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                aria-label="Buscar produto para editar"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar produto para editar (nome, marca ou categoria)..."
                className="w-full rounded-2xl border bg-card py-2.5 pr-9 pl-10 text-base outline-none focus:border-primary sm:text-sm"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => setSearch("")}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOnlyEdited((v) => !v)}
              className={`shrink-0 rounded-2xl border px-3.5 py-2.5 text-xs font-bold transition ${
                onlyEdited
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              Somente editados ({editedCount})
            </button>
          </div>

          {/* Categorias iguais às da loja */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((c) => {
              const active = cat === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {toast && (
        <div role="status" className="mx-auto mt-3 max-w-6xl px-4">
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300">
            <Check className="h-4 w-4" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* Grid de produtos no mesmo estilo da loja, com botão Editar */}
      <main className="mx-auto max-w-6xl px-4 pt-5">
        <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Exibindo <strong className="text-foreground">{filteredProducts.length}</strong> de{" "}
            {products.length} produtos
          </span>
          <span>As alterações são salvas automaticamente na vitrine</span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-3xl border bg-card p-10 text-center text-sm text-muted-foreground">
            Nenhum produto encontrado para esse filtro.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredProducts.map((p) => {
              const isEdited = Boolean(productOverrides[p.id]);
              return (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditor(p)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openEditor(p);
                    }
                  }}
                  className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-card p-3 transition hover:border-primary/70 hover:shadow-lg ${
                    isEdited ? "border-primary/60 ring-1 ring-primary/30" : ""
                  }`}
                >
                  {isEdited && (
                    <span className="absolute top-2 left-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[10px] font-black text-primary-foreground">
                      Editado
                    </span>
                  )}

                  <div className="relative mb-2.5 flex h-32 items-center justify-center overflow-hidden rounded-xl bg-white p-2">
                    {!brokenImages[p.id] ? (
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [p.id]: true }))
                        }
                        className="max-h-full max-w-full object-contain transition duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <span className="text-4xl">{p.emoji}</span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {p.cat}
                    </p>
                    <h3 className="line-clamp-2 text-xs font-extrabold leading-snug text-foreground">
                      {p.name}
                    </h3>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                    <span className="text-sm font-black text-primary">{brl(p.price)}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditor(p);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-primary px-2.5 py-1.5 text-[11px] font-black text-primary-foreground transition hover:brightness-110"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal de Edição de Produto (Foto, Título, Preço) */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 backdrop-blur-sm sm:items-center"
          onClick={() => setEditingProduct(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border bg-card p-5 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 id="admin-edit-title" className="text-base font-extrabold">
                  Editar Produto #{editingProduct.id}
                </h2>
                <p className="text-[11px] text-muted-foreground">{editingProduct.cat}</p>
              </div>
              <button
                type="button"
                aria-label="Fechar editor"
                onClick={() => setEditingProduct(null)}
                className="rounded-full border p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              {/* Preview e troca de foto */}
              <div className="flex items-center gap-3 rounded-2xl border bg-background p-3">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                  <img
                    src={sanitizeImageUrl(editImage) || editingProduct.image}
                    alt={editName || editingProduct.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleImageFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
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
                        <span>Trocar foto (JPG/PNG/WebP)</span>
                      </>
                    )}
                  </button>
                  <input
                    type="text"
                    aria-label="URL da foto do produto"
                    value={editImage}
                    onChange={(e) => setEditImage(e.target.value)}
                    placeholder="Ou cole a URL HTTPS da foto (https://...)"
                    className="w-full rounded-xl border bg-card px-2.5 py-1.5 text-base outline-none focus:border-primary sm:text-[11px]"
                  />
                </div>
              </div>

              {/* Título */}
              <div className="space-y-1">
                <label htmlFor="admin-prod-name" className="text-xs font-bold text-muted-foreground">
                  Título do produto
                </label>
                <input
                  id="admin-prod-name"
                  type="text"
                  maxLength={140}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-base font-semibold outline-none focus:border-primary sm:text-sm"
                />
              </div>

              {/* Preço */}
              <div className="space-y-1">
                <label htmlFor="admin-prod-price" className="text-xs font-bold text-muted-foreground">
                  Preço (R$)
                </label>
                <input
                  id="admin-prod-price"
                  type="text"
                  inputMode="decimal"
                  maxLength={16}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  placeholder="Ex: 5,99"
                  className="w-full rounded-xl border bg-background px-3 py-2 text-base font-extrabold text-primary outline-none focus:border-primary sm:text-sm"
                />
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
                {productOverrides[editingProduct.id] && (
                  <button
                    type="button"
                    onClick={() => handleResetOne(editingProduct.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restaurar</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isUploading}
                  className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-black text-primary-foreground shadow transition hover:brightness-110 disabled:opacity-50"
                >
                  Salvar alterações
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
  return (
    <StaffAuthGate
      role="admin"
      title="Painel Admin • Adega da Vila"
      subtitle="Acesso restrito para edição de preços, fotos e catálogo."
    >
      <AdminContent />
    </StaffAuthGate>
  );
}
