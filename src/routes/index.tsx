import { createFileRoute } from "@tanstack/react-router";
import {
  MapPin,
  ShoppingBag,
  QrCode,
  Copy,
  Check,
  Sparkles,
  Search,
  ThermometerSnowflake,
  Lock,
  Home,
  ReceiptText,
  X,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Loader2,
  Crown,
  Wine,
  Bell,
  Bike,
  Navigation,
  ShieldCheck,
  Store,
  XCircle,
  Download,
  Smartphone,
  Flame,
  ShoppingCart,
  Snowflake,
  Star,
  Gem,
  Pencil,
} from "lucide-react";
import {
  Component,
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import AgeVerificationModal from "@/components/AgeVerificationModal";
import PixQrCode from "@/components/PixQrCode";
import type { MercadoPagoCardSuccess } from "@/components/MercadoPagoCardForm";

const LiveDeliveryMap = lazy(() => import("@/components/LiveDeliveryMap"));
const AddressPinMap = lazy(() => import("@/components/AddressPinMap"));

class MapErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("LiveDeliveryMap error:", error, info);
  }
  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#0b0f17] px-4 text-center text-xs text-muted-foreground">
          <MapPin className="h-6 w-6 text-emerald-400" />
          <p className="font-bold text-white/90">Mapa indisponível no momento</p>
          <p className="text-[11px] text-white/60">
            Seu pedido continua sendo atualizado normalmente abaixo.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
import {
  BRANDS,
  CATEGORIES,
  HOME_SECTIONS,
  DELIVERY_ZONES,
  DEFAULT_DELIVERY_ZONE,
  brl,
  calculateDeliveryFeeByKm,
  cancelOrderDelivery,
  createNewOrder,
  deleteOrder,
  fetchIsRainingHortolandia,
  getMyOrderIds,
  getOrCreateCustomerUid,
  getRelatedProductsForModal,
  isAfterMidnightNow,
  isOrderOwnedByCurrentCustomer,
  isReturnableProduct,
  isZeroFitProduct,
  rememberMyOrderId,
  removeMyOrderId,
  retryOrderRefund,
  updateOrderClienteCoords,
  updateOrderPaymentStatus,
  useStore,
  type FlavorOption,
  type PaymentMethod,
  type Pedido,
  type Product,
} from "@/lib/store";
import { geocodeAppAddress } from "@/lib/geocode";
import {
  buildAddressMemoryKey,
  buildAddressMemoryKeyFromFormatted,
  formatAddressDetailsParens,
  getVerifiedAddressPin,
  saveVerifiedAddressPin,
  shouldRequirePinCheckpoint,
  shouldSnapPinToCustomerGps,
  type VerifiedAddressPin,
} from "@/lib/addressPin";
import {
  ADEGA_ORIGIN,
  haversineMeters,
  isAdegaFallbackCoords,
} from "@/lib/routeOrder";
import {
  getRefundCustomerGuidance,
  isAwaitingOnlinePayment,
  isMercadoPagoConfigured,
  saveOrderRefundToken,
} from "@/lib/payments";

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined" || !text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback abaixo
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

import {
  playOrderAlertSound as playProximityAlertSound,
  sendBrowserNotification as sendCustomerNotification,
} from "@/lib/notifications";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Adega da Vila • Delivery de Bebidas Geladas (+18)" },
      {
        name: "description",
        content: "Cervejas, destilados, vinhos, refris e gelo trincando na sua porta em minutos.",
      },
      {
        property: "og:title",
        content: "Adega da Vila • Delivery de Bebidas Geladas (+18)",
      },
      {
        property: "og:description",
        content:
          "Cervejas, destilados, vinhos, refris e gelo entregues trincando na sua porta em minutos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const AGE_STORAGE_KEY = "adega_age_verified_18";
const CART_STORAGE_KEY = "adega_cart_v1";
const COMBO_CART_STORAGE_KEY = "adega_combo_cart_v1";
const ADDRESS_STORAGE_KEY = "adega_address_v2";
const LEGACY_ADDRESS_STORAGE_KEY = "adega_address_v1";
const PENDING_PIX_STORAGE_KEY = "adega_pending_pix_v1";
const PWA_INSTALL_DISMISSED_KEY = "adega_pwa_banner_dismissed_v1";
const PWA_INSTALLED_STORAGE_KEY = "adega_pwa_app_installed_v1";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}
const ICE_FLAVORS = ["Gelo de Coco", "Melancia", "Maracujá", "Morango"] as const;

const ICE_FLAVOR_VISUALS: Record<string, { image: string; emoji: string; accent: string }> = {
  "Gelo de Coco": { image: "/products/gelo-coco.png?v=2", emoji: "🥥", accent: "from-sky-400/20 to-white/5 border-sky-400/30" },
  Coco: { image: "/products/gelo-coco.png?v=2", emoji: "🥥", accent: "from-sky-400/20 to-white/5 border-sky-400/30" },
  Melancia: { image: "/products/gelo-melancia.png?v=2", emoji: "🍉", accent: "from-rose-500/20 to-white/5 border-rose-400/30" },
  Morango: { image: "/products/gelo-morango.png?v=2", emoji: "🍓", accent: "from-red-500/20 to-white/5 border-red-400/30" },
  Maracujá: { image: "/products/gelo-maracuja.png?v=2", emoji: "🟡", accent: "from-amber-400/20 to-white/5 border-amber-400/30" },
  Tropical: { image: "/products/gelo-maracuja.png?v=2", emoji: "🟡", accent: "from-amber-400/20 to-white/5 border-amber-400/30" },
};

const BALY_FLAVOR_VISUALS: Record<string, { image: string; emoji: string; accent: string }> = {
  "Morango & Pêssego": { image: "/products/baly/baly-morango-pessego.png?v=4", emoji: "🍑", accent: "from-pink-400/25 to-white/5 border-pink-400/40" },
  "Coco & Açaí": { image: "/products/baly/baly-coco-acai.png?v=6", emoji: "🥥", accent: "from-purple-400/25 to-white/5 border-purple-400/40" },
  Melancia: { image: "/products/baly/baly-melancia.png?v=4", emoji: "🍉", accent: "from-rose-500/25 to-white/5 border-rose-400/40" },
  "Maçã Verde": { image: "/products/baly/baly-maca-verde.png?v=4", emoji: "🍏", accent: "from-emerald-400/25 to-white/5 border-emerald-400/40" },
  Tropical: { image: "/products/baly/baly-tropical.png?v=4", emoji: "🍍", accent: "from-yellow-400/25 to-white/5 border-yellow-400/40" },
  Tradicional: { image: "/products/baly/baly-tradicional.png?v=4", emoji: "⚡", accent: "from-amber-400/25 to-white/5 border-amber-400/40" },
};

const CANONICAL_BALY_OPTIONS: FlavorOption[] = Object.entries(BALY_FLAVOR_VISUALS).map(
  ([name, visual]) => ({ name, image: visual.image }),
);

interface ComboCartItem {
  uid: string;
  productId: number;
  name: string;
  image: string;
  price: number;
  qty: number;
  details: string;
}
const ADEGA_ADDRESS_LABEL = "Rua Agnaldo Roberto Zanre, 550 — Parque São Miguel, Hortolândia";
const ADEGA_MAPS_URL = `https://www.google.com/maps/dir/?api=1&destination=${ADEGA_ORIGIN.lat.toFixed(
  6,
)},${ADEGA_ORIGIN.lng.toFixed(6)}`;

type NavState = {
  cat: string;
  brand: string | null;
  search: string;
  productId: number | null;
  cartOpen: boolean;
  ordersOpen: boolean;
  addressModalOpen: boolean;
};

function parseNavFromSearch(searchStr: string): NavState {
  const params = new URLSearchParams(searchStr);
  const rawProd = params.get("produto");
  const parsedProd = rawProd ? Number(rawProd) : null;
  return {
    cat: params.get("cat") || "Todas",
    brand: params.get("marca") || null,
    search: params.get("busca") || "",
    productId: parsedProd && !Number.isNaN(parsedProd) ? parsedProd : null,
    cartOpen: params.get("sacola") === "1",
    ordersOpen: params.get("pedidos") === "1",
    addressModalOpen: params.get("endereco") === "1",
  };
}

function buildSearchFromNav(nav: NavState): string {
  const params = new URLSearchParams();
  if (nav.cat && nav.cat !== "Todas") params.set("cat", nav.cat);
  if (nav.brand) params.set("marca", nav.brand);
  if (nav.search.trim()) params.set("busca", nav.search);
  if (nav.productId != null) params.set("produto", String(nav.productId));
  if (nav.cartOpen) params.set("sacola", "1");
  if (nav.ordersOpen) params.set("pedidos", "1");
  if (nav.addressModalOpen) params.set("endereco", "1");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

const CleanProductImage = memo(function CleanProductImage({
  src,
  alt,
  className,
  loading = "lazy",
  onError,
}: {
  src: string;
  alt: string;
  className?: string;
  maxDim?: number;
  loading?: "lazy" | "eager";
  onError?: () => void;
}) {
  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={onError}
      className={className}
    />
  );
});

const ProductCard = memo(function ProductCard({
  product: p,
  qty,
  onChange,
  onSelect,
  compact = false,
}: {
  product: Product;
  qty: number;
  onChange: (id: number, delta: number) => void;
  onSelect?: (p: Product) => void;
  compact?: boolean;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [p.image]);

  return (
    <div
      onClick={() => onSelect?.(p)}
      className={`adega-gold-glow-card-subtle adega-card-hover group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl ${compact ? "w-[144px] shrink-0 self-start sm:w-[160px]" : ""
        }`}
    >
      {/* Image Area (clickable to open quick view) */}
      <div
        className={`relative w-full overflow-hidden bg-gradient-to-b from-white to-[#f6f3ec] text-left ${compact ? "h-24 sm:h-28" : "aspect-square"
          }`}
      >
        {!imgError ? (
          <CleanProductImage
            src={p.image}
            alt={p.name}
            maxDim={900}
            onError={() => setImgError(true)}
            className="h-full w-full object-contain p-2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.14)] transition duration-300 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-5xl">{p.emoji}</div>
        )}

        {/* Top Badges */}
        <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-start justify-between gap-1">
          {p.discountPct ? (
            <span className="tabular-price rounded-full bg-[#E74C3C] px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
              -{p.discountPct}%
            </span>
          ) : p.badge ? (
            <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-extrabold text-primary-foreground shadow-sm">
              {p.badge}
            </span>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-0.5 rounded-full border border-sky-400/35 bg-[#071828]/90 px-1.5 py-0.5 text-[9px] font-bold text-sky-300 shadow-sm">
            <ThermometerSnowflake className="h-2.5 w-2.5" />
            {p.temp}
          </span>
        </div>

        {/* Returnable bottle badge ("Apenas o Líquido") */}
        {isReturnableProduct(p) && (
          <span
            title="Garrafa retornável (Apenas o líquido)"
            className="pointer-events-none absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-full bg-emerald-600/95 px-1.5 py-0.5 text-[8px] font-extrabold text-white shadow-sm ring-1 ring-white/15"
          >
            ♻️ Retornável
          </span>
        )}
      </div>

      {/* Content */}
      <div className={`flex flex-col ${compact ? "px-2.5 py-2" : "flex-1 p-2.5 sm:p-3"}`}>
        {!compact && (
          <span className="text-[10px] font-bold tracking-wider text-amber-300/75 uppercase">
            {p.cat}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.(p);
          }}
          className={`break-words text-left font-bold leading-tight tracking-tight text-white transition hover:text-amber-300 ${compact ? "min-h-[1.75rem] line-clamp-2 text-[11px]" : "mt-0.5 text-sm sm:text-[15px]"
            }`}
        >
          {p.name}
        </button>
        {!compact && (
          <p className="mt-0.5 break-words text-[11px] leading-snug text-amber-100/60">{p.desc}</p>
        )}

        <div className={compact ? "pt-1.5" : "pt-2"}>
          <div className={`${compact ? "mb-1.5" : "mb-2"} flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5`}>
            <span className={`tabular-price font-display font-black tracking-tight text-amber-300 ${compact ? "text-sm sm:text-[15px]" : "text-base sm:text-lg"}`}>
              {brl(p.price)}
            </span>
            {p.originalPrice && p.originalPrice > p.price && (
              <span className="tabular-price text-[10px] text-white/45 line-through">
                {brl(p.originalPrice)}
              </span>
            )}
          </div>
          {p.comboPrice != null && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(p);
              }}
              className="tabular-price mb-1.5 inline-flex w-full items-center justify-between rounded-lg border border-amber-400/45 bg-amber-500/12 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/20"
            >
              <span>{p.comboLabel ?? "Combo"}</span>
              <span>{brl(p.comboPrice)}</span>
            </button>
          )}

          {qty > 0 ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-between rounded-full border border-amber-400/50 bg-black/55 p-0.5 shadow-inner"
            >
              <button
                type="button"
                aria-label={`Remover uma unidade de ${p.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(p.id, -1);
                }}
                className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-xs font-bold text-white transition hover:bg-white/20 active:scale-95"
              >
                −
              </button>
              <span className="tabular-price text-xs font-black text-amber-300">{qty}</span>
              <button
                type="button"
                aria-label={`Adicionar uma unidade de ${p.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(p.id, 1);
                }}
                className="adega-btn-primary grid h-7 w-7 place-items-center rounded-full text-xs font-black"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (p.cat === "Copão de 10") {
                  onSelect(p);
                  return;
                }
                onChange(p.id, 1);
              }}
              className={`adega-btn-primary inline-flex w-full items-center justify-center gap-1 rounded-full font-black ${compact ? "py-1.5 text-[11px]" : "py-2.5 text-xs"
                }`}
            >
              <ShoppingCart className="h-3 w-3 shrink-0" />
              <span>Adicionar</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

const HorizontalShelf = memo(function HorizontalShelf({
  title,
  catId,
  products,
  cart,
  onChange,
  onSelect,
  onViewAll,
  onViewAllCat,
}: {
  title: string;
  catId?: string;
  products: Product[];
  cart: Record<number, number>;
  onChange: (id: number, delta: number) => void;
  onSelect: (p: Product) => void;
  onViewAll?: () => void;
  onViewAllCat?: (catId: string) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (products.length === 0) return null;

  const scrollBy = (dir: number) => {
    scrollerRef.current?.scrollBy({ left: dir * 420, behavior: "smooth" });
  };

  return (
    <section className="adega-shelf">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(245,185,45,0.6)]" />
          <h2 className="text-xs font-black tracking-wider text-white uppercase sm:text-sm">
            {title}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {(onViewAll || (catId && onViewAllCat)) && (
            <button
              type="button"
              onClick={() => {
                if (catId && onViewAllCat) onViewAllCat(catId);
                else onViewAll?.();
              }}
              className="adega-pill mr-1 rounded-full px-3 py-1 text-[11px] font-bold text-amber-200 transition hover:text-amber-300"
            >
              Ver todas →
            </button>
          )}
          <button
            type="button"
            aria-label="Rolar para esquerda"
            onClick={() => scrollBy(-1)}
            className="hidden h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-muted-foreground transition hover:border-primary/60 hover:bg-white/[0.08] hover:text-foreground sm:grid"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Rolar para direita"
            onClick={() => scrollBy(1)}
            className="hidden h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-muted-foreground transition hover:border-primary/60 hover:bg-white/[0.08] hover:text-foreground sm:grid"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div ref={scrollerRef} className="flex gap-2.5 overflow-x-auto pb-1.5 scrollbar-none">
        {products.map((p) => (
          <ProductCard
            key={`${title}-${p.id}`}
            product={p}
            qty={cart[p.id] ?? 0}
            onChange={onChange}
            onSelect={onSelect}
            compact
          />
        ))}
      </div>
    </section>
  );
});

function resolveProductBalyOptions(p: Product): FlavorOption[] {
  if (p.comboBalyOptions && p.comboBalyOptions.length > 0) {
    const hasMissingOrGenericName = p.comboBalyOptions.some(
      (o) => !o.name || !o.name.trim() || /^energ[eé]tico\s*\d*$/i.test(o.name.trim()),
    );
    if (hasMissingOrGenericName) {
      return CANONICAL_BALY_OPTIONS;
    }
    return p.comboBalyOptions.map((o) => ({
      ...o,
      image:
        o.image ||
        BALY_FLAVOR_VISUALS[o.name]?.image ||
        "/products/baly/baly-tradicional.png?v=4",
    }));
  }
  const names = p.comboBalyFlavors && p.comboBalyFlavors.length > 0 ? p.comboBalyFlavors : [];
  if (names.length === 0) return [];
  return names.map((name) => ({
    name,
    image: BALY_FLAVOR_VISUALS[name]?.image ?? "/products/baly/baly-tradicional.png?v=4",
  }));
}

function resolveProductIceOptions(p: Product): FlavorOption[] {
  if (p.comboIceOptions && p.comboIceOptions.length > 0) {
    return p.comboIceOptions;
  }
  const names = p.comboIceFlavors && p.comboIceFlavors.length > 0 ? p.comboIceFlavors : ICE_FLAVORS;
  return Array.from(names).map((name) => ({
    name,
    image: ICE_FLAVOR_VISUALS[name]?.image ?? "/products/gelo-coco.png?v=2",
  }));
}

function ComboCustomizerSection({
  product,
  iceFlavors,
  setIceFlavors,
  balyFlavor,
  setBalyFlavor,
  ginFlavor,
  setGinFlavor,
  onConfirmCombo,
}: {
  product: Product;
  iceFlavors: Record<string, number>;
  setIceFlavors: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  balyFlavor: string;
  setBalyFlavor: (v: string) => void;
  ginFlavor: string;
  setGinFlavor: (v: string) => void;
  onConfirmCombo: (details: string) => void;
}) {
  const iceOptionList = resolveProductIceOptions(product);
  const iceFlavorList = iceOptionList.map((o) => o.name);
  const targetIceCount = product.comboIceCount ?? 3;
  const balyOptionList = resolveProductBalyOptions(product);
  const hasBaly = balyOptionList.length > 0;
  const ginFlavorList = product.ginFlavors ?? [];
  const hasGinFlavors = ginFlavorList.length > 0;
  const totalIce = iceFlavorList.reduce((s, f) => s + (iceFlavors[f] ?? 0), 0);

  const updateIce = (flavor: string, delta: number) => {
    setIceFlavors((prev) => {
      const cur = prev[flavor] ?? 0;
      const prevTotal = iceFlavorList.reduce((s, f) => s + (prev[f] ?? 0), 0);
      const nextTotal = prevTotal + delta;
      if (cur + delta < 0 || nextTotal > targetIceCount) return prev;
      return { ...prev, [flavor]: cur + delta };
    });
  };

  const applySinglePreset = (chosen: string) => {
    const next: Record<string, number> = {};
    iceFlavorList.forEach((f) => {
      next[f] = f === chosen ? targetIceCount : 0;
    });
    setIceFlavors(next);
  };

  const buildMixPreset = () => {
    const next: Record<string, number> = {};
    iceFlavorList.forEach((f) => {
      next[f] = 0;
    });
    if (iceFlavorList.length > 0) {
      for (let i = 0; i < targetIceCount; i++) {
        const flavor = iceFlavorList[i % iceFlavorList.length]!;
        next[flavor] = (next[flavor] ?? 0) + 1;
      }
    }
    return next;
  };

  const applyMixPreset = () => {
    setIceFlavors(buildMixPreset());
  };

  const iceSummary = iceFlavorList
    .filter((f) => (iceFlavors[f] ?? 0) > 0)
    .map((f) => `${iceFlavors[f]}x ${f}`)
    .join(", ");

  const canAddCombo =
    totalIce === targetIceCount &&
    (!hasBaly || Boolean(balyFlavor)) &&
    (!hasGinFlavors || Boolean(ginFlavor));

  let step = 1;
  const ginStep = hasGinFlavors ? step++ : 0;
  const balyStep = hasBaly ? step++ : 0;
  const iceStep = step;

  return (
    <div className="mt-4 space-y-4 border-t border-white/[0.08] pt-4">
      {/* Gin flavor selector (before Baly and Ice) */}
      {hasGinFlavors && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm font-extrabold text-foreground">
                {ginStep}. Escolha o sabor do Gin
              </h4>
              <p className="text-[11px] text-muted-foreground">
                Selecione a garrafa desejada antes de escolher o gelo
              </p>
            </div>
            {ginFlavor && (
              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                ✓ {ginFlavor}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {ginFlavorList.map((gf) => {
              const selected = ginFlavor === gf.name;
              const ginImgSrc =
                gf.image.startsWith("/products/gins/") && !gf.image.includes("?")
                  ? `${gf.image}?v=3`
                  : gf.image;
              return (
                <button
                  key={gf.name}
                  type="button"
                  onClick={() => setGinFlavor(gf.name)}
                  className={`flex h-full w-full flex-col items-center justify-between gap-2 rounded-2xl p-2.5 text-center transition active:scale-[0.98] ${selected
                      ? "adega-gold-glow-card scale-[1.02]"
                      : "adega-gold-glow-card-subtle hover:border-amber-400/65"
                    }`}
                >
                  <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5 sm:h-28">
                    <img
                      src={ginImgSrc}
                      alt={`${product.name} ${gf.name}`}
                      className="h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)]"
                    />
                  </div>
                  <span className={`flex min-h-[1.75rem] items-center justify-center text-xs font-bold leading-tight ${selected ? "text-amber-300" : "text-white"}`}>
                    {gf.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Energético / Baly selector with images (layout matching /admin, keeping site textures) */}
      {hasBaly && (
        <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-300">
                <Wine className="h-4 w-4" />
              </span>
              <div>
                <h4 className="font-display text-sm font-extrabold text-white">
                  {balyStep}. Escolha o sabor do Energético
                </h4>
                <p className="text-[11px] text-amber-100/65">
                  Incluso no combo — escolha o sabor preferido
                </p>
              </div>
            </div>
            {balyFlavor && (
              <span className="shrink-0 rounded-full border border-emerald-500/45 bg-emerald-950/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                ✓ {balyFlavor}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {balyOptionList.map((opt) => {
              const selected = balyFlavor === opt.name;
              const imgSrc =
                opt.image === "/products/baly-2l.png"
                  ? "/products/baly-2l.png?v=3"
                  : opt.image || "/products/baly-2l.png?v=3";
              return (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => setBalyFlavor(opt.name)}
                  className={`flex h-full w-full flex-col items-center justify-between gap-2 rounded-2xl p-2.5 text-center transition active:scale-[0.98] ${selected
                      ? "adega-gold-glow-card scale-[1.02]"
                      : "adega-gold-glow-card-subtle hover:border-amber-400/65"
                    }`}
                >
                  <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5 sm:h-28">
                    <img
                      src={imgSrc}
                      alt={opt.name}
                      className="h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)]"
                    />
                  </div>
                  <span className={`flex min-h-[1.75rem] items-center justify-center text-xs font-bold leading-tight ${selected ? "text-amber-300" : "text-white"}`}>
                    {opt.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Gelos Saborizados selector (2-column layout matching /admin, keeping site textures) */}
      <div className="space-y-3 border-t border-white/[0.08] pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Snowflake className="h-4 w-4" />
            </span>
            <div>
              <h4 className="font-display text-sm font-extrabold text-white">
                {hasBaly || hasGinFlavors
                  ? `${iceStep}. Escolha ${targetIceCount} gelos`
                  : `Escolha ${targetIceCount} gelos`}
              </h4>
              <p className="text-[11px] text-amber-100/65">
                {hasBaly
                  ? `1x Energético + ${targetIceCount}x Gelos saborizados`
                  : `4x Red Bull + ${targetIceCount}x Gelos saborizados`}
              </p>
            </div>
          </div>
          <span
            className={`tabular-price shrink-0 rounded-full border px-3 py-1 text-xs font-extrabold ${totalIce === targetIceCount
                ? "border-emerald-400/50 bg-emerald-950/70 text-emerald-400"
                : "border-amber-400/55 bg-[#1b150b] text-amber-300"
              }`}
          >
            {totalIce}/{targetIceCount} gelos
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {iceFlavorList.slice(0, 2).map((flavor) => {
            const isPresetActive =
              (iceFlavors[flavor] ?? 0) === targetIceCount && totalIce === targetIceCount;
            const emoji = ICE_FLAVOR_VISUALS[flavor]?.emoji ?? "🧊";
            return (
              <button
                key={flavor}
                type="button"
                onClick={() => applySinglePreset(flavor)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-[11px] font-extrabold transition active:scale-95 ${
                  isPresetActive
                    ? "adega-gold-glow-card text-amber-300"
                    : "adega-pill text-white hover:border-amber-400/65"
                }`}
              >
                <span>{emoji}</span>
                <span className="truncate">
                  {targetIceCount}× {flavor.replace("Gelo de ", "")}
                </span>
              </button>
            );
          })}
          {(() => {
            const mixTarget = buildMixPreset();
            const isMixActive =
              totalIce === targetIceCount &&
              iceFlavorList.every((f) => (iceFlavors[f] ?? 0) === (mixTarget[f] ?? 0));
            return (
              <button
                type="button"
                onClick={applyMixPreset}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-[11px] font-extrabold transition active:scale-95 ${
                  isMixActive
                    ? "adega-gold-glow-card text-amber-300"
                    : "adega-pill text-white hover:border-amber-400/65"
                }`}
              >
                <span>🍓</span>
                <span className="truncate">1 de cada</span>
              </button>
            );
          })()}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {iceOptionList.map((opt) => {
            const q = iceFlavors[opt.name] ?? 0;
            const visual = ICE_FLAVOR_VISUALS[opt.name];
            return (
              <div
                key={opt.name}
                className={`flex items-center justify-between gap-2.5 rounded-2xl p-2.5 transition ${
                  q > 0
                    ? "adega-gold-glow-card"
                    : "adega-gold-glow-card-subtle hover:border-amber-400/60"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="relative flex h-16 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1">
                    <img
                      src={opt.image || visual?.image || "/products/gelo-coco.png?v=2"}
                      alt={opt.name}
                      className="h-full w-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.14)]"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-extrabold leading-snug text-white sm:text-sm">
                      {opt.name}
                    </span>
                    <span className="block text-[10px] text-amber-100/65">
                      Gelo sabor {opt.name.replace("Gelo de ", "")}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-400/40 bg-[#14120e] p-1 shadow-inner">
                  <button
                    type="button"
                    aria-label={`Diminuir ${opt.name}`}
                    onClick={() => updateIce(opt.name, -1)}
                    disabled={q === 0}
                    className="grid h-7 w-7 place-items-center rounded-full bg-white/[0.08] text-base font-bold text-white transition hover:bg-white/[0.16] active:scale-95 disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="tabular-price w-5 text-center text-sm font-extrabold text-white">
                    {q}
                  </span>
                  <button
                    type="button"
                    aria-label={`Aumentar ${opt.name}`}
                    onClick={() => updateIce(opt.name, 1)}
                    disabled={totalIce >= targetIceCount}
                    className="adega-btn-primary grid h-7 w-7 place-items-center rounded-full text-base font-black text-black disabled:opacity-35"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        disabled={!canAddCombo}
        onClick={() => {
          const ginPart = hasGinFlavors && ginFlavor ? `Gin: ${ginFlavor} + ` : "";
          const details = hasBaly
            ? `${ginPart}Energético: ${balyFlavor} + Gelos: ${iceSummary}`
            : `${ginPart}4x Red Bull + Gelos: ${iceSummary}`;
          onConfirmCombo(details);
        }}
        className="adega-btn-primary tabular-price inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-black shadow-[0_0_24px_-4px_rgba(247,182,24,0.65)] disabled:opacity-65"
      >
        {canAddCombo ? (
          <>
            <ShoppingCart className="h-4 w-4 shrink-0" />
            <span>Adicionar ao carrinho · {brl(product.comboPrice ?? product.price)}</span>
          </>
        ) : hasGinFlavors && !ginFlavor ? (
          <span>Escolha o sabor do Gin</span>
        ) : hasBaly && !balyFlavor ? (
          <span>Escolha o sabor do Energético</span>
        ) : (
          <>
            <Snowflake className="h-4 w-4 shrink-0" />
            <span>Escolha mais {targetIceCount - totalIce} gelo(s)</span>
          </>
        )}
      </button>
    </div>
  );
}

function startAdaptivePaymentPolling(options: {
  runCheck: (signal: AbortSignal) => Promise<void>;
  fastIntervalMs?: number;
  normalIntervalMs?: number;
  fastWindowMs?: number;
  staleInFlightMs?: number;
  onForegroundWake?: () => void;
}): () => void {
  const {
    runCheck,
    fastIntervalMs = 2000,
    normalIntervalMs = 3000,
    fastWindowMs = 120_000,
    staleInFlightMs = 4000,
    onForegroundWake,
  } = options;

  let cancelled = false;
  let inFlight = false;
  let inFlightStartedAt = 0;
  let seq = 0;
  let timerId: number | null = null;
  let attemptController: AbortController | null = null;
  const startedAt = Date.now();
  const outerController = new AbortController();

  const isHidden = () => typeof document !== "undefined" && document.hidden;

  const clearScheduled = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  };

  const scheduleNext = () => {
    clearScheduled();
    if (cancelled || outerController.signal.aborted || isHidden()) return;
    const elapsed = Date.now() - startedAt;
    const delay = elapsed < fastWindowMs ? fastIntervalMs : normalIntervalMs;
    timerId = window.setTimeout(() => {
      timerId = null;
      void executeCheck(false);
    }, delay);
  };

  const executeCheck = async (forceWake: boolean) => {
    if (cancelled || outerController.signal.aborted) return;
    if (!forceWake && isHidden()) return;

    if (inFlight) {
      if (forceWake && attemptController && Date.now() - inFlightStartedAt >= staleInFlightMs) {
        attemptController.abort();
      } else {
        return;
      }
    }

    clearScheduled();
    const token = ++seq;
    inFlight = true;
    inFlightStartedAt = Date.now();
    const localController = new AbortController();
    attemptController = localController;

    const onOuterAbort = () => localController.abort();
    outerController.signal.addEventListener("abort", onOuterAbort, { once: true });

    try {
      await runCheck(localController.signal);
    } finally {
      outerController.signal.removeEventListener("abort", onOuterAbort);
      if (token === seq) {
        inFlight = false;
        attemptController = null;
        if (!cancelled && !outerController.signal.aborted) {
          scheduleNext();
        }
      }
    }
  };

  const handleVisibilityChange = () => {
    if (cancelled || outerController.signal.aborted) return;
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      onForegroundWake?.();
      void executeCheck(true);
    } else {
      clearScheduled();
    }
  };

  const handleWakeEvent = () => {
    if (cancelled || outerController.signal.aborted || isHidden()) return;
    onForegroundWake?.();
    void executeCheck(true);
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
  window.addEventListener("focus", handleWakeEvent);
  window.addEventListener("pageshow", handleWakeEvent);
  window.addEventListener("online", handleWakeEvent);

  if (!isHidden()) {
    void executeCheck(false);
  }

  return () => {
    cancelled = true;
    clearScheduled();
    outerController.abort();
    attemptController?.abort();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    window.removeEventListener("focus", handleWakeEvent);
    window.removeEventListener("pageshow", handleWakeEvent);
    window.removeEventListener("online", handleWakeEvent);
  };
}

function Index() {
  const { orders, routeQueueStops, products: rawCatalogProducts } = useStore("customer");
  const catalogProducts = useMemo(
    () => rawCatalogProducts.filter((p) => p.available !== false),
    [rawCatalogProducts],
  );

  const scrollToCatalog = useCallback(() => {
    if (typeof window === "undefined") return;
    requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.getElementById("catalogo");
        if (!el) return;
        const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 168;
        const targetY = Math.max(0, window.scrollY + el.getBoundingClientRect().top - headerHeight - 12);
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }, 60);
    });
  }, []);
  const [customerUid, setCustomerUid] = useState<string>("");
  const [confirmTrackingCancel, setConfirmTrackingCancel] = useState(false);
  const [cancelledTrackingOrderId, setCancelledTrackingOrderId] = useState<string | null>(null);
  const [isAdultConfirmed, setIsAdultConfirmed] = useState<boolean>(true);
  const [ageLoaded, setAgeLoaded] = useState(false);

  const [cat, setCat] = useState("Todas");
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const activeSelectedProduct = useMemo(
    () =>
      selectedProduct
        ? (catalogProducts.find((p) => p.id === selectedProduct.id) ?? selectedProduct)
        : null,
    [selectedProduct, catalogProducts],
  );
  const activeSelectedProductRef = useRef(activeSelectedProduct);
  activeSelectedProductRef.current = activeSelectedProduct;
  const selectedProductId = selectedProduct?.id ?? null;
  const [modalDraftQty, setModalDraftQty] = useState<number>(1);
  const [homeRotation, setHomeRotation] = useState(0);
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const resetToHome = () => {
    setSearch("");
    setCat("Todas");
    setSelectedBrand(null);
    setHomeRotation((r) => r + 1);
  };

  const [customAddress, setCustomAddress] = useState("");
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  // CEP & structured address state (starts from CEP)
  const [cep, setCep] = useState("");
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [cepInfoNote, setCepInfoNote] = useState<string | null>(null);
  const [cepResolved, setCepResolved] = useState(false);
  const [cepLockedFields, setCepLockedFields] = useState<{
    street: boolean;
    neighborhood: boolean;
    cityUf: boolean;
  }>({ street: false, neighborhood: false, cityUf: false });
  const [cepLookupUnavailable, setCepLookupUnavailable] = useState(false);
  const [manualAddressFallback, setManualAddressFallback] = useState(false);
  const [addressModalError, setAddressModalError] = useState<string | null>(null);
  const [street, setStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [geocodedAddressCoords, setGeocodedAddressCoords] = useState<{
    address: string;
    lat: number;
    lng: number;
    exact: boolean;
    streetSpanMeters?: number;
  } | null>(null);
  const [verifiedPin, setVerifiedPin] = useState<(VerifiedAddressPin & { key: string }) | null>(
    null,
  );
  const [isAfterMidnight, setIsAfterMidnight] = useState(false);
  const [isRaining, setIsRaining] = useState(false);
  const cepAbortRef = useRef<AbortController | null>(null);
  const lastAutoCepFillRef = useRef<{ cep: string; street: string; neighborhood: string } | null>(
    null,
  );
  const toastTimerRef = useRef<number | null>(null);
  const pixCopyTimerRef = useRef<number | null>(null);
  const notifiedPaidIdsRef = useRef<Set<string>>(new Set());
  const submittingOrderRef = useRef(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [needsChange, setNeedsChange] = useState(false);
  const [changeForInput, setChangeForInput] = useState("");

  const showSuccessToast = useCallback((msg: string) => {
    setOrderSuccessToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setOrderSuccessToast(null), 6000);
  }, []);

  const notifyPaymentConfirmed = useCallback(
    (order: Pedido, customToast?: string) => {
      const toastMsg =
        customToast ??
        `Pagamento confirmado! Pedido ${order.codigo} enviado para separação na Adega.`;
      showSuccessToast(toastMsg);
      if (!notifiedPaidIdsRef.current.has(order.id)) {
        notifiedPaidIdsRef.current.add(order.id);
        playProximityAlertSound();
        sendCustomerNotification(
          `✅ Pagamento confirmado • ${order.codigo}`,
          "Seu pedido já caiu na Adega e entrou em separação!",
          `adega-paid-${order.id}`,
        );
      }
    },
    [showSuccessToast],
  );

  const handleCopyPixCode = async (code: string) => {
    const ok = await copyTextToClipboard(code);
    if (!ok) return;
    setPixCopied(true);
    if (pixCopyTimerRef.current !== null) window.clearTimeout(pixCopyTimerRef.current);
    pixCopyTimerRef.current = window.setTimeout(() => setPixCopied(false), 2500);
  };

  const [complement, setComplement] = useState("");
  const [referencePoint, setReferencePoint] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [cityUf, setCityUf] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const cepInputRef = useRef<HTMLInputElement>(null);
  const modalCepInputRef = useRef<HTMLInputElement>(null);
  const numberInputRef = useRef<HTMLInputElement>(null);
  const modalNumberInputRef = useRef<HTMLInputElement>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const addressFieldsUnlocked = cepResolved || manualAddressFallback;

  const [cart, setCart] = useState<Record<number, number>>({});
  const cartRef = useRef(cart);
  cartRef.current = cart;
  const [comboCart, setComboCart] = useState<ComboCartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<string | null>(null);
  const [comboTab, setComboTab] = useState<"all" | "whisky" | "gin" | "vodka">("all");
  const hasRestoredComboTabRef = useRef(false);

  useEffect(() => {
    const resyncMap = paidResyncControllersRef.current;
    return () => {
      cepAbortRef.current?.abort();
      pixManualAbortRef.current?.abort();
      for (const entry of resyncMap.values()) {
        if (entry.timer !== null) window.clearTimeout(entry.timer);
        entry.abort.abort();
      }
      resyncMap.clear();
      const toastTimer = toastTimerRef.current;
      const pixCopyTimer = pixCopyTimerRef.current;
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      if (pixCopyTimer !== null) window.clearTimeout(pixCopyTimer);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem("adega_combo_tab");
      if (saved === "all" || saved === "whisky" || saved === "gin" || saved === "vodka") {
        setComboTab(saved);
      }
    } catch {
      // ignore
    }
    hasRestoredComboTabRef.current = true;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !hasRestoredComboTabRef.current) return;
    try {
      window.sessionStorage.setItem("adega_combo_tab", comboTab);
    } catch {
      // ignore
    }
  }, [comboTab]);
  const [purchaseMode, setPurchaseMode] = useState<"bottle" | "combo">("bottle");
  const [iceFlavors, setIceFlavors] = useState<Record<string, number>>({
    "Gelo de Coco": 0,
    Melancia: 0,
    Maracujá: 0,
    Morango: 0,
  });
  const [balyFlavor, setBalyFlavor] = useState<string>("");
  const [ginFlavor, setGinFlavor] = useState<string>("");

  // Checkout state (inicia 100% zerado para o próprio cliente preencher)
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PIX");
  const paymentMethodRef = useRef(paymentMethod);
  paymentMethodRef.current = paymentMethod;
  const [pixCopied, setPixCopied] = useState(false);
  const [pixGenerating, setPixGenerating] = useState(false);
  const [pixManualChecking, setPixManualChecking] = useState(false);
  const [pixManualFeedback, setPixManualFeedback] = useState<string | null>(null);
  const pixManualAbortRef = useRef<AbortController | null>(null);
  const paidResyncControllersRef = useRef<
    Map<string, { abort: AbortController; timer: number | null }>
  >(new Map());
  const [pixError, setPixError] = useState<string | null>(null);
  const [pixImageErrorForId, setPixImageErrorForId] = useState<string | null>(null);
  const [pendingPixPayment, setPendingPixPayment] = useState<{
    orderId: string;
    orderCode: string;
    mpPaymentId: string;
    qrCode: string;
    qrCodeBase64: string;
    amount: number;
    expiresAt?: string;
  } | null>(null);
  const [pixNowMs, setPixNowMs] = useState(0);
  const [confirmedOrder, setConfirmedOrder] = useState<Pedido | null>(null);
  const confirmedOrderRef = useRef(confirmedOrder);
  confirmedOrderRef.current = confirmedOrder;
  const [orderSuccessToast, setOrderSuccessToast] = useState<string | null>(null);
  const [proximityAlertOrder, setProximityAlertOrder] = useState<Pedido | null>(null);
  const [notifSupported, setNotifSupported] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>("default");
  const [myOrderIds, setMyOrderIds] = useState<string[]>([]);
  const [pinnedOrderId, setPinnedOrderId] = useState<string | null>(null);
  const [trackingSheetOpen, setTrackingSheetOpen] = useState(false);
  const [nowTickMs, setNowTickMs] = useState(0);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(true);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);
  const [installPromptToastOpen, setInstallPromptToastOpen] = useState(false);
  const [isTopInstallBannerInView, setIsTopInstallBannerInView] = useState(true);
  const [installGuideModalOpen, setInstallGuideModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<"termos" | "privacidade" | "reembolso" | "pagamento" | null>(null);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const topInstallBannerRef = useRef<HTMLDivElement | null>(null);
  const notifiedProximityIdsRef = useRef<Set<string>>(new Set());
  const didInitProximityRef = useRef(false);
  const catalogProductsRef = useRef(catalogProducts);
  catalogProductsRef.current = catalogProducts;

  const requestBrowserNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setNotifPermission(perm);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    setNowTickMs(Date.now());
    setCustomerUid(getOrCreateCustomerUid());
    const supported = "Notification" in window;
    setNotifSupported(supported);
    if (supported) {
      setNotifPermission(window.Notification.permission);
    }
    setMyOrderIds(getMyOrderIds());

    // Registra Service Worker para habilitar instalação PWA com 1 toque + notificações de entrega
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    // Detecta se já está rodando como App instalado (minimal-ui / standalone / iOS standalone / Android TWA)
    // ou se o cliente já instalou o app neste aparelho (localStorage + getInstalledRelatedApps)
    const isRunningInAppWindow =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.matchMedia?.("(display-mode: minimal-ui)").matches ||
      window.matchMedia?.("(display-mode: fullscreen)").matches ||
      window.matchMedia?.("(display-mode: window-controls-overlay)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone) ||
      document.referrer.includes("android-app://");

    let persistedInstalled = false;
    try {
      persistedInstalled = window.localStorage.getItem(PWA_INSTALLED_STORAGE_KEY) === "1";
      if (isRunningInAppWindow && !persistedInstalled) {
        window.localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, "1");
        persistedInstalled = true;
      }
    } catch {
      // ignore
    }

    const isInstalledNow = Boolean(isRunningInAppWindow || persistedInstalled);
    setIsAppInstalled(isInstalledNow);

    // Verifica também via API nativa do Chrome Android se o PWA já está instalado no celular
    const navWithRelated = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform?: string; url?: string }>>;
    };
    if (!isInstalledNow && typeof navWithRelated.getInstalledRelatedApps === "function") {
      void navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setIsAppInstalled(true);
            setInstallPromptToastOpen(false);
            try {
              window.localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, "1");
            } catch {
              // ignore
            }
          }
        })
        .catch(() => undefined);
    }

    const ua = window.navigator.userAgent || "";
    setIsIosDevice(/iPad|iPhone|iPod/i.test(ua));

    let dismissedInSession = false;
    try {
      if (window.sessionStorage.getItem(PWA_INSTALL_DISMISSED_KEY) === "1") {
        dismissedInSession = true;
        setInstallBannerDismissed(true);
      }
    } catch {
      // ignore
    }

    if (!isInstalledNow && !dismissedInSession) {
      setInstallPromptToastOpen(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      // Se o navegador disparou beforeinstallprompt, confirma que o app ainda NÃO está instalado
      try {
        window.localStorage.removeItem(PWA_INSTALLED_STORAGE_KEY);
      } catch {
        // ignore
      }
      setIsAppInstalled(false);
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
      if (!dismissedInSession) {
        setInstallBannerDismissed(false);
        setInstallPromptToastOpen(true);
      }
    };
    const handleAppInstalled = () => {
      try {
        window.localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, "1");
      } catch {
        // ignore
      }
      setIsAppInstalled(true);
      setDeferredInstallPrompt(null);
      setInstallPromptToastOpen(false);
      setInstallGuideModalOpen(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Monitora se o card fixo do topo está visível na tela: a mensagem flutuante só aparece
  // quando o cliente rola mais para baixo (longe do card fixo) ou quando está em outras telas (Sacola, Meus Pedidos, Produto),
  // nunca ficando uma mensagem em cima da outra!
  useEffect(() => {
    if (typeof window === "undefined" || isAppInstalled) return;

    const updateTopBannerVisibility = () => {
      const el = topInstallBannerRef.current;
      if (!el) {
        setIsTopInstallBannerInView(window.scrollY < 220);
        return;
      }
      const rect = el.getBoundingClientRect();
      // Considera visível/perto enquanto o card fixo do topo ainda estiver na metade superior da tela
      const inOrNearTopArea = rect.bottom > 56 && window.scrollY < 260;
      setIsTopInstallBannerInView(inOrNearTopArea);
    };

    updateTopBannerVisibility();
    window.addEventListener("scroll", updateTopBannerVisibility, { passive: true });
    window.addEventListener("resize", updateTopBannerVisibility, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateTopBannerVisibility);
      window.removeEventListener("resize", updateTopBannerVisibility);
    };
  }, [isAppInstalled, installBannerDismissed]);

  const handleInstallAppClick = async () => {
    setInstallPromptToastOpen(false);
    if (deferredInstallPrompt) {
      try {
        await deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === "accepted") {
          try {
            window.localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, "1");
          } catch {
            // ignore
          }
          setIsAppInstalled(true);
          setDeferredInstallPrompt(null);
        }
      } catch {
        setInstallGuideModalOpen(true);
      }
      return;
    }
    setInstallGuideModalOpen(true);
  };

  const handleDismissInstallBanner = () => {
    setInstallBannerDismissed(true);
    setInstallPromptToastOpen(false);
    try {
      window.sessionStorage.setItem(PWA_INSTALL_DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!didInitProximityRef.current) {
      didInitProximityRef.current = true;
      for (const o of orders) {
        if (o.status === "PROXIMO_500M") {
          notifiedProximityIdsRef.current.add(o.id);
        }
      }
      return;
    }

    // Privacidade LGPD: notifica APENAS pedidos pertencentes a este cliente
    const arrivingOrder = orders.find(
      (o) =>
        o.status === "PROXIMO_500M" &&
        !notifiedProximityIdsRef.current.has(o.id) &&
        (myOrderIds.includes(o.id) || o.id === pinnedOrderId),
    );
    if (!arrivingOrder) return;

    notifiedProximityIdsRef.current.add(arrivingOrder.id);
    setProximityAlertOrder(arrivingOrder);
    playProximityAlertSound();

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([250, 120, 250, 120, 400]);
      } catch {
        // ignore
      }
    }

    sendCustomerNotification(
      `🍺 Pedido ${arrivingOrder.codigo} chegando!`,
      `Seu entregador está a menos de 500m de ${arrivingOrder.cliente.endereco}. Prepare-se para receber!`,
      `adega-500m-${arrivingOrder.id}`,
    );
  }, [orders, myOrderIds, pinnedOrderId]);

  const isPoppingRef = useRef(false);
  const didHydrateNavRef = useRef(false);
  const prevSearchRef = useRef("");
  const lastNavUrlRef = useRef("");
  const navDepthRef = useRef(0);

  const applyNavState = (nav: NavState) => {
    setCat(nav.cat);
    setSelectedBrand(nav.brand);
    setSearch(nav.search);
    prevSearchRef.current = nav.search;
    setSelectedProduct(
      nav.productId != null
        ? (catalogProductsRef.current.find((p) => p.id === nav.productId) ?? null)
        : null,
    );
    setCartOpen(nav.cartOpen);
    setOrdersOpen(nav.ordersOpen);
    setAddressModalOpen(nav.addressModalOpen);
  };

  const closeOverlay = (fallback: () => void) => {
    if (typeof window !== "undefined" && (window.history.state?.adegaDepth ?? 0) > 0) {
      window.history.back();
    } else {
      fallback();
    }
  };

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AGE_STORAGE_KEY);
      setIsAdultConfirmed(saved === "true");
    } catch {
      setIsAdultConfirmed(false);
    }
    setAgeLoaded(true);

    try {
      const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const sanitizedCart: Record<number, number> = {};
          for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
            const id = Number(k);
            const qty = Number(v);
            if (Number.isInteger(id) && id > 0 && Number.isInteger(qty) && qty > 0) {
              sanitizedCart[id] = Math.min(100, qty);
            }
          }
          setCart(sanitizedCart);
        }
      }
      const savedComboCart = window.localStorage.getItem(COMBO_CART_STORAGE_KEY);
      if (savedComboCart) {
        const parsedCombo = JSON.parse(savedComboCart);
        if (Array.isArray(parsedCombo)) {
          const sanitizedCombos: ComboCartItem[] = [];
          for (const raw of parsedCombo) {
            if (!raw || typeof raw !== "object") continue;
            const item = raw as Partial<ComboCartItem>;
            if (
              typeof item.uid === "string" &&
              item.uid.trim() &&
              typeof item.productId === "number" &&
              Number.isInteger(item.productId) &&
              item.productId > 0 &&
              typeof item.name === "string" &&
              item.name.trim() &&
              typeof item.image === "string" &&
              typeof item.details === "string" &&
              typeof item.price === "number" &&
              Number.isFinite(item.price) &&
              item.price > 0 &&
              typeof item.qty === "number" &&
              Number.isInteger(item.qty) &&
              item.qty > 0
            ) {
              sanitizedCombos.push({
                uid: item.uid,
                productId: item.productId,
                name: item.name,
                image: item.image,
                price: Number(item.price.toFixed(2)),
                qty: Math.min(100, item.qty),
                details: item.details,
              });
            }
          }
          setComboCart(sanitizedCombos);
        }
      }
    } catch {
      // ignore
    }

    try {
      window.localStorage.removeItem(LEGACY_ADDRESS_STORAGE_KEY);
      const savedAddr = window.localStorage.getItem(ADDRESS_STORAGE_KEY);
      if (savedAddr) {
        const parsed = JSON.parse(savedAddr);
        if (parsed && typeof parsed === "object") {
          if (typeof parsed.customerName === "string") setCustomerName(parsed.customerName);
          if (typeof parsed.customerPhone === "string") setCustomerPhone(parsed.customerPhone);
          if (typeof parsed.cep === "string") setCep(parsed.cep);
          if (typeof parsed.street === "string") setStreet(parsed.street);
          if (typeof parsed.addressNumber === "string") setAddressNumber(parsed.addressNumber);
          if (typeof parsed.complement === "string") setComplement(parsed.complement);
          if (typeof parsed.referencePoint === "string") setReferencePoint(parsed.referencePoint);
          if (typeof parsed.neighborhood === "string") setNeighborhood(parsed.neighborhood);
          if (typeof parsed.cityUf === "string") setCityUf(parsed.cityUf);
          if (typeof parsed.customAddress === "string" && parsed.customAddress.trim()) {
            setCustomAddress(parsed.customAddress);
          }
          const savedCepDigits =
            typeof parsed.cep === "string" ? parsed.cep.replace(/\D/g, "") : "";
          if (
            savedCepDigits.length === 8 &&
            typeof parsed.street === "string" &&
            parsed.street.trim() &&
            typeof parsed.cityUf === "string" &&
            parsed.cityUf.trim()
          ) {
            setCepResolved(true);
            setCepLockedFields({
              street: true,
              neighborhood: Boolean(typeof parsed.neighborhood === "string" && parsed.neighborhood.trim()),
              cityUf: true,
            });
            lastAutoCepFillRef.current = {
              cep: savedCepDigits,
              street: parsed.street.trim(),
              neighborhood: typeof parsed.neighborhood === "string" ? parsed.neighborhood.trim() : "",
            };
          }
        }
      }
      const savedPendingPix = window.localStorage.getItem(PENDING_PIX_STORAGE_KEY);
      if (savedPendingPix) {
        const parsedPix = JSON.parse(savedPendingPix);
        if (
          parsedPix &&
          typeof parsedPix.orderId === "string" &&
          typeof parsedPix.mpPaymentId === "string" &&
          typeof parsedPix.qrCode === "string"
        ) {
          const hydratedExpiresAt =
            typeof parsedPix.expiresAt === "string" && parsedPix.expiresAt.trim()
              ? parsedPix.expiresAt.trim()
              : undefined;
          setPixNowMs(Date.now());
          setPendingPixPayment({
            orderId: parsedPix.orderId,
            orderCode: typeof parsedPix.orderCode === "string" ? parsedPix.orderCode : "",
            mpPaymentId: parsedPix.mpPaymentId,
            qrCode: parsedPix.qrCode,
            qrCodeBase64:
              typeof parsedPix.qrCodeBase64 === "string" ? parsedPix.qrCodeBase64 : "",
            amount:
              typeof parsedPix.amount === "number" && Number.isFinite(parsedPix.amount)
                ? parsedPix.amount
                : 0,
            ...(hydratedExpiresAt ? { expiresAt: hydratedExpiresAt } : {}),
          });
        }
      }
    } catch {
      // ignore
    }

    // Hydrate exact screen/modal from URL on reload/refresh
    const initialNav = parseNavFromSearch(window.location.search);
    isPoppingRef.current = true;
    applyNavState(initialNav);

    const existingDepth =
      typeof window.history.state?.adegaDepth === "number" ? window.history.state.adegaDepth : 0;
    navDepthRef.current = existingDepth;
    lastNavUrlRef.current = window.location.href;
    window.history.replaceState(
      { ...(window.history.state ?? {}), adegaNav: true, adegaDepth: existingDepth },
      "",
      window.location.href,
    );

    queueMicrotask(() => {
      isPoppingRef.current = false;
      didHydrateNavRef.current = true;
    });

    // Restore scroll position for this screen on refresh
    try {
      const scrollKey = `adega_scroll_${window.location.search || "home"}`;
      const savedY = Number(window.sessionStorage.getItem(scrollKey) ?? "0");
      if (savedY > 0) {
        requestAnimationFrame(() => {
          window.scrollTo(0, savedY);
        });
      }
    } catch {
      // ignore
    }

    let scrollTimer: number | null = null;
    const handleScroll = () => {
      if (scrollTimer !== null) return;
      scrollTimer = window.setTimeout(() => {
        scrollTimer = null;
        try {
          const scrollKey = `adega_scroll_${window.location.search || "home"}`;
          window.sessionStorage.setItem(scrollKey, String(window.scrollY));
        } catch {
          // ignore
        }
      }, 150);
    };

    const handlePopState = (e: PopStateEvent) => {
      if (
        searchInputRef.current &&
        document.activeElement === searchInputRef.current &&
        prevSearchRef.current.trim().length > 0
      ) {
        searchInputRef.current.blur();
        if (lastNavUrlRef.current) {
          window.history.pushState(
            { adegaNav: true, adegaDepth: navDepthRef.current },
            "",
            lastNavUrlRef.current,
          );
        }
        return;
      }

      isPoppingRef.current = true;
      const nextNav = parseNavFromSearch(window.location.search);
      applyNavState(nextNav);
      lastNavUrlRef.current = window.location.href;
      navDepthRef.current =
        typeof e.state?.adegaDepth === "number" ? e.state.adegaDepth : 0;
      if (
        nextNav.cat === "Todas" &&
        !nextNav.brand &&
        !nextNav.search &&
        nextNav.productId == null &&
        !nextNav.cartOpen &&
        !nextNav.ordersOpen &&
        !nextNav.addressModalOpen
      ) {
        setHomeRotation((r) => r + 1);
      }
      queueMicrotask(() => {
        isPoppingRef.current = false;
      });
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("scroll", handleScroll);
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
    };
  }, []);

  useEffect(() => {
    if (!didHydrateNavRef.current) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      window.localStorage.setItem(COMBO_CART_STORAGE_KEY, JSON.stringify(comboCart));
    } catch {
      // ignore
    }
  }, [cart, comboCart]);

  useEffect(() => {
    const prod = activeSelectedProductRef.current;
    if (selectedProductId === null || !prod) return;
    const defaultMode = prod.comboPrice != null ? "combo" : "bottle";
    setPurchaseMode(defaultMode);
    setModalDraftQty(Math.max(1, cartRef.current[prod.id] ?? 1));
    const iceOpts = resolveProductIceOptions(prod);
    const initialIce: Record<string, number> = {};
    iceOpts.forEach((opt) => {
      initialIce[opt.name] = 0;
    });
    setIceFlavors(initialIce);
    const balyOpts = resolveProductBalyOptions(prod);
    setBalyFlavor(balyOpts[0]?.name ?? "");
    setGinFlavor(prod.ginFlavors?.[0]?.name ?? "");
  }, [selectedProductId]);

  useEffect(() => {
    if (!didHydrateNavRef.current) return;
    const timer = window.setTimeout(() => {
      try {
        const hasAnyData = Boolean(
          customerName.trim() ||
          customerPhone.trim() ||
          cep.trim() ||
          street.trim() ||
          addressNumber.trim() ||
          complement.trim() ||
          referencePoint.trim() ||
          neighborhood.trim() ||
          cityUf.trim() ||
          customAddress.trim(),
        );
        if (hasAnyData) {
          window.localStorage.setItem(
            ADDRESS_STORAGE_KEY,
            JSON.stringify({
              customerName,
              customerPhone,
              cep,
              street,
              addressNumber,
              complement,
              referencePoint,
              neighborhood,
              cityUf,
              customAddress,
            }),
          );
        } else {
          window.localStorage.removeItem(ADDRESS_STORAGE_KEY);
        }
      } catch {
        // ignore
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    customerName,
    customerPhone,
    cep,
    street,
    addressNumber,
    complement,
    referencePoint,
    neighborhood,
    cityUf,
    customAddress,
  ]);

  useEffect(() => {
    if (!didHydrateNavRef.current) return;
    try {
      if (pendingPixPayment) {
        const { qrCodeBase64: _omitHeavyBase64, ...lightPix } = pendingPixPayment;
        window.localStorage.setItem(
          PENDING_PIX_STORAGE_KEY,
          JSON.stringify({ ...lightPix, qrCodeBase64: "" }),
        );
      } else {
        window.localStorage.removeItem(PENDING_PIX_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [pendingPixPayment]);

  useEffect(() => {
    if (!didHydrateNavRef.current || isPoppingRef.current) return;
    const nextSearch = buildSearchFromNav({
      cat,
      brand: selectedBrand,
      search,
      productId: selectedProduct?.id ?? null,
      cartOpen,
      ordersOpen,
      addressModalOpen,
    });

    if (nextSearch === window.location.search) {
      prevSearchRef.current = search;
      return;
    }

    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    const isLiveSearchTyping =
      prevSearchRef.current.trim().length > 0 && search.trim().length > 0 && search !== prevSearchRef.current;
    prevSearchRef.current = search;

    if (isLiveSearchTyping) {
      lastNavUrlRef.current = `${window.location.origin}${nextUrl}`;
      window.history.replaceState(
        { adegaNav: true, adegaDepth: navDepthRef.current },
        "",
        nextUrl,
      );
    } else {
      navDepthRef.current += 1;
      lastNavUrlRef.current = `${window.location.origin}${nextUrl}`;
      window.history.pushState(
        { adegaNav: true, adegaDepth: navDepthRef.current },
        "",
        nextUrl,
      );
    }
  }, [cat, selectedBrand, search, selectedProduct, cartOpen, ordersOpen, addressModalOpen]);

  const handleConfirmAge = () => {
    setIsAdultConfirmed(true);
    try {
      window.localStorage.setItem(AGE_STORAGE_KEY, "true");
    } catch {
      // ignore
    }
  };

  const handleReopenAgeModal = () => {
    setIsAdultConfirmed(false);
    try {
      window.localStorage.removeItem(AGE_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const selectedZone = DELIVERY_ZONES[0] ?? DEFAULT_DELIVERY_ZONE;

  // Isolamento LGPD e unicidade por cliente: o cliente só visualiza e gerencia os próprios pedidos deste aparelho
  const myOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          isOrderOwnedByCurrentCustomer(o, myOrderIds) ||
          (customerUid && (o.clienteId === customerUid || o.cliente?.id === customerUid)) ||
          o.id === pinnedOrderId,
      ),
    [orders, myOrderIds, customerUid, pinnedOrderId],
  );

  const sectionMap = useMemo(() => {
    const map: Record<string, Product[]> = {};
    const usedIds = new Set<number>();
    const ofertaPriorityIds = new Set([37, 39, 41, 51, 69, 65, 73]);

    // Reserve dedicated discounted items for Ofertas & Black Friday first so nothing repeats
    map["ofertas"] = catalogProducts.filter((p) => ofertaPriorityIds.has(p.id));
    for (const p of map["ofertas"]) usedIds.add(p.id);

    // Reserve all returnable items for Retornáveis no Precinho so Recomendados never steals them
    map["retornaveis"] = catalogProducts.filter(
      (p) => !usedIds.has(p.id) && isReturnableProduct(p),
    );
    for (const p of map["retornaveis"]) usedIds.add(p.id);

    // Reserve all Zero & Fit items so Cervejas/Refris/Energéticos never steal them from Zero e Fit para Você
    map["zero"] = catalogProducts.filter(
      (p) => !usedIds.has(p.id) && isZeroFitProduct(p),
    );
    for (const p of map["zero"]) usedIds.add(p.id);

    for (const s of HOME_SECTIONS) {
      if (s.id === "ofertas" || s.id === "retornaveis" || s.id === "zero") continue;
      const itemsForSec: Product[] = [];
      for (const p of catalogProducts) {
        if (usedIds.has(p.id)) continue;
        const matches = p.section === s.id || (p.sections?.includes(s.id) ?? false);
        if (matches) {
          itemsForSec.push(p);
          usedIds.add(p.id);
        }
      }
      map[s.id] = itemsForSec;
    }
    return map;
  }, [catalogProducts]);

  const orderedSections = useMemo(() => {
    const valid = HOME_SECTIONS.filter((s) => (sectionMap[s.id]?.length ?? 0) > 0);
    if (homeRotation === 0 || valid.length <= 1) return valid;
    const shift = homeRotation % valid.length;
    return [...valid.slice(shift), ...valid.slice(0, shift)];
  }, [sectionMap, homeRotation]);

  const hasActiveFilter = cat !== "Todas" || Boolean(selectedBrand) || Boolean(search.trim());

  const list = useMemo(() => {
    const convenienciaCats = new Set([
      "Churrasco",
      "Chocolates",
      "Salgadinhos",
    ]);
    const normalizeText = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const query = normalizeText(search.trim());
    const terms = query ? query.split(/\s+/).filter(Boolean) : [];

    const filtered = catalogProducts.filter((p) => {
      const matchesCat =
        cat === "Todas" ||
        (cat === "Retornáveis"
          ? isReturnableProduct(p)
          : cat === "Zero e Fit"
            ? isZeroFitProduct(p)
            : cat === "Conveniência"
          ? convenienciaCats.has(p.cat) || p.id === 11
          : cat === "Combos"
            ? Boolean(p.comboPrice) || (p.sections?.includes("combos") ?? false)
            : cat === "Energéticos"
              ? (p.sections?.includes("energeticos") ?? false) ||
                /energ[eé]tico|\bbaly\b|red\s*bull/i.test(p.name)
              : cat === "Ice"
                ? /\bice\b/i.test(p.name) && !/ice\s*edition/i.test(p.desc)
                : cat === "Destilados"
                ? p.cat === "Destilados" || Boolean(p.comboPrice) || (p.sections?.includes("combos") ?? false)
                : p.cat === cat ||
                  (cat === "Ofertas" && Boolean(p.discountPct || p.originalPrice)));
      const matchesBrand = !selectedBrand || p.brand === selectedBrand;
      if (terms.length > 0) {
        const haystack = normalizeText(
          `${p.name} ${p.desc} ${p.cat} ${p.brand ?? ""}`,
        );
        return terms.every((term) => haystack.includes(term));
      }
      return matchesCat && matchesBrand;
    });

    if (terms.length > 0) {
      const scoreProduct = (p: Product) => {
        const name = normalizeText(p.name);
        const brand = normalizeText(p.brand ?? "");
        const words = name.split(/[\s\-()|,/]+/).filter(Boolean);
        let score = 0;
        if (name.startsWith(query)) score += 120;
        if (brand.startsWith(query)) score += 90;
        if (words.some((w) => w.startsWith(query))) score += 70;
        for (const term of terms) {
          if (words.some((w) => w.startsWith(term))) score += 45;
          if (name.includes(term)) score += 25;
          if (brand.includes(term)) score += 20;
        }
        return score;
      };
      return [...filtered].sort((a, b) => scoreProduct(b) - scoreProduct(a));
    }

    if (cat === "Conveniência") {
      const priority = (id: number) => (id === 11 ? 0 : id === 12 ? 1 : 2);
      return [...filtered].sort((a, b) => priority(a.id) - priority(b.id));
    }
    return filtered;
  }, [cat, selectedBrand, search, catalogProducts]);

  const { indicationProducts, dedupedSectionProducts } = useMemo(() => {
    const shownIds = new Set<number>();
    if (hasActiveFilter) {
      for (const p of list) shownIds.add(p.id);
    }

    const firstSectionIds = new Set(
      (orderedSections[0] ? sectionMap[orderedSections[0].id] ?? [] : []).map((p) => p.id),
    );

    const indications: Product[] = [];
    if (hasActiveFilter && list.length > 0) {
      // Pick products not in current results AND not in the very next shelf (Recomendados)
      for (const p of catalogProducts) {
        if (shownIds.has(p.id) || firstSectionIds.has(p.id)) continue;
        indications.push(p);
        shownIds.add(p.id);
        if (indications.length >= 12) break;
      }
      if (indications.length < 12) {
        for (const p of catalogProducts) {
          if (shownIds.has(p.id)) continue;
          indications.push(p);
          shownIds.add(p.id);
          if (indications.length >= 12) break;
        }
      }
    }

    const secProducts: Record<string, Product[]> = {};
    for (const sec of orderedSections) {
      const uniqueForSec: Product[] = [];
      for (const p of sectionMap[sec.id] ?? []) {
        if (shownIds.has(p.id)) continue;
        uniqueForSec.push(p);
        shownIds.add(p.id);
      }
      secProducts[sec.id] = uniqueForSec;
    }

    return { indicationProducts: indications, dedupedSectionProducts: secProducts };
  }, [hasActiveFilter, list, orderedSections, sectionMap, catalogProducts]);

  const items = useMemo(
    () =>
      catalogProducts.filter((p) => cart[p.id]).map((p) => ({
        ...p,
        qty: cart[p.id] ?? 0,
      })),
    [cart, catalogProducts],
  );

  const count =
    items.reduce((s, i) => s + i.qty, 0) + comboCart.reduce((s, c) => s + c.qty, 0);
  const subtotalCents =
    items.reduce((s, i) => s + i.qty * Math.round(i.price * 100), 0) +
    comboCart.reduce((s, c) => s + c.qty * Math.round(c.price * 100), 0);
  const subtotal = subtotalCents / 100;
  useEffect(() => {
    setIsAfterMidnight(isAfterMidnightNow());
    const timeTimer = window.setInterval(() => {
      setIsAfterMidnight(isAfterMidnightNow());
    }, 30000);

    let cancelled = false;
    const checkRain = () => {
      void fetchIsRainingHortolandia()
        .then((raining) => {
          if (!cancelled) setIsRaining(raining);
        })
        .catch(() => undefined);
    };
    checkRain();
    const rainTimer = window.setInterval(checkRain, 5 * 60 * 1000);

    return () => {
      cancelled = true;
      window.clearInterval(timeTimer);
      window.clearInterval(rainTimer);
    };
  }, []);

  const [addressGeoFailed, setAddressGeoFailed] = useState<string | null>(null);
  const pixStartingRef = useRef(false);

  const addressMemoryKey = useMemo(
    () =>
      buildAddressMemoryKey({
        street,
        number: addressNumber,
        cep,
        neighborhood,
      }),
    [street, addressNumber, cep, neighborhood],
  );

  // Carrega da memória o pino já validado para este endereço (manual ou entrega anterior)
  useEffect(() => {
    if (!addressMemoryKey) {
      setVerifiedPin(null);
      return;
    }
    const stored = getVerifiedAddressPin(addressMemoryKey);
    if (stored) {
      setVerifiedPin({ ...stored, key: addressMemoryKey });
    } else {
      setVerifiedPin((prev) => (prev && prev.key === addressMemoryKey ? prev : null));
    }
  }, [addressMemoryKey]);

  // Memória de endereço: depois que o cliente recebe bem em um endereço, nunca mais pede checkpoint
  useEffect(() => {
    for (const order of myOrders) {
      if (order.status !== "ENTREGUE") continue;
      if (isAdegaFallbackCoords(order.cliente.lat, order.cliente.lng, order.cliente.endereco)) {
        continue;
      }
      const key = buildAddressMemoryKeyFromFormatted(order.cliente.endereco);
      if (!key) continue;
      const saved = saveVerifiedAddressPin(
        key,
        order.cliente.lat,
        order.cliente.lng,
        "delivered",
        order.cliente.endereco,
      );
      if (saved && key === addressMemoryKey) {
        setVerifiedPin({ ...saved, key });
      }
    }
  }, [myOrders, addressMemoryKey]);

  useEffect(() => {
    if (!cartOpen && !addressModalOpen) return;
    if (!street.trim() || !addressNumber.trim()) {
      setGeocodedAddressCoords(null);
      setAddressGeoFailed(null);
      return;
    }
    const targetAddress = customAddress.trim();
    if (!targetAddress) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void geocodeAppAddress(targetAddress)
        .then((geo) => {
          if (cancelled) return;
          if (geo) {
            setGeocodedAddressCoords({
              address: targetAddress,
              lat: geo.lat,
              lng: geo.lng,
              exact: geo.exact,
              ...(geo.streetSpanMeters !== undefined
                ? { streetSpanMeters: geo.streetSpanMeters }
                : {}),
            });
            setAddressGeoFailed(null);
          } else {
            setGeocodedAddressCoords(null);
            setAddressGeoFailed(targetAddress);
          }
        })
        .catch(() => {
          if (cancelled) return;
          setGeocodedAddressCoords(null);
          setAddressGeoFailed(targetAddress);
        });
    }, 600);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cartOpen, addressModalOpen, street, addressNumber, customAddress]);

  const activeVerifiedPin =
    verifiedPin && verifiedPin.key === addressMemoryKey ? verifiedPin : null;

  const matchingGeoCoords =
    geocodedAddressCoords && geocodedAddressCoords.address === customAddress.trim()
      ? geocodedAddressCoords
      : null;

  const pinCheckpoint = useMemo(
    () =>
      shouldRequirePinCheckpoint({
        street,
        number: addressNumber,
        complement,
        neighborhood,
        referencePoint,
        geocode: matchingGeoCoords,
        alreadyVerified: Boolean(activeVerifiedPin),
      }),
    [
      street,
      addressNumber,
      complement,
      neighborhood,
      referencePoint,
      matchingGeoCoords,
      activeVerifiedPin,
    ],
  );

  const effectiveAddressCoords = useMemo(
    () =>
      activeVerifiedPin
        ? { lat: activeVerifiedPin.lat, lng: activeVerifiedPin.lng }
        : matchingGeoCoords
          ? { lat: matchingGeoCoords.lat, lng: matchingGeoCoords.lng }
          : null,
    [activeVerifiedPin, matchingGeoCoords],
  );

  const handleConfirmAddressPin = useCallback(
    (coords: { lat: number; lng: number }) => {
      if (!addressMemoryKey) return;
      const saved = saveVerifiedAddressPin(
        addressMemoryKey,
        coords.lat,
        coords.lng,
        "manual",
        customAddress,
      );
      if (saved) {
        setVerifiedPin({ ...saved, key: addressMemoryKey });
      }
      setCheckoutError(null);
      setAddressModalError(null);
      setAddressGeoFailed(null);
    },
    [addressMemoryKey, customAddress],
  );

  const deliveryDistanceInfo = useMemo(() => {
    if (effectiveAddressCoords) {
      const km = Math.max(
        0.2,
        Number(
          (
            (haversineMeters(
              ADEGA_ORIGIN.lat,
              ADEGA_ORIGIN.lng,
              effectiveAddressCoords.lat,
              effectiveAddressCoords.lng,
            ) *
              1.25) /
            1000
          ).toFixed(1),
        ),
      );
      return { km, lat: effectiveAddressCoords.lat, lng: effectiveAddressCoords.lng };
    }

    return {
      km: selectedZone.distanciaKm,
      lat: selectedZone.lat,
      lng: selectedZone.lng,
    };
  }, [effectiveAddressCoords, selectedZone]);

  const fee = calculateDeliveryFeeByKm(deliveryDistanceInfo.km, {
    isAfterMidnight,
    isRaining,
    neighborhood: `${cepLookup?.bairro ?? ""} ${deliveryAddress ?? ""}`.trim() || selectedZone.bairro,
  });
  const total = count > 0 ? (subtotalCents + Math.round(fee * 100)) / 100 : 0;

  const checkoutRecommendations = useMemo(() => {
    const cartIds = new Set(items.map((i) => i.id));
    const preferredCats = new Set(items.map((i) => i.cat));
    const preferredBrands = new Set(items.map((i) => i.brand).filter(Boolean));
    const pastOrderedIds = new Set(myOrders.flatMap((o) => o.itens.map((it) => it.productId)));

    const scored = catalogProducts.filter((p) => !cartIds.has(p.id)).map((p) => {
      let score = 0;
      if (p.id === 12) score += 102; // Carvão Vegetal sempre entre os 2 primeiros
      if (p.id === 11) score += 101; // Saco de Gelo sempre entre os 2 primeiros
      if (pastOrderedIds.has(p.id)) score += 4;
      if (preferredBrands.has(p.brand)) score += 3;
      if (preferredCats.has(p.cat)) score += 2;
      if (p.featured || p.discountPct) score += 1;
      return { p, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 10).map((s) => s.p);
  }, [items, myOrders, catalogProducts]);

  const pendingPixPaymentRef = useRef(pendingPixPayment);
  pendingPixPaymentRef.current = pendingPixPayment;

  const cancelPendingPixOnExplicitEdit = useCallback(() => {
    const current = pendingPixPaymentRef.current;
    if (!current) return;
    pendingPixPaymentRef.current = null;
    setPendingPixPayment(null);
    // Remove o pedido PIX rascunho não pago da lista para nunca deixar pedido fantasma em Meus Pedidos
    deleteOrder(current.orderId);
    setMyOrderIds(removeMyOrderId(current.orderId));
  }, []);

  const handleViewAllSection = useCallback(
    (targetCatId: string) => {
      setSearch("");
      setSelectedBrand(null);
      setCat(targetCatId);
      scrollToCatalog();
    },
    [scrollToCatalog],
  );

  const change = useCallback(
    (id: number, d: number) => {
      cancelPendingPixOnExplicitEdit();
      setCart((c) => {
        const q = Math.min(100, Math.max(0, (c[id] ?? 0) + d));
        const n = { ...c, [id]: q };
        if (!q) delete n[id];
        return n;
      });
    },
    [cancelPendingPixOnExplicitEdit],
  );

  const setQty = useCallback(
    (id: number, qty: number) => {
      cancelPendingPixOnExplicitEdit();
      setCart((c) => {
        const q = Math.min(100, Math.max(0, qty));
        const n = { ...c, [id]: q };
        if (!q) delete n[id];
        return n;
      });
    },
    [cancelPendingPixOnExplicitEdit],
  );

  const removeFromCart = (id: number) => {
    cancelPendingPixOnExplicitEdit();
    setCart((c) => {
      const n = { ...c };
      delete n[id];
      return n;
    });
  };

  const clearCart = () => {
    cancelPendingPixOnExplicitEdit();
    setCart({});
    setComboCart([]);
  };

  const addComboToCart = (product: Product, details: string) => {
    if (product.comboPrice == null) return;
    cancelPendingPixOnExplicitEdit();
    const price = Number(product.comboPrice.toFixed(2));
    const label = `${product.comboLabel ?? "Combo"} ${product.name}`;
    setComboCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === product.id && c.details === details);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: Math.min(100, c.qty + 1) } : c));
      }
      return [
        ...prev,
        {
          uid: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          name: label,
          image: product.image,
          price,
          qty: 1,
          details,
        },
      ];
    });
  };

  const changeComboQty = (uid: string, delta: number) => {
    cancelPendingPixOnExplicitEdit();
    setComboCart((prev) =>
      prev
        .map((c) => (c.uid === uid ? { ...c, qty: Math.min(100, c.qty + delta) } : c))
        .filter((c) => c.qty > 0),
    );
  };

  const removeComboFromCart = (uid: string) => {
    cancelPendingPixOnExplicitEdit();
    setComboCart((prev) => prev.filter((c) => c.uid !== uid));
  };

  const formatCep = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 8);
    if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    return digits;
  };

  const syncCustomAddress = (
    nextStreet: string,
    nextNumber: string,
    nextComplement: string,
    nextNeighborhood: string,
    nextCityUf: string,
    nextCep: string,
    nextReference: string = referencePoint,
  ) => {
    const main = [nextStreet.trim(), nextNumber.trim()].filter(Boolean).join(", ");
    const comp = formatAddressDetailsParens(nextComplement, nextReference);
    const area = [nextNeighborhood.trim(), nextCityUf.trim()].filter(Boolean).join(" - ");
    const cepPart = nextCep.replace(/\D/g, "").length === 8 ? `CEP ${nextCep}` : "";
    const full = [main ? `${main}${comp}` : "", area, cepPart].filter(Boolean).join(" • ");
    setCustomAddress(full);
  };

  const lookupCep = async (rawCep: string) => {
    const digits = rawCep.replace(/\D/g, "");
    if (digits.length !== 8) {
      setCepError("Digite os 8 dígitos do CEP da sua rua.");
      return;
    }
    cepAbortRef.current?.abort();
    const controller = new AbortController();
    cepAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 8_000);

    setCepLoading(true);
    setCepError(null);
    setCepInfoNote(null);
    setCepLookupUnavailable(false);
    setAddressModalError(null);
    try {
      let nextStreet = "";
      let nextNeighborhood = "";
      let nextCityUf = "";
      let found = false;
      let explicitNotFound = false;

      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data: {
            erro?: boolean;
            logradouro?: string;
            bairro?: string;
            localidade?: string;
            uf?: string;
          } = await res.json();
          if (data.erro) {
            explicitNotFound = true;
          } else {
            nextStreet = (data.logradouro ?? "").trim();
            nextNeighborhood = (data.bairro ?? "").trim();
            nextCityUf = data.localidade && data.uf ? `${data.localidade}/${data.uf}` : "";
            found = Boolean(nextCityUf || nextStreet);
          }
        }
      } catch {
        // segue para BrasilAPI v2 e AwesomeAPI
      }

      // Fallback automático para BrasilAPI v2 caso ViaCEP falhe, dê erro ou não tenha o logradouro
      if ((!found || !nextStreet) && !controller.signal.aborted) {
        try {
          const fallbackRes = await fetch(`https://brasilapi.com.br/api/cep/v2/${digits}`, {
            signal: controller.signal,
          });
          if (fallbackRes.ok) {
            const fb = (await fallbackRes.json()) as {
              street?: string;
              neighborhood?: string;
              city?: string;
              state?: string;
            };
            const fbStreet = (fb.street ?? "").trim();
            const fbNeighborhood = (fb.neighborhood ?? "").trim();
            const fbCityUf = fb.city && fb.state ? `${fb.city}/${fb.state}` : "";
            if (fbStreet || fbCityUf) {
              nextStreet = nextStreet || fbStreet;
              nextNeighborhood = nextNeighborhood || fbNeighborhood;
              nextCityUf = nextCityUf || fbCityUf;
              found = true;
              explicitNotFound = false;
            }
          }
        } catch {
          // segue para AwesomeAPI
        }
      }

      // 3ª fonte: AwesomeAPI CEP (cobre CEPs recentes, travessas e vielas)
      if ((!found || !nextStreet) && !controller.signal.aborted) {
        try {
          const awesomeRes = await fetch(`https://cep.awesomeapi.com.br/json/${digits}`, {
            signal: controller.signal,
          });
          if (awesomeRes.ok) {
            const aw = (await awesomeRes.json()) as {
              address?: string;
              district?: string;
              city?: string;
              state?: string;
            };
            const awStreet = (aw.address ?? "").trim();
            const awNeighborhood = (aw.district ?? "").trim();
            const awCityUf = aw.city && aw.state ? `${aw.city}/${aw.state}` : "";
            if (awStreet || awCityUf) {
              nextStreet = nextStreet || awStreet;
              nextNeighborhood = nextNeighborhood || awNeighborhood;
              nextCityUf = nextCityUf || awCityUf;
              found = true;
              explicitNotFound = false;
            }
          }
        } catch {
          // segue para tratamento abaixo
        }
      }

      if (controller.signal.aborted) return;
      if (!found) {
        setCepResolved(false);
        setCepLookupUnavailable(!explicitNotFound);
        setCepError(
          explicitNotFound
            ? "CEP não encontrado. Confira os 8 dígitos do CEP da sua rua e tente novamente."
            : "Não foi possível consultar o CEP agora. Tente novamente ou preencha manualmente.",
        );
        return;
      }

      const formatted = formatCep(digits);
      const prevAuto = lastAutoCepFillRef.current;
      // Só mantém rua/bairro digitados manualmente se for o MESMO CEP reconsultado,
      // evitando misturar bairro/rua de outro CEP anterior (ex.: Vila Real vs Sumaré).
      const isSameCep = Boolean(prevAuto && prevAuto.cep === digits);
      const resolvedStreet = nextStreet || (isSameCep ? street : "");
      const resolvedNeighborhood = nextNeighborhood || (isSameCep ? neighborhood : "");
      const resolvedCityUf = nextCityUf || (isSameCep ? cityUf : "");
      const resolvedNumber = isSameCep ? addressNumber : "";
      const resolvedComplement = isSameCep ? complement : "";
      const resolvedReference = isSameCep ? referencePoint : "";

      lastAutoCepFillRef.current = {
        cep: digits,
        street: nextStreet,
        neighborhood: nextNeighborhood,
      };
      setCep(formatted);
      setCepResolved(true);
      setCepLockedFields({
        street: Boolean(nextStreet),
        neighborhood: Boolean(nextNeighborhood),
        cityUf: Boolean(nextCityUf),
      });
      setCepLookupUnavailable(false);
      setManualAddressFallback(false);
      setStreet(resolvedStreet);
      setNeighborhood(resolvedNeighborhood);
      setCityUf(resolvedCityUf);
      if (!isSameCep) {
        setAddressNumber("");
        setComplement("");
        setReferencePoint("");
        setVerifiedPin(null);
      }
      setGeocodedAddressCoords(null);
      setAddressGeoFailed(null);
      setCheckoutError(null);
      setAddressModalError(null);
      if (!nextStreet && resolvedCityUf) {
        setCepInfoNote(
          `CEP geral de ${resolvedCityUf} encontrado. Preencha o nome da rua, número e bairro abaixo.`,
        );
      } else {
        setCepInfoNote(null);
      }
      syncCustomAddress(
        resolvedStreet,
        resolvedNumber,
        resolvedComplement,
        resolvedNeighborhood,
        resolvedCityUf,
        formatted,
        resolvedReference,
      );
      if (resolvedStreet) {
        window.setTimeout(() => {
          if (addressModalOpen) {
            modalNumberInputRef.current?.focus();
          } else {
            numberInputRef.current?.focus();
          }
        }, 60);
      }
    } catch {
      if (!controller.signal.aborted) {
        setCepResolved(false);
        setCepLookupUnavailable(true);
        setCepError("Não foi possível consultar o CEP agora. Tente novamente ou preencha manualmente.");
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (cepAbortRef.current === controller) {
        setCepLoading(false);
      }
    }
  };

  const resetCepAndAddress = (focusTarget: "cart" | "modal") => {
    cepAbortRef.current?.abort();
    setCep("");
    setCepResolved(false);
    setCepLockedFields({ street: false, neighborhood: false, cityUf: false });
    setCepError(null);
    setCepInfoNote(null);
    setCepLookupUnavailable(false);
    setManualAddressFallback(false);
    setStreet("");
    setAddressNumber("");
    setComplement("");
    setReferencePoint("");
    setNeighborhood("");
    setCityUf("");
    setCustomAddress("");
    setGeocodedAddressCoords(null);
    setVerifiedPin(null);
    setAddressGeoFailed(null);
    setCheckoutError(null);
    setAddressModalError(null);
    lastAutoCepFillRef.current = null;
    window.setTimeout(() => {
      if (focusTarget === "modal") {
        modalCepInputRef.current?.focus();
      } else {
        cepInputRef.current?.focus();
      }
    }, 30);
  };

  const handleCepChange = (value: string) => {
    const formatted = formatCep(value);
    const digits = formatted.replace(/\D/g, "");
    setCep(formatted);
    setCepError(null);
    setCepInfoNote(null);
    setCepLookupUnavailable(false);
    setAddressGeoFailed(null);
    setCheckoutError(null);
    setAddressModalError(null);
    if (digits.length < 8 && cepResolved) {
      setCepResolved(false);
      setCepLockedFields({ street: false, neighborhood: false, cityUf: false });
      setStreet("");
      setAddressNumber("");
      setComplement("");
      setReferencePoint("");
      setNeighborhood("");
      setCityUf("");
      setCustomAddress("");
      setGeocodedAddressCoords(null);
      setVerifiedPin(null);
      lastAutoCepFillRef.current = null;
    }
    if (digits.length === 8) {
      void lookupCep(formatted);
    }
  };

  const validateCheckoutAddress = (options?: {
    silentFocus?: boolean;
    allowGeoRetry?: boolean;
  }) => {
    const silentFocus = Boolean(options?.silentFocus);
    const allowGeoRetry = Boolean(options?.allowGeoRetry);
    if (items.length === 0 && comboCart.length === 0) return false;

    if (customerName.trim().length < 2) {
      if (!silentFocus) {
        setCheckoutError("Informe seu nome para o motoboy identificar sua entrega.");
        setTimeout(() => nameInputRef.current?.focus(), 50);
      }
      return false;
    }

    if (customerPhone.replace(/\D/g, "").length < 10) {
      if (!silentFocus) {
        setCheckoutError("Informe seu WhatsApp com DDD (ex: 19 99999-9999).");
        setTimeout(() => phoneInputRef.current?.focus(), 50);
      }
      return false;
    }

    const cepDigits = cep.replace(/\D/g, "");
    if (!manualAddressFallback && (cepDigits.length !== 8 || !cepResolved)) {
      if (!silentFocus) {
        setCheckoutError("Busque primeiro o CEP da sua rua para preencher o endereço certinho.");
        setTimeout(() => cepInputRef.current?.focus(), 50);
      }
      return false;
    }

    if (!street.trim() || !addressNumber.trim()) {
      if (!silentFocus) {
        setCheckoutError(
          "Informe a rua e o número da casa para o motoboy encontrar o endereço certinho.",
        );
        if (street.trim() && !addressNumber.trim()) {
          setTimeout(() => numberInputRef.current?.focus(), 50);
        }
      }
      return false;
    }

    if (!neighborhood.trim() || !cityUf.trim()) {
      if (!silentFocus) {
        setCheckoutError(
          "Confira o bairro e a cidade/UF do seu endereço para evitar erros na entrega.",
        );
      }
      return false;
    }

    if ((street.match(/\p{L}/gu) ?? []).length < 3) {
      if (!silentFocus) {
        setCheckoutError("Confira o nome da rua: ele parece incompleto.");
      }
      return false;
    }
    if (!/\d/.test(addressNumber) && !/^s\s*\/?\s*n$/i.test(addressNumber.trim())) {
      if (!silentFocus) {
        setCheckoutError('Informe o número da casa (ou "S/N" se não houver).');
        setTimeout(() => numberInputRef.current?.focus(), 50);
      }
      return false;
    }
    if (!allowGeoRetry && addressGeoFailed && addressGeoFailed === customAddress.trim() && !activeVerifiedPin) {
      if (!silentFocus) {
        setCheckoutError(
          "Endereço não encontrado no mapa. Confira o nome da rua, número e CEP para garantirmos a entrega no local correto.",
        );
      }
      return false;
    }

    if (pinCheckpoint.required && !activeVerifiedPin && matchingGeoCoords) {
      if (!silentFocus) {
        setCheckoutError(
          "Confirme o pino no mapa na entrada correta para o motoboy chegar direto.",
        );
      }
      return false;
    }

    setCheckoutError(null);
    return true;
  };

  const verifyCheckoutAddressAsync = async (options?: {
    silentFocus?: boolean;
  }): Promise<{ lat: number; lng: number; address: string; exact?: boolean } | null> => {
    if (!validateCheckoutAddress({ ...options, allowGeoRetry: !options?.silentFocus })) return null;
    const targetAddress = customAddress.trim();
    if (activeVerifiedPin) {
      return {
        address: targetAddress,
        lat: activeVerifiedPin.lat,
        lng: activeVerifiedPin.lng,
        exact: true,
      };
    }
    if (geocodedAddressCoords && geocodedAddressCoords.address === targetAddress) {
      return geocodedAddressCoords;
    }
    if (!targetAddress) {
      return null;
    }
    const geo = await geocodeAppAddress(targetAddress);
    if (geo) {
      const resolved = {
        address: targetAddress,
        lat: geo.lat,
        lng: geo.lng,
        exact: geo.exact,
        ...(geo.streetSpanMeters !== undefined ? { streetSpanMeters: geo.streetSpanMeters } : {}),
      };
      setGeocodedAddressCoords(resolved);
      setAddressGeoFailed(null);
      const needsPinAfterGeocode = shouldRequirePinCheckpoint({
        street,
        number: addressNumber,
        complement,
        neighborhood,
        referencePoint,
        geocode: resolved,
        alreadyVerified: false,
      });
      if (needsPinAfterGeocode.required) {
        if (!options?.silentFocus) {
          setCheckoutError(
            "Confirme o pino no mapa na entrada correta para o motoboy chegar direto.",
          );
        }
        return null;
      }
      return resolved;
    }
    setGeocodedAddressCoords(null);
    setAddressGeoFailed(targetAddress);
    if (!options?.silentFocus) {
      setCheckoutError(
        "Endereço não encontrado no mapa. Confira o nome da rua, número e CEP para garantirmos a entrega no local correto.",
      );
    }
    return null;
  };

  const handleFinalizeOrder = (
    mpPayment?: MercadoPagoCardSuccess,
    pixOverride?: {
      orderId: string;
      mpPaymentId: string;
      paid: boolean;
      verifiedCoords?: { lat: number; lng: number; address: string; exact?: boolean } | null;
      amountOverride?: number;
      feeOverride?: number;
      distanceKmOverride?: number;
    },
    directDeliveryOverride?: {
      verifiedCoords?: { lat: number; lng: number; address: string; exact?: boolean } | null;
      feeOverride?: number;
      distanceKmOverride?: number;
    },
  ): Pedido | null => {
    if (!validateCheckoutAddress({ silentFocus: Boolean(pixOverride && !pixOverride.paid) })) {
      return null;
    }

    // Se o cliente tinha um rascunho de Pix não pago aberto e finalizou por Cartão ou Pagar na Entrega,
    // remove o rascunho de Pix para nunca sobrar pedido fantasma em Meus Pedidos
    if (!pixOverride && pendingPixPaymentRef.current) {
      const stalePixId = pendingPixPaymentRef.current.orderId;
      pendingPixPaymentRef.current = null;
      setPendingPixPayment(null);
      if (stalePixId !== mpPayment?.orderId) {
        deleteOrder(stalePixId);
        setMyOrderIds(removeMyOrderId(stalePixId));
      }
    }

    const resolvedVerifiedCoords =
      pixOverride?.verifiedCoords ?? directDeliveryOverride?.verifiedCoords ?? null;
    const initialCoords = activeVerifiedPin
      ? { lat: activeVerifiedPin.lat, lng: activeVerifiedPin.lng }
      : resolvedVerifiedCoords ??
        (geocodedAddressCoords && geocodedAddressCoords.address === customAddress.trim()
          ? geocodedAddressCoords
          : null);
    const hasPrecisePin = Boolean(
      activeVerifiedPin || resolvedVerifiedCoords?.exact || matchingGeoCoords?.exact,
    );

    const realDistanceKm =
      pixOverride?.distanceKmOverride ??
      directDeliveryOverride?.distanceKmOverride ??
      (initialCoords
        ? Math.max(
          0.2,
          Number(
            (
              (haversineMeters(
                ADEGA_ORIGIN.lat,
                ADEGA_ORIGIN.lng,
                initialCoords.lat,
                initialCoords.lng,
              ) *
                1.25) /
              1000
            ).toFixed(1),
          ),
        )
        : selectedZone.distanciaKm);
    const resolvedFee =
      pixOverride?.feeOverride ?? directDeliveryOverride?.feeOverride ?? fee;

    if (
      !(pixOverride && !pixOverride.paid) &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "default"
    ) {
      void requestBrowserNotifications();
    }

    const allOrderItems = [
      ...items.map((i) => ({
        productId: i.id,
        name: i.name,
        price: i.price,
        qty: i.qty,
        emoji: i.emoji,
      })),
      ...comboCart.map((c) => ({
        productId: c.productId,
        name: `${c.name} (${c.details})`,
        price: c.price,
        qty: c.qty,
        emoji: "🥃",
      })),
    ];

    const resolvedMethod = pixOverride ? "PIX" : paymentMethod;
    const normalizedChangeStr = changeForInput
      .replace(/\.(?=\d{3}(?:\D|$))/g, "")
      .replace(/[^\d.,]/g, "")
      .replace(",", ".");
    const parsedChangeFor = Number(normalizedChangeStr);
    const resolvedTotalVal = (subtotalCents + Math.round(resolvedFee * 100)) / 100;
    if (
      resolvedMethod === "PAGAR_NA_ENTREGA" &&
      needsChange &&
      (!Number.isFinite(parsedChangeFor) || parsedChangeFor <= resolvedTotalVal)
    ) {
      setCheckoutError(
        `Informe um valor de troco maior que o total do pedido (${brl(resolvedTotalVal)}).`,
      );
      return null;
    }
    const resolvedTrocoPara =
      resolvedMethod === "PAGAR_NA_ENTREGA"
        ? needsChange && Number.isFinite(parsedChangeFor) && parsedChangeFor > resolvedTotalVal
          ? Number(parsedChangeFor.toFixed(2))
          : 0
        : undefined;

    const newOrder = createNewOrder({
      ...(mpPayment?.orderId
        ? { id: mpPayment.orderId }
        : pixOverride?.orderId
          ? { id: pixOverride.orderId }
          : {}),
      nome: customerName,
      telefone: customerPhone,
      endereco: customAddress.trim() || selectedZone.label,
      lat: initialCoords ? initialCoords.lat : selectedZone.lat,
      lng: initialCoords ? initialCoords.lng : selectedZone.lng,
      localizacaoPrecisa: hasPrecisePin,
      ...(resolvedTrocoPara !== undefined ? { trocoPara: resolvedTrocoPara } : {}),
      metodoPgto: resolvedMethod,
      ...(mpPayment
        ? {
          pagamento: {
            gateway: "MERCADO_PAGO",
            status: mpPayment.approved ? "PAGO" : "PENDENTE",
            externalPaymentId: mpPayment.mpOrderId,
            ...(mpPayment.approved ? { paidAt: new Date().toISOString() } : {}),
            refundMessage: mpPayment.approved
              ? "Pagamento aprovado online via Mercado Pago."
              : "Pagamento em processamento no Mercado Pago (aguardando aprovação para liberar ao motoboy).",
          },
        }
        : pixOverride
          ? {
            pagamento: {
              gateway: "MERCADO_PAGO",
              status: pixOverride.paid ? "PAGO" : "PENDENTE",
              externalPaymentId: pixOverride.mpPaymentId,
              ...(pixOverride.paid ? { paidAt: new Date().toISOString() } : {}),
              refundMessage: pixOverride.paid
                ? "Pagamento Pix confirmado via Mercado Pago."
                : "Aguardando confirmação do Pix via Mercado Pago.",
            },
          }
          : {}),
      subtotal,
      frete: resolvedFee,
      distanciaKm: realDistanceKm,
      itens: allOrderItems,
    });

    rememberMyOrderId(newOrder.id);
    setMyOrderIds(getMyOrderIds());
    if (!isAwaitingOnlinePayment(newOrder)) {
      setPinnedOrderId(newOrder.id);
    }

    const orderId = newOrder.id;
    // Se o cliente já confirmou o pino no mapa (ou memória validada), preserva exatamente a coordenada confirmada
    if (!activeVerifiedPin) {
      const geocodePromise = geocodeAppAddress(newOrder.cliente.endereco);

      void geocodePromise
        .then((geo) => {
          if (!geo) return;
          // Se o cliente está fisicamente no endereço (<= 450m da rua e GPS preciso <= 65m),
          // usa a coordenada exata da porta onde ele fez o pedido (sem afetar pedidos de outro bairro).
          if (typeof navigator !== "undefined" && navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const gpsLat = Number(pos.coords.latitude.toFixed(6));
                const gpsLng = Number(pos.coords.longitude.toFixed(6));
                if (
                  shouldSnapPinToCustomerGps({
                    gpsLat,
                    gpsLng,
                    gpsAccuracyMeters: pos.coords.accuracy,
                    anchorLat: geo.lat,
                    anchorLng: geo.lng,
                  })
                ) {
                  updateOrderClienteCoords(orderId, gpsLat, gpsLng, true);
                } else {
                  updateOrderClienteCoords(orderId, geo.lat, geo.lng, geo.exact);
                }
              },
              () => {
                updateOrderClienteCoords(orderId, geo.lat, geo.lng, geo.exact);
              },
              { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 },
            );
            return;
          }
          updateOrderClienteCoords(orderId, geo.lat, geo.lng, geo.exact);
        })
        .catch(() => undefined);
    }

    if (pixOverride && !pixOverride.paid) {
      return newOrder;
    }

    setCart({});
    setComboCart([]);
    setNeedsChange(false);
    setChangeForInput("");
    setCartOpen(false);
    setConfirmedOrder(newOrder);
    if (isAwaitingOnlinePayment(newOrder)) {
      showSuccessToast(
        `Pedido ${newOrder.codigo} registrado! Aguardando confirmação do pagamento pelo banco.`,
      );
    } else {
      notifyPaymentConfirmed(
        newOrder,
        `Pedido ${newOrder.codigo} enviado para a Adega! Acompanhe a separação e liberação em Meus Pedidos.`,
      );
    }
    return newOrder;
  };

  async function handleSubmitCheckoutOrder() {
    if (paymentMethod === "PIX" && isMercadoPagoConfigured) {
      await handleStartPixPayment();
      return;
    }
    if (submittingOrderRef.current) return;
    submittingOrderRef.current = true;
    setIsSubmittingOrder(true);
    try {
      const verified = await verifyCheckoutAddressAsync();
      if (!verified) return;
      const resolvedKm = Math.max(
        0.2,
        Number(
          (
            (haversineMeters(
              ADEGA_ORIGIN.lat,
              ADEGA_ORIGIN.lng,
              verified.lat,
              verified.lng,
            ) *
              1.25) /
            1000
          ).toFixed(1),
        ),
      );
      const resolvedFee = calculateDeliveryFeeByKm(resolvedKm, {
        isAfterMidnight,
        isRaining,
        neighborhood: `${cepLookup?.bairro ?? ""} ${deliveryAddress}`.trim() || selectedZone.bairro,
      });
      handleFinalizeOrder(undefined, undefined, {
        verifiedCoords: verified,
        feeOverride: resolvedFee,
        distanceKmOverride: resolvedKm,
      });
    } finally {
      submittingOrderRef.current = false;
      setIsSubmittingOrder(false);
    }
  }

  async function handleStartPixPayment(options?: { silentFocus?: boolean }) {
    if (pixGenerating || pixStartingRef.current) return;
    if (!validateCheckoutAddress({ ...options, allowGeoRetry: !options?.silentFocus })) return;

    pixStartingRef.current = true;
    setPixError(null);
    setPixGenerating(true);
    try {
      const verifiedGeo = await verifyCheckoutAddressAsync(options);
      if (!verifiedGeo) return;
      if (paymentMethodRef.current !== "PIX") return;

      const resolvedCoords = verifiedGeo;
      const resolvedKm = resolvedCoords
        ? Math.max(
          0.2,
          Number(
            (
              (haversineMeters(
                ADEGA_ORIGIN.lat,
                ADEGA_ORIGIN.lng,
                resolvedCoords.lat,
                resolvedCoords.lng,
              ) *
                1.25) /
              1000
            ).toFixed(1),
          ),
        )
        : deliveryDistanceInfo.km;
      const resolvedFee = calculateDeliveryFeeByKm(resolvedKm, {
        isAfterMidnight,
        isRaining,
        neighborhood: `${cepLookup?.bairro ?? ""} ${deliveryAddress}`.trim() || selectedZone.bairro,
      });
      const resolvedTotal =
        count > 0 ? (subtotalCents + Math.round(resolvedFee * 100)) / 100 : 0;

      const rand =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().slice(0, 6)
          : Math.random().toString(36).slice(2, 8);
      const orderId = `ped-${Date.now()}-${rand}`;
      const combinedItemsPayload = [
        ...items.map((i) => ({ productId: i.id, qty: i.qty })),
        ...comboCart.map((c) => ({ productId: c.productId, qty: c.qty, isCombo: true })),
      ];
      const res = await fetch("/api/mercadopago/create-pix", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          customerUid: customerUid || getOrCreateCustomerUid(),
          amount: resolvedTotal,
          items: combinedItemsPayload,
          payerName: customerName,
          description: `Pedido Adega da Vila (${count} ${count === 1 ? "item" : "itens"})`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        paid?: boolean;
        mpPaymentId?: string;
        qrCode?: string;
        qrCodeBase64?: string;
        expiresAt?: string;
        refundToken?: string;
        error?: string;
      };
      if (paymentMethodRef.current !== "PIX") return;
      if (!res.ok || !data.ok || !data.mpPaymentId || !data.qrCode) {
        setPixError(data.error || "Não foi possível gerar o Pix no Mercado Pago. Tente novamente.");
        return;
      }

      if (data.refundToken) {
        saveOrderRefundToken(orderId, data.refundToken);
      }

      const createdOrder = handleFinalizeOrder(undefined, {
        orderId,
        mpPaymentId: data.mpPaymentId,
        paid: Boolean(data.paid),
        verifiedCoords: resolvedCoords,
        amountOverride: resolvedTotal,
        feeOverride: resolvedFee,
        distanceKmOverride: resolvedKm,
      });
      if (!createdOrder) return;

      if (data.refundToken && createdOrder.id !== orderId) {
        saveOrderRefundToken(createdOrder.id, data.refundToken);
      }

      if (data.paid) {
        // /api/orders/create sempre inicializa pedidos online como PENDENTE no servidor (anti-fraude);
        // garante re-sincronização em background com /api/mercadopago/payment-status para promover para PAGO no Supabase.
        schedulePaidOrderBackendResync(createdOrder.id, data.mpPaymentId);
        return;
      }

      const normalizedExpiresAt =
        typeof data.expiresAt === "string" && data.expiresAt.trim()
          ? data.expiresAt.trim()
          : undefined;
      setPixNowMs(Date.now());
      setPixManualFeedback(null);
      setPendingPixPayment({
        orderId: createdOrder.id,
        orderCode: createdOrder.codigo,
        mpPaymentId: data.mpPaymentId,
        qrCode: data.qrCode,
        qrCodeBase64: data.qrCodeBase64 ?? "",
        amount: resolvedTotal,
        ...(normalizedExpiresAt ? { expiresAt: normalizedExpiresAt } : {}),
      });
    } catch {
      setPixError("Erro de conexão ao gerar o Pix. Verifique sua internet e tente novamente.");
    } finally {
      pixStartingRef.current = false;
      setPixGenerating(false);
    }
  }

  function schedulePaidOrderBackendResync(orderId: string, mpPaymentId: string) {
    if (!orderId || !mpPaymentId) return;
    const map = paidResyncControllersRef.current;
    if (map.has(orderId)) return;

    const retryDelaysMs = [1500, 3000, 5000, 8000, 12000, 15000];
    const abort = new AbortController();
    const entry: { abort: AbortController; timer: number | null } = { abort, timer: null };
    map.set(orderId, entry);

    const cleanup = () => {
      if (entry.timer !== null) {
        window.clearTimeout(entry.timer);
        entry.timer = null;
      }
      map.delete(orderId);
    };

    const attempt = (idx: number) => {
      if (abort.signal.aborted || idx >= retryDelaysMs.length) {
        cleanup();
        return;
      }
      entry.timer = window.setTimeout(async () => {
        entry.timer = null;
        if (abort.signal.aborted) {
          cleanup();
          return;
        }
        try {
          const res = await fetch(
            `/api/mercadopago/payment-status?paymentId=${encodeURIComponent(
              mpPaymentId,
            )}&orderId=${encodeURIComponent(orderId)}`,
            { credentials: "same-origin", signal: abort.signal },
          );
          if (abort.signal.aborted) {
            cleanup();
            return;
          }
          const json = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            paid?: boolean;
            syncedToDb?: boolean;
          };
          if (res.ok && json.ok && json.syncedToDb !== false) {
            cleanup();
            return;
          }
        } catch {
          if (abort.signal.aborted) {
            cleanup();
            return;
          }
        }
        attempt(idx + 1);
      }, retryDelaysMs[idx]);
    };

    attempt(0);
  }

  async function verifyOrderPaymentById(
    orderId: string,
    mpPaymentId: string,
    signal?: AbortSignal,
  ): Promise<"paid" | "failed" | "pending" | "error"> {
    if (signal?.aborted) return "pending";
    try {
      const res = await fetch(
        `/api/mercadopago/payment-status?paymentId=${encodeURIComponent(
          mpPaymentId,
        )}&orderId=${encodeURIComponent(orderId)}`,
        { credentials: "same-origin", ...(signal ? { signal } : {}) },
      );
      if (signal?.aborted) return "pending";
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        paid?: boolean;
        failed?: boolean;
        refunded?: boolean;
        syncedToDb?: boolean;
        status?: string;
      };
      if (signal?.aborted) return "pending";
      if (data.ok && data.paid && !data.refunded) {
        const paidOrder = updateOrderPaymentStatus(orderId, {
          status: "PAGO",
          paidAt: new Date().toISOString(),
          refundMessage: "Pagamento confirmado automaticamente via Mercado Pago.",
        });
        // Se o pedido ainda não hidratou no estado local (ex: logo após reload), aguarda próximo ciclo sem marcar como falha
        if (!paidOrder) {
          return "pending";
        }
        if (paidOrder.status === "CANCELADO" || paidOrder.pagamento?.status !== "PAGO") {
          return "failed";
        }
        // Se o pagamento já foi confirmado no MP mas o pedido ainda não estava no Supabase,
        // confirma visualmente na hora para o cliente e continua re-sincronizando em background!
        if (data.syncedToDb === false) {
          schedulePaidOrderBackendResync(orderId, mpPaymentId);
        }
        setPinnedOrderId(orderId);
        const currentPendingPix = pendingPixPaymentRef.current;
        if (currentPendingPix?.orderId === orderId) {
          setCart({});
          setComboCart([]);
          setPendingPixPayment(null);
          setPixError(null);
          setPixManualFeedback(null);
          setCartOpen(false);
          setConfirmedOrder(paidOrder);
          notifyPaymentConfirmed(
            paidOrder,
            `Pagamento Pix confirmado! Pedido ${currentPendingPix.orderCode} enviado para separação na Adega.`,
          );
        } else if (confirmedOrderRef.current?.id === orderId) {
          setConfirmedOrder(paidOrder);
          notifyPaymentConfirmed(paidOrder);
        } else {
          notifyPaymentConfirmed(paidOrder);
        }
        return "paid";
      }
      if (data.ok && (data.failed || data.refunded)) {
        return "failed";
      }
      return "pending";
    } catch {
      if (signal?.aborted) return "pending";
      return "error";
    }
  }

  async function verifyPendingPixPayment(signal?: AbortSignal) {
    const target = pendingPixPaymentRef.current;
    if (!target || signal?.aborted) return;
    if (target.expiresAt) {
      const expMs = Date.parse(target.expiresAt);
      if (Number.isFinite(expMs) && Date.now() >= expMs) {
        setPixNowMs(Date.now());
        return;
      }
    }
    const result = await verifyOrderPaymentById(target.orderId, target.mpPaymentId, signal);
    if (signal?.aborted || pendingPixPaymentRef.current?.orderId !== target.orderId) return;
    if (result === "failed") {
      setPendingPixPayment(null);
      setPixManualFeedback(null);
      setPixError("Este Pix expirou ou foi recusado. Gere um novo abaixo.");
    }
  }

  async function handleManualCheckPixPayment(overrideTarget?: {
    orderId: string;
    mpPaymentId: string;
  }) {
    const target = overrideTarget ?? pendingPixPaymentRef.current;
    if (!target || pixManualChecking) return;

    pixManualAbortRef.current?.abort();
    const controller = new AbortController();
    pixManualAbortRef.current = controller;
    setPixManualChecking(true);
    setPixManualFeedback(null);
    setPixError(null);

    const safetyTimer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const result = await verifyOrderPaymentById(
        target.orderId,
        target.mpPaymentId,
        controller.signal,
      );
      if (controller.signal.aborted) {
        if (pixManualAbortRef.current === controller) {
          setPixManualFeedback("Tempo esgotado na consulta. Tente novamente em instantes.");
        }
        return;
      }
      if (result === "failed") {
        if (!overrideTarget && pendingPixPaymentRef.current?.orderId === target.orderId) {
          setPendingPixPayment(null);
          setPixError("Este Pix expirou ou foi recusado. Gere um novo abaixo.");
        } else {
          setPixManualFeedback("Pagamento recusado ou expirado pelo Mercado Pago.");
        }
      } else if (result === "pending") {
        setPixManualFeedback(
          "Pagamento ainda não identificado pelo banco — continuamos verificando automaticamente.",
        );
      } else if (result === "error") {
        setPixManualFeedback("Não foi possível consultar agora. Tente novamente em instantes.");
      }
    } finally {
      window.clearTimeout(safetyTimer);
      if (pixManualAbortRef.current === controller) {
        pixManualAbortRef.current = null;
        setPixManualChecking(false);
      }
    }
  }

  const verifyPendingPixRef = useRef(verifyPendingPixPayment);
  verifyPendingPixRef.current = verifyPendingPixPayment;
  const verifyOrderPaymentRef = useRef(verifyOrderPaymentById);
  verifyOrderPaymentRef.current = verifyOrderPaymentById;

  useEffect(() => {
    if (!pendingPixPayment) return;

    const syncedOrder = orders.find((o) => o.id === pendingPixPayment.orderId);
    if (syncedOrder?.pagamento?.status === "PAGO") {
      setCart({});
      setComboCart([]);
      setPinnedOrderId(syncedOrder.id);
      setPendingPixPayment(null);
      setPixError(null);
      setCartOpen(false);
      setConfirmedOrder(syncedOrder);
      notifyPaymentConfirmed(
        syncedOrder,
        `Pagamento Pix confirmado! Pedido ${syncedOrder.codigo} enviado para separação na Adega.`,
      );
      return;
    }
    if (syncedOrder?.status === "CANCELADO") {
      setPendingPixPayment(null);
    }
  }, [pendingPixPayment, orders, notifyPaymentConfirmed]);

  // Auto-gera o QR Code Pix inline na sacola quando a aba PIX está ativa e o endereço foi validado,
  // sem roubar foco enquanto o cliente digita e sem criar pedidos fantasmas em outras abas
  const hasVerifiedAddressForAutoPix = Boolean(activeVerifiedPin || matchingGeoCoords);
  const canAutoStartPix =
    cartOpen &&
    paymentMethod === "PIX" &&
    isMercadoPagoConfigured &&
    !pendingPixPayment &&
    !pixGenerating &&
    !pixError &&
    total > 0 &&
    customerName.trim().length >= 2 &&
    customerPhone.replace(/\D/g, "").length >= 10 &&
    (cepResolved || manualAddressFallback) &&
    street.trim().length >= 3 &&
    addressNumber.trim().length > 0 &&
    neighborhood.trim().length > 0 &&
    cityUf.trim().length > 0 &&
    !addressGeoFailed &&
    hasVerifiedAddressForAutoPix &&
    !(pinCheckpoint.required && !activeVerifiedPin);

  useEffect(() => {
    if (!canAutoStartPix) return;
    const timer = window.setTimeout(() => {
      void handleStartPixPayment({ silentFocus: true });
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canAutoStartPix,
    paymentMethod,
    total,
    customerName,
    customerPhone,
    street,
    addressNumber,
  ]);

  // Limpa o rascunho de Pix somente quando o cliente altera itens explicitamente (via cancelPendingPixOnExplicitEdit).
  // Não remove automaticamente quando total oscila por geocode/chuva/horário para nunca cancelar um Pix enquanto o cliente está pagando no app do banco!

  const pendingPixOrderId = pendingPixPayment?.orderId;
  const pendingPixMpPaymentId = pendingPixPayment?.mpPaymentId;
  const pendingPixExpiresAt = pendingPixPayment?.expiresAt ?? null;
  const pendingPixExpiresAtMs = pendingPixExpiresAt ? Date.parse(pendingPixExpiresAt) : Number.NaN;
  const hasValidPixExpiry = Number.isFinite(pendingPixExpiresAtMs);
  const isPendingPixExpired =
    Boolean(pendingPixPayment) &&
    hasValidPixExpiry &&
    pixNowMs > 0 &&
    pixNowMs >= pendingPixExpiresAtMs;
  const pendingPixRemainingSec =
    hasValidPixExpiry && pixNowMs > 0
      ? Math.max(0, Math.ceil((pendingPixExpiresAtMs - pixNowMs) / 1000))
      : null;

  useEffect(() => {
    pixManualAbortRef.current?.abort();
    pixManualAbortRef.current = null;
    setPixManualChecking(false);
    setPixManualFeedback(null);
  }, [pendingPixOrderId]);

  useEffect(() => {
    if (!pendingPixExpiresAt) return;
    const expMs = Date.parse(pendingPixExpiresAt);
    if (!Number.isFinite(expMs)) return;
    const syncClock = () => {
      const currentNow = Date.now();
      setPixNowMs(currentNow);
      if (currentNow >= expMs) {
        window.clearInterval(timer);
      }
    };
    const now = Date.now();
    setPixNowMs(now);
    if (now >= expMs) return;
    const timer = window.setInterval(syncClock, 1000);
    const onWake = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        syncClock();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onWake);
    }
    window.addEventListener("focus", onWake);
    return () => {
      window.clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onWake);
      }
      window.removeEventListener("focus", onWake);
    };
  }, [pendingPixExpiresAt]);

  useEffect(() => {
    if (!pendingPixOrderId || !pendingPixMpPaymentId || isPendingPixExpired) return;
    return startAdaptivePaymentPolling({
      fastIntervalMs: 2000,
      normalIntervalMs: 3000,
      fastWindowMs: 120_000,
      onForegroundWake: () => setPixNowMs(Date.now()),
      runCheck: async (signal) => {
        await verifyPendingPixRef.current(signal);
      },
    });
  }, [pendingPixOrderId, pendingPixMpPaymentId, isPendingPixExpired]);

  // Polling universal para qualquer pedido deste cliente que ainda esteja aguardando pagamento online
  // (mesmo que o cliente tenha fechado a sacola ou esteja em Meus Pedidos / recarregado a página)
  const awaitingOnlineOrdersKey = myOrders
    .filter((o) => isAwaitingOnlinePayment(o) && Boolean(o.pagamento?.externalPaymentId))
    .map((o) => `${o.id}:${o.pagamento?.externalPaymentId ?? ""}`)
    .join("|");

  useEffect(() => {
    if (!awaitingOnlineOrdersKey) return;
    const targets = awaitingOnlineOrdersKey
      .split("|")
      .map((pair) => {
        const [orderId, mpPaymentId] = pair.split(":");
        return { orderId: orderId ?? "", mpPaymentId: mpPaymentId ?? "" };
      })
      .filter((t) => t.orderId && t.mpPaymentId && t.orderId !== pendingPixOrderId);
    if (targets.length === 0) return;

    return startAdaptivePaymentPolling({
      fastIntervalMs: 2000,
      normalIntervalMs: 3000,
      fastWindowMs: 120_000,
      runCheck: async (signal) => {
        for (const target of targets) {
          if (signal.aborted) return;
          const result = await verifyOrderPaymentRef.current(
            target.orderId,
            target.mpPaymentId,
            signal,
          );
          if (signal.aborted) return;
          if (result === "failed") {
            cancelOrderDelivery(target.orderId, {
              reason: "Pagamento recusado ou expirado no Mercado Pago",
              cancelledBy: "LOJA",
            });
          }
        }
      },
    });
  }, [awaitingOnlineOrdersKey, pendingPixOrderId]);

  useEffect(() => {
    if (!confirmedOrder) return;
    const synced = orders.find((o) => o.id === confirmedOrder.id);
    if (!synced) return;
    if (isAwaitingOnlinePayment(confirmedOrder) && synced.pagamento?.status === "PAGO") {
      setPinnedOrderId(synced.id);
      setConfirmedOrder(synced);
      notifyPaymentConfirmed(synced);
      return;
    }
    if (isAwaitingOnlinePayment(confirmedOrder) && synced.status === "CANCELADO") {
      setConfirmedOrder(null);
      return;
    }
    if (synced.codigo !== confirmedOrder.codigo) {
      setConfirmedOrder(synced);
    }
  }, [confirmedOrder, orders, notifyPaymentConfirmed]);

  const confirmedOrderPollId =
    confirmedOrder &&
    isAwaitingOnlinePayment(confirmedOrder) &&
    confirmedOrder.pagamento?.externalPaymentId
      ? confirmedOrder.id
      : null;
  const confirmedOrderPollPaymentId =
    confirmedOrder &&
    isAwaitingOnlinePayment(confirmedOrder) &&
    confirmedOrder.pagamento?.externalPaymentId
      ? confirmedOrder.pagamento.externalPaymentId
      : null;

  useEffect(() => {
    if (!confirmedOrderPollId || !confirmedOrderPollPaymentId) return;
    return startAdaptivePaymentPolling({
      fastIntervalMs: 2000,
      normalIntervalMs: 3000,
      fastWindowMs: 120_000,
      runCheck: async (signal) => {
        const result = await verifyOrderPaymentRef.current(
          confirmedOrderPollId,
          confirmedOrderPollPaymentId,
          signal,
        );
        if (signal.aborted) return;
        if (result === "failed") {
          cancelOrderDelivery(confirmedOrderPollId, {
            reason: "Pagamento recusado pelo Mercado Pago",
            cancelledBy: "LOJA",
          });
          setConfirmedOrder(null);
          showSuccessToast(
            "Pagamento não aprovado pela operadora. Pedido cancelado automaticamente.",
          );
        }
      },
    });
  }, [confirmedOrderPollId, confirmedOrderPollPaymentId, showSuccessToast]);

  const latestOrder = myOrders[0];
  const activeOrders = useMemo(
    () => myOrders.filter((o) => o.status !== "ENTREGUE" && o.status !== "CANCELADO"),
    [myOrders],
  );
  // Fila anônima de entregas em rota (somente id/status/lat/lng — zero dados pessoais de outros clientes)
  const activeRouteOrders = useMemo(() => {
    const myRouteOrders = myOrders.filter(
      (o) => o.status === "EM_ROTA" || o.status === "PROXIMO_500M",
    );
    const byId = new Map<string, { id: string; status: Pedido["status"]; lat: number; lng: number; codigo?: string }>();
    for (const stop of routeQueueStops) {
      if (stop.status === "EM_ROTA" || stop.status === "PROXIMO_500M") {
        byId.set(stop.id, { id: stop.id, status: stop.status, lat: stop.lat, lng: stop.lng });
      }
    }
    for (const o of myRouteOrders) {
      byId.set(o.id, {
        id: o.id,
        status: o.status,
        lat: o.cliente.lat,
        lng: o.cliente.lng,
        codigo: o.codigo,
      });
    }
    return [...byId.values()].sort((a, b) => {
      const distA = haversineMeters(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, a.lat, a.lng);
      const distB = haversineMeters(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, b.lat, b.lng);
      return distA - distB;
    });
  }, [myOrders, routeQueueStops]);
  const didInitRouteNotifRef = useRef(false);
  const lastNotifiedRouteStateRef = useRef<
    Map<string, { status: Pedido["status"]; pos: number; total: number }>
  >(new Map());

  useEffect(() => {
    const myById = new Map(myOrders.map((o) => [o.id, o]));

    if (!didInitRouteNotifRef.current) {
      didInitRouteNotifRef.current = true;
      activeRouteOrders.forEach((ro, idx) => {
        const mine = myById.get(ro.id);
        if (mine) {
          lastNotifiedRouteStateRef.current.set(ro.id, {
            status: ro.status,
            pos: idx + 1,
            total: activeRouteOrders.length,
          });
        }
      });
      return;
    }

    const total = activeRouteOrders.length;
    activeRouteOrders.forEach((ro, idx) => {
      const o = myById.get(ro.id);
      if (!o) return;
      const pos = idx + 1;
      const prev = lastNotifiedRouteStateRef.current.get(o.id);

      if (!prev) {
        if (pos === 1) {
          sendCustomerNotification(
            `🛵 Pedido ${o.codigo} saiu para entrega!`,
            total === 1
              ? "Sua entrega iniciou! O motoboy já está a caminho do seu endereço."
              : `Sua entrega é a 1ª de ${total} na rota. O motoboy já está a caminho!`,
            `adega-route-start-${o.id}`,
          );
        } else {
          const ahead = pos - 1;
          sendCustomerNotification(
            `🛵 Pedido ${o.codigo} saiu para entrega!`,
            `Sua entrega é a ${pos}ª de ${total} na rota (${ahead} ${ahead === 1 ? "entrega na sua frente" : "entregas na sua frente"}). Avisaremos quando a sua iniciar!`,
            `adega-route-queue-${o.id}-${pos}`,
          );
        }
      } else if (prev.pos > 1 && pos === 1) {
        sendCustomerNotification(
          `🚀 Sua entrega do pedido ${o.codigo} iniciou!`,
          `Você agora é a 1ª entrega da rota (1 de ${total}). O motoboy está a caminho do seu endereço!`,
          `adega-route-turn-${o.id}`,
        );
      } else if (prev.pos > pos && pos > 1) {
        const ahead = pos - 1;
        sendCustomerNotification(
          `📍 Fila da entrega ${o.codigo} avançou!`,
          `Sua entrega agora é a ${pos}ª de ${total} (${ahead} ${ahead === 1 ? "entrega na sua frente" : "entregas na sua frente"}).`,
          `adega-route-pos-${o.id}-${pos}`,
        );
      }

      lastNotifiedRouteStateRef.current.set(o.id, { status: o.status, pos, total });
    });
  }, [activeRouteOrders, myOrders]);

  const trackingOrder = useMemo(() => {
    const trackable = activeOrders.filter((o) => !isAwaitingOnlinePayment(o));
    if (pinnedOrderId) {
      const pinned = trackable.find((o) => o.id === pinnedOrderId);
      if (pinned) return pinned;
    }
    return trackable[0] ?? null;
  }, [activeOrders, pinnedOrderId]);

  const cancelledTrackingOrder = useMemo(
    () =>
      cancelledTrackingOrderId
        ? (myOrders.find((o) => o.id === cancelledTrackingOrderId) ?? null)
        : null,
    [cancelledTrackingOrderId, myOrders],
  );

  // Auto-cura das coordenadas do destino no rastreamento caso ainda estejam no fallback da Adega
  const healedTrackingOrderIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!trackingOrder) return;
    if (healedTrackingOrderIdRef.current === trackingOrder.id) return;
    if (
      !isAdegaFallbackCoords(
        trackingOrder.cliente.lat,
        trackingOrder.cliente.lng,
        trackingOrder.cliente.endereco,
      )
    ) {
      return;
    }
    const addr = trackingOrder.cliente.endereco?.trim();
    if (!addr) return;
    healedTrackingOrderIdRef.current = trackingOrder.id;
    let cancelled = false;
    void geocodeAppAddress(addr).then((geo) => {
      if (cancelled || !geo) return;
      updateOrderClienteCoords(trackingOrder.id, geo.lat, geo.lng, false, undefined, true);
    });
    return () => {
      cancelled = true;
    };
  }, [trackingOrder]);

  const trackingStopIdx = trackingOrder
    ? activeRouteOrders.findIndex((o) => o.id === trackingOrder.id)
    : -1;
  const trackingDriverLive = useMemo(() => {
    // A moto inicia na Adega da Vila até receber o GPS ao vivo do motoboy.
    // Assim que o motoboy está online com GPS (na Adega ou já na rua) com precisão confiável (<= 250m),
    // o cliente passa a ver exatamente onde o motoboy está em tempo real.
    const isOrderInRoute =
      trackingOrder?.status === "EM_ROTA" || trackingOrder?.status === "PROXIMO_500M";
    const gpsAcc = trackingOrder?.entregador?.gpsAccuracyMetros;
    const hasReliableGps = gpsAcc === undefined || gpsAcc <= 250;
    const isLive =
      Boolean(isOrderInRoute) &&
      Boolean(trackingOrder?.entregador?.gpsAtualizadoEm) &&
      hasReliableGps &&
      nowTickMs - Date.parse(trackingOrder!.entregador!.gpsAtualizadoEm!) <= 5 * 60_000;

    const driverLat = isLive ? trackingOrder!.entregador!.lat : ADEGA_ORIGIN.lat;
    const driverLng = isLive ? trackingOrder!.entregador!.lng : ADEGA_ORIGIN.lng;
    const isAtStore =
      haversineMeters(driverLat, driverLng, ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng) <= 120;
    const destLat = trackingOrder ? trackingOrder.cliente.lat : ADEGA_ORIGIN.lat;
    const destLng = trackingOrder ? trackingOrder.cliente.lng : ADEGA_ORIGIN.lng;

    const distMeters = Math.round(
      haversineMeters(driverLat, driverLng, destLat, destLng),
    );
    const updatedMs = trackingOrder?.entregador?.gpsAtualizadoEm
      ? Date.parse(trackingOrder.entregador.gpsAtualizadoEm)
      : 0;
    const secsAgo = isLive && updatedMs > 0 ? Math.max(0, Math.round((nowTickMs - updatedMs) / 1000)) : 0;
    const etaMin = Math.max(1, Math.round((distMeters * 1.25) / 400));

    return {
      lat: driverLat,
      lng: driverLng,
      distMeters,
      secsAgo,
      etaMin,
      isLive,
      isAtStore,
    };
  }, [trackingOrder, nowTickMs]);

  const isTrackingArrivingClose =
    trackingOrder?.status === "PROXIMO_500M" &&
    (!trackingDriverLive || trackingDriverLive.isLive || trackingDriverLive.distMeters <= 500);

  const hasTrackingOrder = Boolean(trackingOrder);
  useEffect(() => {
    if (!hasTrackingOrder) return;
    const id = window.setInterval(() => setNowTickMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [hasTrackingOrder]);

  useEffect(() => {
    if (!isAdultConfirmed) return;
    const hasAnyModal =
      installGuideModalOpen ||
      Boolean(legalModal) ||
      Boolean(confirmedOrder) ||
      trackingSheetOpen ||
      addressModalOpen ||
      ordersOpen ||
      cartOpen ||
      Boolean(selectedProduct);
    if (!hasAnyModal) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (installGuideModalOpen) {
        setInstallGuideModalOpen(false);
      } else if (legalModal) {
        setLegalModal(null);
      } else if (confirmedOrder) {
        setConfirmedOrder(null);
      } else if (trackingSheetOpen) {
        setTrackingSheetOpen(false);
        setConfirmTrackingCancel(false);
        setCancelledTrackingOrderId(null);
      } else if (addressModalOpen) {
        closeOverlay(() => setAddressModalOpen(false));
      } else if (ordersOpen) {
        closeOverlay(() => setOrdersOpen(false));
      } else if (cartOpen) {
        closeOverlay(() => setCartOpen(false));
      } else if (selectedProduct) {
        closeOverlay(() => setSelectedProduct(null));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isAdultConfirmed,
    installGuideModalOpen,
    legalModal,
    confirmedOrder,
    trackingSheetOpen,
    addressModalOpen,
    ordersOpen,
    cartOpen,
    selectedProduct,
  ]);

  return (
    <div className="min-h-screen pb-28 md:pb-16">
      {ageLoaded && !isAdultConfirmed && <AgeVerificationModal onConfirm={handleConfirmAge} />}

      {/* Notificação Flutuante Compacta para Baixar o App:
          - Só aparece se o cliente AINDA NÃO baixou o app (!isAppInstalled)
          - Na tela inicial no topo (onde já existe o card fixo), fica oculta para NUNCA ficar uma mensagem em cima da outra
          - Aparece automaticamente quando o cliente rola mais para baixo (longe do card fixo) ou quando abre outras telas (Sacola, Meus Pedidos, Produto, Endereço) */}
      {ageLoaded &&
        isAdultConfirmed &&
        !isAppInstalled &&
        installPromptToastOpen &&
        !installGuideModalOpen &&
        (!isTopInstallBannerInView ||
          installBannerDismissed ||
          cartOpen ||
          ordersOpen ||
          addressModalOpen ||
          Boolean(selectedProduct)) &&
        !trackingSheetOpen &&
        !confirmedOrder && (
          <div className="fixed right-3 left-3 top-3 z-[45] mx-auto max-w-md animate-in fade-in slide-in-from-top-3 duration-300">
            <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-primary/70 bg-gradient-to-r from-[#2c210e] via-[#1d160b] to-[#141008] px-3 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.85)] backdrop-blur-xl">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="relative h-9 w-9 shrink-0">
                  <img
                    src="/logo.png"
                    alt="App Adega da Vila"
                    className="h-9 w-9 rounded-full border border-primary/60 object-cover shadow-md"
                  />
                  <span className="absolute -right-0.5 -bottom-0.5 grid h-4 w-4 place-items-center rounded-full bg-primary text-black shadow">
                    <Smartphone className="h-2.5 w-2.5" />
                  </span>
                </div>
                <p className="min-w-0 flex-1 text-[11px] font-black leading-tight text-white sm:text-xs">
                  📲 Baixe o App da Adega da Vila no celular!
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleInstallAppClick()}
                  className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-black shadow-md"
                >
                  <Download className="h-3 w-3 shrink-0" />
                  <span>Baixar App</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissInstallBanner}
                  aria-label="Fechar notificação do app"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

      {proximityAlertOrder && (
        <div className="adega-card-premium fixed top-3 right-3 left-3 z-50 mx-auto max-w-xl animate-bounce rounded-2xl border-amber-400/70 p-3.5 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500 text-black shadow-md">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-black tracking-wide text-amber-400 uppercase">
                  Motoboy chegando (&lt;500m)!
                </p>
                <p className="text-xs font-bold text-foreground">
                  Pedido <span className="font-mono text-primary">{proximityAlertOrder.codigo}</span> está quase na sua porta. Prepare-se para receber!
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Fechar aviso de proximidade"
              onClick={() => setProximityAlertOrder(null)}
              className="rounded-lg p-1 text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* App-style Sticky Header Preto & Dourado (fiel à Imagem 1) */}
      <header className="adega-glass-header sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center justify-between gap-2.5">
            {/* Brand + Tagline */}
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleReopenAgeModal}
                  title="Adega da Vila 19 (+18)"
                  className="relative h-12 w-12 shrink-0 sm:h-14 sm:w-14"
                >
                  <div className="absolute -inset-0.5 rounded-full bg-amber-400/40 blur-sm" />
                  <img
                    src="/logo.png"
                    alt="Logo Adega da Vila"
                    className="relative h-12 w-12 shrink-0 rounded-full border-2 border-amber-400/80 object-cover shadow-[0_0_16px_rgba(245,185,45,0.45)] sm:h-14 sm:w-14"
                  />
                </button>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-lg font-black leading-none tracking-tight text-white sm:text-xl">
                      Adega<span className="text-amber-400">DaVila</span>
                    </span>
                    <button
                      onClick={handleReopenAgeModal}
                      title="Verificação +18"
                      className="rounded-full bg-[#E74C3C]/15 px-1.5 py-px text-[9px] font-extrabold text-[#ff7b6b] ring-1 ring-[#E74C3C]/35 transition hover:bg-[#E74C3C]/25"
                    >
                      +18
                    </button>
                  </div>
                  <span className="mt-0.5 text-[10px] font-semibold italic text-amber-100/85 sm:text-xs">
                    Sua bebida, sempre por perto!
                  </span>
                  <span className="mt-0.5 h-[1.5px] w-24 rounded-full bg-gradient-to-r from-transparent via-amber-400/85 to-transparent" />
                </div>
              </div>

              {/* Desktop Store Location -> Opens Google Maps directions to Adega */}
              <a
                href={ADEGA_MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="adega-pill hidden min-w-0 flex-1 items-center justify-between gap-2 rounded-full px-3.5 py-1.5 text-left md:flex md:max-w-sm"
                title="Abrir rota no Google Maps até a Adega da Vila"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate text-xs font-semibold text-white">
                    {ADEGA_ADDRESS_LABEL}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                  Maps
                </span>
              </a>
            </div>

            {/* Right Actions */}
            <div className="flex shrink-0 items-center gap-2">
              {!isAppInstalled && (
                <button
                  type="button"
                  onClick={() => void handleInstallAppClick()}
                  title="Baixar App da Adega da Vila no celular"
                  className="adega-pill hidden items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold text-amber-300 md:inline-flex"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>Baixar App</span>
                </button>
              )}
              {latestOrder && (
                <button
                  onClick={() => setOrdersOpen(true)}
                  className="adega-pill hidden items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-white sm:inline-flex"
                >
                  <ReceiptText className="h-3.5 w-3.5 text-amber-400" />
                  <span>Meus Pedidos</span>
                  {activeOrders.length > 0 && (
                    <span className="tabular-price inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black text-emerald-400">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                      {activeOrders.length}
                    </span>
                  )}
                </button>
              )}

              <button
                onClick={() => setCartOpen(true)}
                className="adega-btn-primary tabular-price relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black sm:px-5 sm:text-sm"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{count > 0 ? `${brl(subtotal)}` : "Sacola"}</span>
                <span className="tabular-price absolute -top-1.5 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#E74C3C] px-1 text-[10px] font-black text-white shadow-md ring-1 ring-black/40">
                  {count}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Store Location (2 side-by-side gold/emerald pills) + Search Bar */}
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-1.5 md:hidden">
              <a
                href={ADEGA_MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="adega-pill flex min-w-0 flex-1 items-center gap-1.5 rounded-full px-3 py-1.5 text-left text-xs"
                title="Abrir rota no Google Maps até a Adega da Vila"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate font-semibold text-amber-50/95">
                  {ADEGA_ADDRESS_LABEL}
                </span>
              </a>
              <span className="shrink-0 rounded-full border border-emerald-400/45 bg-emerald-950/65 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-300 shadow-[0_0_12px_-4px_rgba(16,185,129,0.45)]">
                ⚡ {selectedZone.tempoMin}
              </span>
            </div>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-amber-200/80" />
              <input
                ref={searchInputRef}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                name="busca-bebidas"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="O que vamos beber hoje? Ex: cerveja, whisky..."
                className="adega-input w-full rounded-full py-2 pr-9 pl-10 text-xs text-white placeholder:text-amber-100/55 outline-none sm:py-2.5 sm:text-sm"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="absolute top-1/2 right-3.5 -translate-y-1/2 text-amber-200/70 transition hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Order Confirmation Toast */}
      {orderSuccessToast && (
        <div className="mx-auto mt-3.5 max-w-6xl px-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/45 bg-accent/15 px-4 py-3 text-xs font-bold text-accent shadow-lg backdrop-blur-md sm:text-sm">
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              {orderSuccessToast}
            </span>
            <button
              onClick={() => setOrdersOpen(true)}
              className="rounded-xl bg-accent px-3 py-1.5 text-xs font-extrabold text-accent-foreground shadow-sm transition hover:brightness-110"
            >
              Ver status →
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pt-2.5 sm:px-5 sm:pt-4">
        {/* Card compacto de incentivo para instalar o App no celular (tamanho fino igual à Imagem 2, apenas o texto branco) */}
        {!hasActiveFilter && !isAppInstalled && !installBannerDismissed && (
          <div
            ref={topInstallBannerRef}
            className="mb-3.5 flex items-center justify-between gap-2.5 rounded-2xl border border-primary/50 bg-gradient-to-r from-primary/20 via-[#1d160b] to-[#141008] px-3 py-2 shadow-lg"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="relative h-9 w-9 shrink-0">
                <img
                  src="/logo.png"
                  alt="App Adega da Vila"
                  className="h-9 w-9 rounded-full border border-primary/60 object-cover shadow-md"
                />
                <span className="absolute -right-0.5 -bottom-0.5 grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-black text-black shadow">
                  <Smartphone className="h-2.5 w-2.5" />
                </span>
              </div>
              <p className="min-w-0 flex-1 text-[11px] font-black leading-tight text-white sm:text-xs">
                📲 Baixe o App da Adega da Vila no celular!
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => void handleInstallAppClick()}
                className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-black shadow-md"
              >
                <Download className="h-3 w-3 shrink-0" />
                <span>Baixar App</span>
              </button>
              <button
                type="button"
                onClick={handleDismissInstallBanner}
                aria-label="Fechar aviso do app"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Visual Category Grid (2 horizontal rows with label INSIDE bottom, faithful to Image 1) */}
        {!hasActiveFilter && (
          <>
            <section className="mb-4">
              <div className="grid grid-flow-col grid-rows-2 auto-cols-[142px] gap-2.5 overflow-x-auto pb-1 scrollbar-none sm:auto-cols-[170px] sm:gap-3">
                {CATEGORIES.map((c) => {
                  const active = cat === c.id;
                  const isComboTile = c.id === "Combos";
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (c.id === "Todas") {
                          resetToHome();
                          scrollToCatalog();
                        } else {
                          setSearch("");
                          setCat(c.id);
                          if (c.id !== "Cervejas") setSelectedBrand(null);
                          scrollToCatalog();
                        }
                      }}
                      className={`group relative flex h-[112px] w-full flex-col justify-between overflow-hidden rounded-2xl text-center transition duration-200 active:scale-95 sm:h-[126px] ${
                        isComboTile ? "col-span-2" : ""
                      }`}
                    >
                      <div
                        className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl transition duration-200 ${active
                          ? "adega-gold-glow-card bg-[radial-gradient(circle_at_50%_42%,rgba(255,196,46,0.42),rgba(24,18,8,0.98)_76%)]"
                          : isComboTile
                            ? "adega-gold-glow-card group-hover:-translate-y-0.5"
                            : "adega-gold-glow-card-subtle group-hover:-translate-y-0.5 group-hover:border-amber-400/75"
                          }`}
                      >
                        {isComboTile ? (
                          <span className="absolute top-1.5 left-2 z-20 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#ffd84a] via-[#f7b618] to-[#e59c08] px-2 py-0.5 text-[9px] font-black tracking-wide text-[#140f03] uppercase shadow-md sm:text-[10px]">
                            <Crown className="h-2.5 w-2.5 shrink-0" />
                            COMBO VIP
                          </span>
                        ) : c.badge ? (
                          <span className="absolute top-1 right-1 z-20 rounded-full bg-[#E74C3C] px-1.5 py-0.5 text-[8.5px] font-black text-white shadow-md">
                            {c.badge}
                          </span>
                        ) : null}

                        {/* Product bottles showcase area (clean white studio interior with subtle gold divider) */}
                        <div
                          className={`relative flex flex-1 items-center justify-center overflow-hidden border-b border-amber-400/70 bg-gradient-to-b from-white to-[#f6f3ec] px-1.5 pt-1.5 pb-1 ${
                            isComboTile
                              ? "gap-3 pt-3.5 sm:gap-5"
                              : c.images.length >= 6
                                ? "-space-x-3.5 sm:-space-x-3"
                                : c.images.length >= 5
                                  ? "-space-x-2.5 sm:-space-x-2"
                                  : c.images.length >= 3
                                    ? "-space-x-2 sm:-space-x-1"
                                    : "gap-2"
                          }`}
                        >
                          {c.images.map((img, idx) => (
                            <img
                              key={idx}
                              src={img}
                              alt={c.label}
                              loading="eager"
                              className={`relative z-10 shrink-0 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.16)] transition duration-300 group-hover:scale-110 ${
                                isComboTile
                                  ? "h-[68px] w-[62px] sm:h-[82px] sm:w-[76px]"
                                  : c.images.length >= 6
                                    ? "h-[56px] w-[32px] sm:h-[68px] sm:w-[38px]"
                                    : c.images.length >= 5
                                      ? "h-[58px] w-[36px] sm:h-[70px] sm:w-[44px]"
                                      : c.images.length >= 3
                                        ? "h-[60px] w-[48px] sm:h-[72px] sm:w-[56px]"
                                        : "h-[66px] w-[58px] sm:h-[76px] sm:w-[66px]"
                              }`}
                            />
                          ))}
                        </div>

                        {/* Label bar INSIDE bottom of card (solid gold when active, sleek dark glass when inactive) */}
                        <div
                          className={`w-full px-1.5 py-1 text-center transition ${active
                            ? "bg-gradient-to-r from-[#ffd84a] via-[#f7b618] to-[#e59c08] text-[#140f03] shadow-[0_-4px_12px_rgba(247,182,24,0.45)]"
                            : isComboTile
                              ? "bg-gradient-to-t from-black/95 via-black/75 to-transparent text-amber-300"
                              : "bg-gradient-to-t from-black/90 via-black/65 to-transparent text-white group-hover:text-amber-300"
                            }`}
                        >
                          {isComboTile ? (
                            <span className="block text-[11px] font-black leading-tight tracking-tight sm:text-xs">
                              COMBOS • Brindar com Amigos
                            </span>
                          ) : (
                            <span className="block line-clamp-2 text-[10px] font-black leading-tight sm:text-[11px]">
                              {c.label}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Grandes Marcas (fiel à Imagem 1: ícone de fogo + Ver todas → + cards com borda dourada) */}
            <section className="mb-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-amber-500/25 to-orange-600/20 ring-1 ring-amber-400/40">
                    <Flame className="h-5 w-5 fill-amber-400 text-orange-500 drop-shadow-[0_0_10px_rgba(249,115,22,0.75)]" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-black leading-tight tracking-tight text-white sm:text-xl">
                      Cerveja Gelada
                    </h2>
                    <p className="text-[10px] font-extrabold tracking-widest text-amber-400 uppercase sm:text-[11px]">
                      Grandes Marcas
                    </p>
                  </div>
                </div>
                {selectedBrand ? (
                  <button
                    onClick={() => setSelectedBrand(null)}
                    className="adega-pill rounded-full px-3 py-1 text-xs font-bold text-amber-300"
                  >
                    Marca: {selectedBrand} ✕
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setSelectedBrand(null);
                      setCat("Cervejas");
                      scrollToCatalog();
                    }}
                    className="adega-pill rounded-full px-3 py-1 text-[11px] font-bold text-amber-200 transition hover:text-amber-300"
                  >
                    Ver todas →
                  </button>
                )}
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-1.5 scrollbar-none sm:gap-3">
                {/* First card in Grandes Marcas: VIP Combos (wider card showing COMBO + Brindar com Amigos) */}
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setSelectedBrand(null);
                    setCat("Combos");
                    scrollToCatalog();
                  }}
                  aria-label="Abrir Combos - Brindar com Amigos"
                  className="group flex shrink-0 flex-col items-center gap-1 transition active:scale-95"
                >
                  <div
                    className="adega-gold-glow-card relative flex h-20 w-36 flex-col items-center justify-center overflow-hidden rounded-2xl px-3 py-1.5 text-center transition duration-200 group-hover:-translate-y-0.5 group-hover:border-amber-300 sm:h-24 sm:w-44"
                  >
                    <div className="pointer-events-none absolute -top-4 h-12 w-24 rounded-full bg-amber-400/30 blur-lg" />
                    <div className="relative flex items-center gap-1.5">
                      <Crown className="h-4 w-4 shrink-0 text-amber-400 sm:h-5 sm:w-5" />
                      <span className="font-display text-sm font-black tracking-wide text-amber-300 uppercase drop-shadow sm:text-base">
                        COMBO
                      </span>
                    </div>
                    <span className="relative mt-0.5 text-[10px] font-extrabold leading-tight text-white sm:text-xs">
                      Brindar com Amigos
                    </span>
                    <span className="relative mt-0.5 text-[8.5px] font-bold tracking-wider text-amber-300/90 uppercase sm:text-[9.5px]">
                      Whisky • Gin • Vodka
                    </span>
                  </div>
                </button>

                {BRANDS.map((b) => {
                  const active = selectedBrand === b.id;
                  return (
                    <button
                      key={b.id}
                      onClick={() => {
                        const next = active ? null : b.id;
                        setSearch("");
                        setCat("Todas");
                        setSelectedBrand(next);
                        if (next) scrollToCatalog();
                      }}
                      aria-label={`Filtrar por ${b.name}`}
                      className="group flex shrink-0 flex-col items-center gap-1 transition active:scale-95"
                    >
                      <div
                        className={`h-20 w-20 overflow-hidden rounded-2xl border-2 shadow-[0_0_16px_-6px_rgba(245,185,45,0.42)] transition duration-200 sm:h-24 sm:w-24 ${active
                          ? "border-amber-400 ring-2 ring-amber-400/55"
                          : "border-amber-400/50 group-hover:-translate-y-0.5 group-hover:border-amber-400"
                          }`}
                      >
                        <img
                          src={b.image}
                          alt={b.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Filtered Horizontal Shelf (when a category, brand, or search is active) */}
        {(cat !== "Todas" || selectedBrand || search.trim()) && (() => {
          const activeBrandObj = selectedBrand
            ? BRANDS.find((b) => b.id === selectedBrand)
            : undefined;
          return (
            <section id="catalogo" className="mb-8 scroll-mt-44 md:scroll-mt-32">
              {activeBrandObj && (
                <div className="mb-4">
                  <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <button
                      onClick={() => {
                        resetToHome();
                        scrollToCatalog();
                      }}
                      className="hover:text-primary hover:underline"
                    >
                      Página Inicial
                    </button>
                    <span>›</span>
                    <span className="font-semibold text-foreground">{activeBrandObj.name}</span>
                  </div>
                  <h2 className="mb-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {activeBrandObj.name}
                  </h2>
                </div>
              )}

              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {!activeBrandObj && (
                    <h2 className="font-display text-base font-extrabold tracking-tight sm:text-lg">
                      {search.trim() ? `Busca: "${search}"` : cat}
                    </h2>
                  )}
                  <span className="tabular-price rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    {list.length} {list.length === 1 ? "produto" : "produtos"}
                  </span>
                </div>
                <button
                  onClick={() => {
                    resetToHome();
                    scrollToCatalog();
                  }}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-bold text-primary transition hover:border-primary/60 hover:bg-white/[0.08]"
                >
                  Limpar filtro ✕
                </button>
              </div>

              {list.length === 0 ? (
                <div className="adega-card rounded-3xl p-8 text-center">
                  <p className="text-sm font-semibold text-muted-foreground">
                    Nenhuma bebida encontrada com esses filtros.
                  </p>
                </div>
              ) : cat === "Combos" && !search.trim() ? (
                <div className="space-y-4">
                  {/* VIP Black & Gold Lounge Header */}
                  <div className="adega-card-vip relative overflow-hidden rounded-3xl p-4 sm:p-6">
                    <div className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-amber-500/20 blur-3xl" />
                    <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-[10px] font-black tracking-widest text-amber-300 uppercase">
                          <Crown className="h-3 w-3" /> Adega da Vila • Noite VIP
                        </span>
                        <h3 className="mt-2 bg-gradient-to-r from-amber-100 via-yellow-300 to-amber-500 bg-clip-text font-display text-xl font-black text-transparent sm:text-2xl">
                          Brindar com os Amigos
                        </h3>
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
                            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold transition ${comboTab === tab.id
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

                  {/* 2-Column VIP Black & Gold Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {list
                      .filter((p) => {
                        const lower = p.name.toLowerCase();
                        if (comboTab === "whisky") return /\bwhisky\b/.test(lower);
                        if (comboTab === "gin") return /\bgin\b/.test(lower);
                        if (comboTab === "vodka") return /\bvodka\b/.test(lower);
                        return true;
                      })
                      .map((p) => {
                        const qty = cart[p.id] ?? 0;
                        const ginList = p.ginFlavors ?? [];
                        const balyList = resolveProductBalyOptions(p);
                        const iceList = resolveProductIceOptions(p);
                        const iceCount = p.comboIceCount ?? 3;
                        return (
                          <div
                            key={`vip-${p.id}`}
                            className="adega-gold-glow-card group flex items-center gap-3 rounded-2xl p-3 transition hover:scale-[1.01]"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedProduct(p)}
                              className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5 ring-1 ring-amber-400/35"
                            >
                              <img
                                src={p.image}
                                alt={p.name}
                                className="h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)] transition duration-300 group-hover:scale-105"
                              />
                            </button>

                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(p)}
                                className="mt-0.5 block w-full break-words text-left font-display text-sm font-extrabold leading-snug text-amber-50 transition hover:text-amber-300"
                              >
                                {p.name}
                              </button>
                              {/* Miniaturas rápidas das imagens atuais de Gin, Energético e Gelo (igual ao /admin) */}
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
                                {qty > 0 ? (
                                  <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-1.5 py-1">
                                    <button
                                      type="button"
                                      onClick={() => change(p.id, -1)}
                                      className="grid h-6 w-6 place-items-center rounded-lg bg-black/60 text-xs font-bold text-amber-200"
                                    >
                                      −
                                    </button>
                                    <span className="tabular-price text-xs font-black text-amber-300">{qty}</span>
                                    <button
                                      type="button"
                                      onClick={() => change(p.id, 1)}
                                      className="grid h-6 w-6 place-items-center rounded-lg bg-amber-400 text-xs font-black text-black"
                                    >
                                      +
                                    </button>
                                  </div>
                                ) : p.cat !== "Copão de 10" ? (
                                  <button
                                    type="button"
                                    onClick={() => change(p.id, 1)}
                                    className="rounded-xl border border-amber-500/35 bg-black/50 px-2.5 py-1.5 text-left transition hover:border-amber-400"
                                  >
                                    <span className="block text-[9px] font-bold text-amber-200/70 uppercase">
                                      Só Garrafa
                                    </span>
                                    <span className="tabular-price text-xs font-black text-amber-100">
                                      {brl(p.price)}
                                    </span>
                                  </button>
                                ) : null}

                                {p.comboPrice != null && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedProduct(p)}
                                    className="adega-btn-primary flex-1 rounded-xl px-3 py-1.5 text-left"
                                  >
                                    <span className="block text-[9px] font-black uppercase">
                                      {p.comboLabel ?? "Combo"} •{" "}
                                      {p.comboBalyOptions?.length || p.comboBalyFlavors?.length
                                        ? `1 Baly + ${p.comboIceCount ?? 3} Gelos`
                                        : `4 Red Bull + ${p.comboIceCount ?? 3} Gelos`}
                                    </span>
                                    <span className="tabular-price text-xs font-black">
                                      {brl(p.comboPrice)} →
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <HorizontalShelf
                    title={activeBrandObj ? `Produtos ${activeBrandObj.name}` : "Resultados para você"}
                    products={list}
                    cart={cart}
                    onChange={change}
                    onSelect={setSelectedProduct}
                  />
                </div>
              )}
            </section>
          );
        })()}

        {/* Horizontal Category Carousels (only when no filter is active) */}
        {!hasActiveFilter && (
          <div id="catalogo" className="space-y-5 scroll-mt-44 md:scroll-mt-32">
            {orderedSections.map((sec) => {
              const secItems = dedupedSectionProducts[sec.id] ?? [];
              if (sec.id === "combos" && secItems.length > 0) {
                return (
                  <section
                    key={sec.id}
                    className="adega-card-vip rounded-3xl p-4 sm:p-5"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="grid h-6 w-6 place-items-center rounded-lg bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/30">
                          <Crown className="h-3.5 w-3.5" />
                        </span>
                        <h2 className="bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 bg-clip-text font-display text-xs font-black tracking-widest text-transparent uppercase sm:text-sm">
                          {sec.title}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleViewAllSection("Combos")}
                        className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 transition hover:bg-amber-500/20"
                      >
                        Ver Cardápio VIP →
                      </button>
                    </div>
                    <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                      {secItems.map((p) => (
                        <div
                          key={`home-vip-${p.id}`}
                          className="adega-gold-glow-card-subtle adega-card-hover flex w-[158px] shrink-0 flex-col rounded-2xl p-2.5 sm:w-[174px]"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(p)}
                            className="mb-2 h-24 w-full overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5 ring-1 ring-amber-400/30"
                          >
                            <img
                              src={p.image}
                              alt={p.name}
                              className="h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)]"
                            />
                          </button>
                          <p className="min-h-[2rem] break-words text-xs font-bold leading-snug text-amber-50">
                            {p.name}
                          </p>
                          <p className="tabular-price mt-1 text-[11px] font-semibold text-amber-200/80">
                            Garrafa {brl(p.price)}
                          </p>
                          {p.comboPrice != null ? (
                            <button
                              type="button"
                              onClick={() => setSelectedProduct(p)}
                              className="adega-btn-primary tabular-price mt-1.5 w-full rounded-xl py-1.5 text-[11px] font-black"
                            >
                              Combo {brl(p.comboPrice)}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => change(p.id, 1)}
                              className="tabular-price mt-1.5 w-full rounded-xl border border-amber-500/40 bg-black/50 py-1.5 text-[11px] font-extrabold text-amber-200 transition hover:border-amber-400"
                            >
                              + Garrafa {brl(p.price)}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }
              return (
                <HorizontalShelf
                  key={sec.id}
                  title={sec.title}
                  catId={sec.catId}
                  products={secItems}
                  cart={cart}
                  onChange={change}
                  onSelect={setSelectedProduct}
                  onViewAllCat={handleViewAllSection}
                />
              );
            })}
          </div>
        )}
      </main>

      {/* Product Detail Quick-View Modal with Horizontal Related Carousel */}
      {activeSelectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => closeOverlay(() => setSelectedProduct(null))}
        >
          <div
            className="adega-card-premium max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl px-5 pb-5 sm:rounded-3xl sm:px-6 sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 mb-4 flex items-center justify-between gap-3 border-b border-white/[0.08] bg-card/90 pt-4 pb-3 backdrop-blur-xl sm:pt-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => closeOverlay(() => setSelectedProduct(null))}
                  aria-label="Voltar"
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-bold text-foreground transition hover:border-primary/60 hover:bg-white/[0.09]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Voltar</span>
                </button>
                <span className="rounded-full border border-primary/35 bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
                  {activeSelectedProduct.cat}
                </span>
              </div>
              <button
                type="button"
                onClick={() => closeOverlay(() => setSelectedProduct(null))}
                aria-label="Fechar"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-foreground shadow-sm transition hover:border-white/20 hover:bg-white/[0.12]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-row items-center gap-3.5 sm:gap-5">
              <div
                className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-b from-white to-[#f6f3ec] shadow-[0_0_24px_-8px_rgba(245,185,45,0.4)] sm:w-44"
              >
                {activeSelectedProduct.comboPrice != null ? (
                  <img
                    src={activeSelectedProduct.image}
                    alt={activeSelectedProduct.name}
                    className="h-full w-full object-contain p-1.5 drop-shadow-[0_6px_12px_rgba(0,0,0,0.14)] sm:p-2"
                  />
                ) : (
                  <CleanProductImage
                    src={activeSelectedProduct.image}
                    alt={activeSelectedProduct.name}
                    maxDim={1000}
                    loading="eager"
                    className="h-full w-full object-contain p-1.5 drop-shadow-[0_6px_12px_rgba(0,0,0,0.14)] sm:p-2"
                  />
                )}
                {activeSelectedProduct.discountPct && (
                  <span className="tabular-price absolute top-1.5 left-1.5 rounded-md bg-[#E74C3C] px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow sm:top-2 sm:left-2 sm:px-2 sm:text-xs">
                    -{activeSelectedProduct.discountPct}%
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-extrabold leading-tight tracking-tight sm:text-xl">
                  {activeSelectedProduct.name}
                </h3>
                <p className="mt-1 break-words text-[11px] leading-snug text-muted-foreground sm:text-sm">
                  {activeSelectedProduct.desc} · {activeSelectedProduct.temp}
                </p>

                <div className="mt-2 flex flex-wrap items-baseline gap-2 sm:mt-3">
                  <span className="tabular-price font-display text-xl font-extrabold text-primary sm:text-2xl">
                    {brl(
                      activeSelectedProduct.comboPrice != null && purchaseMode === "combo"
                        ? activeSelectedProduct.comboPrice
                        : activeSelectedProduct.price *
                            Math.max(
                              1,
                              (cart[activeSelectedProduct.id] ?? 0) > 0
                                ? cart[activeSelectedProduct.id]!
                                : modalDraftQty,
                            ),
                    )}
                  </span>
                  {activeSelectedProduct.originalPrice &&
                    activeSelectedProduct.originalPrice > activeSelectedProduct.price &&
                    purchaseMode === "bottle" && (
                    <span className="tabular-price text-xs text-muted-foreground line-through sm:text-sm">
                      {brl(
                        activeSelectedProduct.originalPrice *
                          Math.max(
                            1,
                            (cart[activeSelectedProduct.id] ?? 0) > 0
                              ? cart[activeSelectedProduct.id]!
                              : modalDraftQty,
                          ),
                      )}
                    </span>
                  )}
                </div>

                {activeSelectedProduct.comboPrice != null && activeSelectedProduct.cat !== "Copão de 10" && (
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPurchaseMode("bottle");
                        if (modalDraftQty < 1) setModalDraftQty(1);
                      }}
                      className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold transition ${purchaseMode === "bottle"
                        ? "border-primary bg-primary/15 text-primary shadow-sm"
                        : "border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground"
                        }`}
                    >
                      <span className="block">Só a Garrafa</span>
                      <span className="tabular-price text-xs font-extrabold">{brl(activeSelectedProduct.price)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPurchaseMode("combo")}
                      className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold transition ${purchaseMode === "combo"
                        ? "border-primary bg-primary/15 text-primary shadow-sm"
                        : "border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground"
                        }`}
                    >
                      <span className="block">{activeSelectedProduct.comboLabel ?? "Combo"}</span>
                      <span className="tabular-price text-xs font-extrabold">
                        {brl(activeSelectedProduct.comboPrice)}
                      </span>
                    </button>
                  </div>
                )}

                {activeSelectedProduct.comboPrice != null && (purchaseMode === "combo" || activeSelectedProduct.cat === "Copão de 10") && (
                  <p className="mt-2.5 text-[11px] font-semibold text-primary">
                    {activeSelectedProduct.cat === "Copão de 10"
                      ? "Personalize os sabores do seu Copão de 10 abaixo ↓"
                      : "Personalize os sabores do seu combo abaixo ↓"}
                  </p>
                )}
                {(activeSelectedProduct.comboPrice == null ||
                  (purchaseMode !== "combo" && activeSelectedProduct.cat !== "Copão de 10") ||
                  activeSelectedProduct.cat === "Copão de 10") && (
                  <div className="mt-2.5 sm:mt-3.5">
                    {(() => {
                      const inCartQty = cart[activeSelectedProduct.id] ?? 0;
                      const displayQty = inCartQty > 0 ? inCartQty : Math.max(1, modalDraftQty);
                      return (
                        <div className="flex flex-col items-start gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex items-center gap-3 rounded-xl border border-primary/45 bg-primary/10 p-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (inCartQty > 1) {
                                    change(activeSelectedProduct.id, -1);
                                    setModalDraftQty(inCartQty - 1);
                                  } else if (inCartQty === 1) {
                                    setQty(activeSelectedProduct.id, 0);
                                    setModalDraftQty(1);
                                  } else if (modalDraftQty > 1) {
                                    setModalDraftQty(modalDraftQty - 1);
                                  }
                                }}
                                disabled={inCartQty === 0 && displayQty <= 1}
                                aria-label="Diminuir quantidade"
                                className="grid h-8 w-8 place-items-center rounded-lg bg-secondary font-bold text-foreground transition active:scale-95 disabled:opacity-40"
                              >
                                −
                              </button>
                              <span className="tabular-price min-w-5 text-center text-sm font-black text-primary">
                                {displayQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = displayQty + 1;
                                  setModalDraftQty(next);
                                  setQty(activeSelectedProduct.id, next);
                                }}
                                aria-label="Aumentar quantidade"
                                className="adega-btn-primary grid h-8 w-8 place-items-center rounded-lg font-black"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {activeSelectedProduct.cat !== "Packs" &&
                            activeSelectedProduct.cat !== "Combos" &&
                            activeSelectedProduct.cat !== "Copão de 10" && (() => {
                            const isPack6 = displayQty === 6 && inCartQty === 6;
                            const isPack12 = displayQty === 12 && inCartQty === 12;
                            return (
                              <div className="flex w-full flex-col gap-1.5">
                                <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                  Escolha pack / fardo fechado:
                                </span>
                                <div className="grid grid-cols-2 gap-1.5 sm:w-auto sm:min-w-[240px]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModalDraftQty(6);
                                      setQty(activeSelectedProduct.id, 6);
                                    }}
                                    className={`flex flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition active:scale-95 ${
                                      isPack6
                                        ? "border-primary bg-primary/20 shadow-[0_0_0_1px_rgba(245,158,11,0.4)]"
                                        : "border-primary/30 bg-white/[0.03] hover:border-primary/70 hover:bg-primary/10"
                                    }`}
                                  >
                                    <span className="flex w-full items-center justify-between text-[10px] font-black text-primary">
                                      <span>Pack (6 un)</span>
                                      {isPack6 && <Check className="h-3 w-3" />}
                                    </span>
                                    <span className="tabular-price text-[11px] font-extrabold text-foreground">
                                      {brl(activeSelectedProduct.price * 6)}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModalDraftQty(12);
                                      setQty(activeSelectedProduct.id, 12);
                                    }}
                                    className={`flex flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition active:scale-95 ${
                                      isPack12
                                        ? "border-amber-400 bg-amber-500/20 shadow-[0_0_0_1px_rgba(251,191,36,0.4)]"
                                        : "border-amber-500/35 bg-white/[0.03] hover:border-amber-400 hover:bg-amber-500/10"
                                    }`}
                                  >
                                    <span className="flex w-full items-center justify-between text-[10px] font-black text-amber-300">
                                      <span>Fardo (12 un)</span>
                                      {isPack12 && <Check className="h-3 w-3" />}
                                    </span>
                                    <span className="tabular-price text-[11px] font-extrabold text-foreground">
                                      {brl(activeSelectedProduct.price * 12)}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            );
                          })()}

                          <button
                            type="button"
                            onClick={() => {
                              if ((cart[activeSelectedProduct.id] ?? 0) === 0) {
                                setQty(activeSelectedProduct.id, Math.max(1, modalDraftQty));
                              }
                              setSelectedProduct(null);
                              setCartOpen(true);
                            }}
                            className="adega-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black sm:w-auto sm:px-5 sm:text-sm"
                          >
                            <ShoppingBag className="h-4 w-4" />
                            <span>
                              {inCartQty > 0 ? "Ir para a sacola" : "Adicionar e ir para a sacola"}
                            </span>
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>

            {activeSelectedProduct.comboPrice != null && purchaseMode === "combo" ? (
              <ComboCustomizerSection
                product={activeSelectedProduct}
                iceFlavors={iceFlavors}
                setIceFlavors={setIceFlavors}
                balyFlavor={balyFlavor}
                setBalyFlavor={setBalyFlavor}
                ginFlavor={ginFlavor}
                setGinFlavor={setGinFlavor}
                onConfirmCombo={(details) => {
                  addComboToCart(activeSelectedProduct, details);
                  closeOverlay(() => setSelectedProduct(null));
                }}
              />
            ) : null}

            {/* Horizontal Related Products inside modal */}
            <div className="mt-4 border-t border-white/[0.08] pt-3.5 sm:mt-5 sm:pt-4">
              <HorizontalShelf
                title="Outras bebidas e packs para você"
                products={getRelatedProductsForModal(activeSelectedProduct, catalogProducts, 10)}
                cart={cart}
                onChange={change}
                onSelect={setSelectedProduct}
              />
            </div>
          </div>
        </div>
      )}

      {/* Store Footer (somente na tela inicial, oculto ao buscar ou clicar em categorias/marcas) */}
      {!hasActiveFilter && (
      <footer className="mx-auto mt-10 max-w-6xl border-t border-white/[0.08] px-4 py-8 text-xs text-muted-foreground sm:px-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Dados da Loja & Contato */}
          <div className="adega-card flex flex-col gap-3 rounded-2xl p-5 text-center">
            <div className="flex items-center justify-center gap-2 text-sm font-black text-foreground">
              <Store className="h-4 w-4 text-primary" />
              <span>Dados da Loja &amp; Contato</span>
            </div>
            <div className="space-y-2.5">
              <div>
                <p className="text-[11px] text-muted-foreground">Nome Fantasia</p>
                <p className="font-bold text-foreground">Adega da Vila • Bebidas</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">CNPJ Oficial</p>
                <p className="tabular-price font-mono text-sm font-black text-foreground">
                  68.184.839/0001-60
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Endereço Físico</p>
                <a
                  href={ADEGA_MAPS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-foreground transition hover:text-primary hover:underline"
                >
                  {ADEGA_ADDRESS_LABEL}
                </a>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">WhatsApp de Atendimento</p>
                <p className="font-bold text-foreground">(19) 98914-1718</p>
              </div>
            </div>
          </div>

          {/* Card 2: Atendimento & Entrega */}
          <div className="adega-card flex flex-col justify-between gap-4 rounded-2xl p-5 text-center">
            <div className="space-y-2.5">
              <div className="flex items-center justify-center gap-2 text-sm font-black text-foreground">
                <Bike className="h-4 w-4 text-primary" />
                <span>Atendimento &amp; Entrega</span>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">SAC / Pedidos &amp; Suporte</p>
                <p className="text-sm font-black text-foreground">(19) 98914-1718</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Entrega Expressa</p>
                <p className="font-bold text-foreground">
                  Receba trincando em Hortolândia/SP ({selectedZone.tempoMin})
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Horário de Funcionamento</p>
                <div className="mt-1 space-y-0.5 text-xs font-bold text-foreground">
                  <p>Seg, Qua e Qui: 12:00 às 00:00</p>
                  <p>Terça-feira: Fechado</p>
                  <p>Sex e Sáb: 12:00 às 02:00</p>
                  <p>Domingo: 12:00 às 20:00</p>
                </div>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Venda Responsável</p>
                <p className="font-bold text-foreground">
                  Venda proibida para menores de 18 anos (+18)
                </p>
              </div>
            </div>
            <a
              href="https://wa.me/5519989141718?text=Ol%C3%A1%2C%20vim%20pelo%20site%20da%20Adega%20da%20Vila%20e%20gostaria%20de%20atendimento!"
              target="_blank"
              rel="noreferrer"
              className="mx-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-black text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]"
            >
              <svg viewBox="0 0 32 32" aria-hidden="true" className="h-5 w-5 shrink-0 fill-white">
                <path d="M16.004 3C8.836 3 3 8.834 3 16c0 2.297.601 4.541 1.744 6.519L3 29l6.652-1.744A12.94 12.94 0 0 0 16.004 29C23.17 29 29 23.166 29 16S23.17 3 16.004 3zm0 23.77c-1.947 0-3.854-.522-5.515-1.509l-.395-.235-3.949 1.036 1.055-3.85-.257-.406A10.72 10.72 0 0 1 5.23 16c0-5.942 4.833-10.774 10.774-10.774 5.941 0 10.77 4.832 10.77 10.774 0 5.942-4.829 10.77-10.77 10.77zm5.908-8.067c-.324-.162-1.915-.945-2.212-1.053-.297-.108-.513-.162-.729.162s-.837 1.053-1.026 1.269c-.189.216-.378.243-.702.081-.324-.162-1.368-.504-2.606-1.608-.963-.859-1.613-1.92-1.802-2.244-.189-.324-.02-.499.142-.66.146-.145.324-.378.486-.567.162-.189.216-.324.324-.54.108-.216.054-.405-.027-.567-.081-.162-.729-1.755-.999-2.403-.263-.63-.53-.545-.729-.555-.189-.009-.405-.011-.621-.011s-.567.081-.864.405c-.297.324-1.134 1.107-1.134 2.7s1.161 3.132 1.323 3.348c.162.216 2.285 3.488 5.535 4.892.773.334 1.377.533 1.848.682.776.247 1.483.212 2.041.129.622-.093 1.915-.783 2.185-1.539.27-.756.27-1.404.189-1.539-.081-.135-.297-.216-.621-.378z" />
              </svg>
              <span>Falar no WhatsApp (19) 98914-1718</span>
            </a>
          </div>

          {/* Card 3: Pagamento & Segurança */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setLegalModal("pagamento")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setLegalModal("pagamento");
              }
            }}
            className="adega-card adega-card-hover flex cursor-pointer flex-col justify-between gap-4 rounded-2xl p-5 text-center transition hover:border-primary/60"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-center gap-2 text-sm font-black text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>Pagamento &amp; Segurança</span>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Pagamento Online via Pix</p>
                <p className="font-bold text-emerald-400">
                  Confirmação automática via Mercado Pago
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Pagar na Entrega</p>
                <p className="font-bold text-foreground">
                  Maquininha (Crédito, Débito ou Pix) ou Dinheiro
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Segurança &amp; Privacidade</p>
                <p className="font-bold text-foreground">
                  Ambiente 100% Seguro (SSL / HTTPS) • Proteção LGPD
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-400">
                <Lock className="h-3 w-3" />
                SSL Seguro
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-foreground">
                <ShieldCheck className="h-3 w-3 text-primary" />
                CNPJ Ativo
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-foreground">
                +18 Responsável
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.06] pt-4">
          <button
            type="button"
            onClick={() => setLegalModal("termos")}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-bold text-foreground/90 transition hover:border-primary/60 hover:text-primary"
          >
            Termos de Uso
          </button>
          <button
            type="button"
            onClick={() => setLegalModal("privacidade")}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-bold text-foreground/90 transition hover:border-primary/60 hover:text-primary"
          >
            Política de Privacidade
          </button>
          <button
            type="button"
            onClick={() => setLegalModal("reembolso")}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-bold text-foreground/90 transition hover:border-primary/60 hover:text-primary"
          >
            Política de Trocas e Reembolso
          </button>
          <button
            type="button"
            onClick={() => setLegalModal("pagamento")}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-bold text-foreground/90 transition hover:border-primary/60 hover:text-primary"
          >
            Pagamento &amp; Segurança
          </button>
        </div>

        <div className="mt-4 flex flex-col items-start justify-between gap-4 border-t border-white/[0.06] pt-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0">
              <div className="absolute -inset-0.5 rounded-full bg-primary/30 blur-sm" />
              <img
                src="/logo.png"
                alt="Adega da Vila"
                className="relative h-10 w-10 shrink-0 rounded-full border border-primary/50 object-cover shadow-md"
              />
            </div>
            <div>
              <p className="font-display font-bold text-foreground">
                Adega da Vila • Comércio Varejista de Bebidas
              </p>
              <a
                href={ADEGA_MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="block transition hover:text-primary hover:underline"
              >
                {ADEGA_ADDRESS_LABEL}
              </a>
            </div>
          </div>
          <a
            href="https://instagram.com/adegadavila19"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 font-bold text-primary transition hover:border-primary/60 hover:bg-white/[0.08]"
          >
            @adegadavila19
          </a>
        </div>
      </footer>
      )}

      {/* Floating Cart Bar (Desktop & Mobile above bottom nav) */}
      {count > 0 && !cartOpen && (
        <button
          onClick={() => setCartOpen(true)}
          className="adega-btn-primary tabular-price fixed inset-x-4 bottom-20 z-20 mx-auto flex max-w-md items-center justify-between rounded-full px-5 py-3.5 text-sm font-extrabold md:bottom-6"
        >
          <span>
            Ver sacola ({count} {count === 1 ? "item" : "itens"})
          </span>
          <span>{brl(subtotal)}</span>
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="adega-glass-bar fixed inset-x-0 bottom-0 z-30 md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          <button
            onClick={() => {
              resetToHome();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-primary"
          >
            <Home className="h-5 w-5" />
            <span>Início</span>
          </button>

          <button
            onClick={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });
              setTimeout(() => searchInputRef.current?.focus(), 200);
            }}
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-muted-foreground transition hover:text-foreground"
          >
            <Search className="h-5 w-5" />
            <span>Buscar</span>
          </button>

          <button
            onClick={() => setOrdersOpen(true)}
            className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-muted-foreground transition hover:text-foreground"
          >
            <div className="relative">
              <ReceiptText className="h-5 w-5" />
              {activeOrders.length > 0 && (
                <span className="tabular-price absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-emerald-500 px-1 text-[10px] font-extrabold text-black shadow-sm">
                  {activeOrders.length}
                </span>
              )}
            </div>
            <span>Pedidos</span>
          </button>

          <button
            onClick={() => setCartOpen(true)}
            className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-muted-foreground transition hover:text-primary"
          >
            <div className="relative">
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span className="tabular-price absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-extrabold text-primary-foreground shadow-sm">
                  {count}
                </span>
              )}
            </div>
            <span>Sacola</span>
          </button>
        </div>
      </nav>

      {/* Compact Slim Live Tracking Bar (never covers products) */}
      {!cartOpen && !ordersOpen && !addressModalOpen && !confirmedOrder && !trackingSheetOpen && trackingOrder && (
        <button
          type="button"
          onClick={() => {
            setCancelledTrackingOrderId(null);
            setConfirmTrackingCancel(false);
            setTrackingSheetOpen(true);
          }}
          className={`adega-card-premium fixed right-3 left-3 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border-emerald-500/45 px-3.5 py-2.5 text-left backdrop-blur-xl transition hover:border-emerald-400 active:scale-[0.99] md:right-auto md:bottom-6 md:left-6 md:w-[390px] ${count > 0 ? "bottom-[136px]" : "bottom-[70px]"
            }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${trackingOrder.status === "PENDENTE" || trackingOrder.status === "PREPARANDO"
                  ? "bg-amber-400"
                  : "bg-emerald-400"
                  }`}
              />
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${trackingOrder.status === "PENDENTE" || trackingOrder.status === "PREPARANDO"
                  ? "bg-amber-400"
                  : "bg-emerald-400"
                  }`}
              />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-black text-foreground">
                  {isTrackingArrivingClose
                    ? "🛵 Motoboy chegando perto!"
                    : trackingOrder.status === "EM_ROTA" || trackingOrder.status === "PROXIMO_500M"
                      ? "🛵 Motoboy em rota"
                      : trackingOrder.status === "PREPARANDO"
                        ? "✅ Pedido separado e liberado!"
                        : "🍺 Separando seu pedido"}
                </span>
                <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                  {trackingOrder.codigo || `#${trackingOrder.id.slice(-4).toUpperCase()}`}
                </span>
              </div>
              <p className="tabular-price truncate text-[11px] font-semibold text-emerald-300">
                {trackingStopIdx >= 0
                  ? `Entrega ${trackingStopIdx + 1} de ${activeRouteOrders.length}${trackingDriverLive
                    ? ` • ~${trackingDriverLive.etaMin} min (${trackingDriverLive.distMeters < 1000
                      ? `${Math.round(trackingDriverLive.distMeters)} m`
                      : `${(trackingDriverLive.distMeters / 1000).toFixed(1).replace(".", ",")} km`
                    })`
                    : ""
                  }`
                  : "Toque para acompanhar seu pedido"}
              </p>
            </div>
          </div>

          <span className="adega-btn-emerald inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black">
            <Navigation className="h-3 w-3" />
            <span>Ver mapa</span>
          </span>
        </button>
      )}

      {/* Full-Screen Modern Uber/iFood Live Delivery Screen */}
      {trackingSheetOpen && (trackingOrder || cancelledTrackingOrder) && (
        <div
          className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/85 backdrop-blur-md sm:items-center sm:p-5"
          onClick={() => {
            setTrackingSheetOpen(false);
            setConfirmTrackingCancel(false);
            setCancelledTrackingOrderId(null);
          }}
        >
          {cancelledTrackingOrder ? (
            /* Tela moderna de confirmação de cancelamento + estorno na hora (PIX / Débito / Crédito) */
            <div
              className="adega-card-premium flex h-[100dvh] w-full flex-col justify-between overflow-y-auto p-6 text-foreground sm:h-auto sm:max-h-[90dvh] sm:max-w-lg sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-destructive/15 text-destructive ring-1 ring-destructive/30">
                    <XCircle className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-black tracking-tight">Pedido cancelado</h2>
                    <p className="font-mono text-xs font-bold text-primary">
                      {cancelledTrackingOrder.codigo}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTrackingSheetOpen(false);
                    setConfirmTrackingCancel(false);
                    setCancelledTrackingOrderId(null);
                  }}
                  aria-label="Fechar"
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="my-6 space-y-4">
                {cancelledTrackingOrder.metodoPgto === "PIX" ||
                  cancelledTrackingOrder.metodoPgto === "CARTAO_CREDITO" ||
                  cancelledTrackingOrder.metodoPgto === "CARTAO_DEBITO" ? (
                  <div
                    className={`rounded-3xl border p-5 text-center space-y-3 ${cancelledTrackingOrder.pagamento?.status === "ESTORNADO"
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : cancelledTrackingOrder.pagamento?.status === "FALHA_ESTORNO"
                        ? "border-destructive/40 bg-destructive/10"
                        : cancelledTrackingOrder.pagamento?.status === "NAO_APLICAVEL"
                          ? "border-white/10 bg-white/5"
                          : "border-amber-500/35 bg-amber-500/10"
                      }`}
                  >
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-black/30">
                      {cancelledTrackingOrder.pagamento?.status === "ESTORNADO" ? (
                        <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                      ) : cancelledTrackingOrder.pagamento?.status === "FALHA_ESTORNO" ? (
                        <XCircle className="h-8 w-8 text-destructive" />
                      ) : cancelledTrackingOrder.pagamento?.status === "NAO_APLICAVEL" ? (
                        <ShieldCheck className="h-8 w-8 text-muted-foreground" />
                      ) : (
                        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
                      )}
                    </div>
                    <p className="text-base font-black text-foreground">
                      {cancelledTrackingOrder.pagamento?.status === "ESTORNADO"
                        ? getRefundCustomerGuidance(cancelledTrackingOrder.metodoPgto).completedTitle
                        : cancelledTrackingOrder.pagamento?.status === "FALHA_ESTORNO"
                          ? "Não foi possível concluir o estorno automático"
                          : cancelledTrackingOrder.pagamento?.status === "NAO_APLICAVEL"
                            ? "Cancelado sem cobrança"
                            : getRefundCustomerGuidance(cancelledTrackingOrder.metodoPgto).inProgressTitle}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {cancelledTrackingOrder.pagamento?.status === "ESTORNADO"
                        ? getRefundCustomerGuidance(cancelledTrackingOrder.metodoPgto).completedTimeline
                        : cancelledTrackingOrder.pagamento?.status === "FALHA_ESTORNO"
                          ? cancelledTrackingOrder.pagamento.refundError ||
                          "Toque abaixo para tentar estornar novamente."
                          : cancelledTrackingOrder.pagamento?.status === "NAO_APLICAVEL"
                            ? cancelledTrackingOrder.pagamento?.refundMessage ||
                            "Nenhuma cobrança foi realizada."
                            : getRefundCustomerGuidance(cancelledTrackingOrder.metodoPgto).inProgressSubtitle}
                    </p>
                    {cancelledTrackingOrder.pagamento?.refundId && (
                      <p className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-300">
                        Protocolo estorno MP: #{cancelledTrackingOrder.pagamento.refundId}
                      </p>
                    )}
                    {cancelledTrackingOrder.pagamento?.status === "FALHA_ESTORNO" &&
                      cancelledTrackingOrder.pagamento.externalPaymentId && (
                        <button
                          type="button"
                          onClick={() =>
                            retryOrderRefund(cancelledTrackingOrder.id, {
                              reason: "Nova tentativa de estorno pelo cliente",
                              cancelledBy: "CLIENTE",
                            })
                          }
                          className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-black text-primary-foreground shadow"
                        >
                          Tentar estornar novamente
                        </button>
                      )}
                  </div>
                ) : (
                  <div className="rounded-3xl border border-white/10 bg-white/5 p-5 text-center">
                    <p className="text-sm font-bold text-foreground">
                      Pedido cancelado com sucesso (sem cobrança online).
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTrackingSheetOpen(false);
                    setCancelledTrackingOrderId(null);
                    setOrdersOpen(true);
                  }}
                  className="adega-btn-primary w-full rounded-2xl py-3.5 text-sm font-black"
                >
                  Ver em Meus Pedidos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrackingSheetOpen(false);
                    setCancelledTrackingOrderId(null);
                  }}
                  className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 text-xs font-bold text-muted-foreground hover:text-foreground"
                >
                  Voltar para a Loja
                </button>
              </div>
            </div>
          ) : trackingOrder ? (
            <div
              className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#110f0d] text-foreground shadow-2xl sm:h-[92dvh] sm:max-w-4xl sm:rounded-3xl sm:border sm:border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              {/* HERO FULL-BLEED DARK NIGHT MAP AREA */}
              <div className="relative h-[50dvh] min-h-[290px] w-full shrink-0 sm:h-[54%]">
                <MapErrorBoundary key={trackingOrder.id}>
                  <Suspense
                    fallback={
                      <div className="flex h-full w-full items-center justify-center bg-[#0b0f17] text-xs text-muted-foreground">
                        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-400" />
                        Carregando mapa noturno ao vivo...
                      </div>
                    }
                  >
                    <LiveDeliveryMap
                      key={trackingOrder.id}
                      driverLat={trackingDriverLive.lat}
                      driverLng={trackingDriverLive.lng}
                      destLat={trackingOrder.cliente.lat}
                      destLng={trackingOrder.cliente.lng}
                      driverName={trackingOrder.entregador?.nome || "Motoboy Adega da Vila"}
                      destAddress={trackingOrder.cliente.endereco}
                      heightClassName="h-full w-full"
                      isDriverAtStore={!trackingDriverLive.isLive || trackingDriverLive.isAtStore}
                      borderless
                    />
                  </Suspense>
                </MapErrorBoundary>

                {/* Top Floating Glassmorphic Header Over Map */}
                <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex items-start justify-between gap-2 bg-gradient-to-b from-black/80 via-black/45 to-transparent p-3.5 sm:p-4">
                  <div className="pointer-events-auto flex min-w-0 items-center gap-2.5 rounded-2xl border border-white/15 bg-black/70 px-3.5 py-2 shadow-xl backdrop-blur-xl">
                    <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-black tracking-tight text-white sm:text-sm">
                          {isTrackingArrivingClose
                            ? "Motoboy chegando perto!"
                            : trackingOrder.status === "EM_ROTA" || trackingOrder.status === "PROXIMO_500M"
                              ? trackingDriverLive.isLive && trackingDriverLive.isAtStore
                                ? "Motoboy na Adega • Saindo"
                                : "Motoboy a caminho"
                              : trackingOrder.status === "PREPARANDO"
                                ? "Separado • Saindo da Adega"
                                : "Separando suas geladas na Adega"}
                        </span>
                        <span className="shrink-0 rounded-md bg-primary/25 px-1.5 py-0.5 font-mono text-[10px] font-black text-primary ring-1 ring-primary/40">
                          {trackingOrder.codigo || `#${trackingOrder.id.slice(-5).toUpperCase()}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                    {activeOrders.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setTrackingSheetOpen(false);
                          setConfirmTrackingCancel(false);
                          setOrdersOpen(true);
                        }}
                        className="rounded-xl border border-white/15 bg-black/75 px-3 py-2 text-[11px] font-extrabold text-white shadow-lg backdrop-blur-xl transition hover:border-primary"
                      >
                        {activeOrders.length} pedidos
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setTrackingSheetOpen(false);
                        setConfirmTrackingCancel(false);
                      }}
                      aria-label="Fechar acompanhamento"
                      className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-black/75 text-white shadow-lg backdrop-blur-xl transition hover:bg-black active:scale-95"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Seamless bottom gradient into luxury sheet */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[390] h-10 bg-gradient-to-t from-[#110f0d] to-transparent" />
              </div>

              {/* MODERN LUXURY BOTTOM PANEL */}
              <div className="flex-1 overflow-y-auto px-4 pt-3 pb-5 sm:px-6 sm:pb-6">
                <div className="mx-auto max-w-3xl space-y-4">
                  {/* Hero ETA + Distance + Queue Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/15 via-emerald-950/25 to-white/[0.03] px-4 py-3.5 shadow-lg">
                    <div className="flex items-center gap-3.5">
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40">
                        <Bike className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-[10px] font-extrabold tracking-widest text-emerald-300/85 uppercase">
                          Previsão de chegada
                        </p>
                        <div className="flex items-baseline gap-2">
                          <span className="tabular-price font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                            ~{trackingDriverLive.etaMin} min
                          </span>
                          <span className="tabular-price rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
                            {trackingDriverLive.distMeters < 1000
                              ? `${Math.round(trackingDriverLive.distMeters)} m`
                              : `${(trackingDriverLive.distMeters / 1000).toFixed(1).replace(".", ",")} km`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black ${trackingDriverLive.isLive
                          ? "bg-emerald-500 text-black"
                          : "border border-amber-400/40 bg-amber-500/15 text-amber-300"
                          }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${trackingDriverLive.isLive ? "bg-black animate-ping" : "bg-amber-400"
                            }`}
                        />
                        {trackingDriverLive.isLive
                          ? trackingDriverLive.isAtStore
                            ? "Na Adega • GPS ao vivo"
                            : trackingDriverLive.secsAgo <= 8
                              ? "GPS ao vivo"
                              : `GPS há ${trackingDriverLive.secsAgo}s`
                          : "Na Adega da Vila"}
                      </span>

                      {trackingStopIdx >= 0 && (
                        <span className="text-[11px] font-extrabold text-emerald-300">
                          Entrega {trackingStopIdx + 1} de {activeRouteOrders.length}
                          {trackingStopIdx === 0
                            ? " • Você é o próximo!"
                            : ` • ${trackingStopIdx} na frente`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Modern 4-Stage Glowing Progress Stepper */}
                  {(() => {
                    const step = isTrackingArrivingClose
                      ? 4
                      : trackingOrder.status === "EM_ROTA" || trackingOrder.status === "PROXIMO_500M"
                        ? 3
                        : trackingOrder.status === "PREPARANDO"
                          ? 2
                          : 1;
                    const stages = [
                      { n: 1, label: "Recebido" },
                      { n: 2, label: "Separado" },
                      { n: 3, label: "Em rota" },
                      { n: 4, label: "Chegando" },
                    ];
                    return (
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                        <div className="relative grid grid-cols-4 gap-2">
                          {stages.map((st) => {
                            const done = st.n <= step;
                            const current = st.n === step;
                            return (
                              <div key={st.n} className="flex flex-col items-center gap-1.5 text-center">
                                <div
                                  className={`h-1.5 w-full rounded-full transition-all ${done
                                    ? "bg-gradient-to-r from-emerald-500 to-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.5)]"
                                    : "bg-white/10"
                                    }`}
                                />
                                <span
                                  className={`text-[11px] font-extrabold tracking-tight ${current
                                    ? "text-emerald-300"
                                    : done
                                      ? "text-white/90"
                                      : "text-white/40"
                                    }`}
                                >
                                  {st.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Route Origin (Adega) -> Destination (Cliente) Card */}
                  <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-stretch gap-3">
                      <div className="flex flex-col items-center py-1">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/50">
                          <Store className="h-3.5 w-3.5" />
                        </span>
                        <span className="my-1 w-0.5 flex-1 rounded-full bg-gradient-to-b from-emerald-400/70 to-amber-400/70" />
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-500/20 text-amber-400 ring-1 ring-amber-400/50">
                          <MapPin className="h-3.5 w-3.5" />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-3">
                        <div>
                          <p className="text-[10px] font-extrabold tracking-wider text-emerald-400 uppercase">
                            {trackingDriverLive.isLive && !trackingDriverLive.isAtStore
                              ? "Motoboy ao vivo • Em deslocamento"
                              : trackingDriverLive.isLive && trackingDriverLive.isAtStore
                                ? "Local do Motoboy • Na Adega da Vila"
                                : "Local do Motoboy • Adega da Vila"}
                          </p>
                          <p className="truncate text-xs font-bold text-white/90">
                            {trackingDriverLive.isLive && !trackingDriverLive.isAtStore
                              ? "Acompanhando posição GPS em tempo real até você"
                              : ADEGA_ADDRESS_LABEL}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-extrabold tracking-wider text-amber-400 uppercase">
                            Destino • Seu Endereço
                          </p>
                          <p className="text-xs font-bold leading-snug text-white">
                            {trackingOrder.cliente.endereco}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Notification prompt only if not yet enabled */}
                  {notifSupported && notifPermission !== "granted" && (
                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-[11px]">
                      <span className="font-semibold text-amber-200">
                        {notifPermission === "denied"
                          ? "Notificação bloqueada — libere no cadeado da URL para receber avisos."
                          : "Ative os avisos para saber quando o motoboy sair e chegar perto!"}
                      </span>
                      {notifPermission !== "denied" && (
                        <button
                          type="button"
                          onClick={() => void requestBrowserNotifications()}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-[11px] font-black text-black transition hover:brightness-110"
                        >
                          <Bell className="h-3.5 w-3.5" />
                          <span>Ligar avisos</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Cancel Order Button Right Inside Live Tracking Screen (with Instant Refund!) */}
                  <div className="pt-1">
                    {confirmTrackingCancel ? (
                      <div className="rounded-2xl border border-destructive/45 bg-destructive/10 p-3.5 space-y-3">
                        <div className="space-y-1">
                          <p className="text-xs font-black text-destructive">
                            Confirmar cancelamento do pedido {trackingOrder.codigo}?
                          </p>
                          <p className="text-[11px] leading-relaxed text-white/75">
                            {trackingOrder.metodoPgto === "PIX" ||
                              trackingOrder.metodoPgto === "CARTAO_DEBITO" ||
                              trackingOrder.metodoPgto === "CARTAO_CREDITO"
                              ? "Se você pagou via Pix, Débito ou Crédito, o estorno é solicitado automaticamente na hora pelo Mercado Pago."
                              : "O pedido será cancelado imediatamente."}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmTrackingCancel(false)}
                            className="rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/10"
                          >
                            Manter pedido
                          </button>
                          <button
                            type="button"
                              onClick={() => {
                                const idToCancel = trackingOrder.id;
                                const hasOnlinePay =
                                  trackingOrder.metodoPgto !== "PAGAR_NA_ENTREGA" &&
                                  trackingOrder.metodoPgto !== "WHATSAPP" &&
                                  trackingOrder.pagamento?.gateway === "MERCADO_PAGO" &&
                                  (trackingOrder.pagamento?.status === "PAGO" ||
                                    Boolean(trackingOrder.pagamento?.externalPaymentId));
                                if (hasOnlinePay) {
                                  cancelOrderDelivery(idToCancel, {
                                    reason: "Cancelado pelo cliente no rastreamento ao vivo",
                                    cancelledBy: "CLIENTE",
                                  });
                                  setCancelledTrackingOrderId(idToCancel);
                                } else {
                                  deleteOrder(idToCancel);
                                  setMyOrderIds(removeMyOrderId(idToCancel));
                                  setCancelledTrackingOrderId(null);
                                  setTrackingSheetOpen(false);
                                }
                                setConfirmTrackingCancel(false);
                                if (pinnedOrderId === idToCancel) {
                                  setPinnedOrderId(null);
                                }
                              }}
                            className="rounded-xl bg-destructive py-2.5 text-xs font-black text-destructive-foreground shadow transition hover:brightness-110 active:scale-95"
                          >
                            Sim, cancelar e estornar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmTrackingCancel(true)}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 py-3 text-xs font-extrabold text-destructive transition hover:bg-destructive/20 active:scale-[0.99]"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Cancelar pedido</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Customer Orders Modal (Simple tracking without Driver App) */}
      {ordersOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 backdrop-blur-md md:items-center md:p-4"
          onClick={() => closeOverlay(() => setOrdersOpen(false))}
        >
          <div
            className="adega-card-premium w-full max-w-md rounded-t-3xl p-5 md:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/15 md:hidden" />
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-tight">Meus Pedidos</h2>
                <p className="text-[11px] text-muted-foreground">
                  Acompanhe separação, rota e estornos em tempo real
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar meus pedidos"
                onClick={() => closeOverlay(() => setOrdersOpen(false))}
                className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-muted-foreground transition hover:border-white/20 hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {notifSupported && notifPermission !== "granted" && (
              <div className="mb-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">
                    {notifPermission === "denied"
                      ? "Notificações bloqueadas no navegador — libere no cadeado da URL para receber aviso de entrega."
                      : "Ative as notificações para receber aviso quando o motoboy sair e chegar perto."}
                  </span>
                  {notifPermission !== "denied" && (
                    <button
                      type="button"
                      onClick={() => void requestBrowserNotifications()}
                      className="adega-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      <span>Ligar avisos</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {myOrders.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Você ainda não fez nenhum pedido hoje.
              </p>
            ) : (
              <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
                {myOrders.map((o) => (
                  <div key={o.id} className="adega-inset rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-black tracking-tight text-primary">
                        Pedido {o.codigo}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${o.status === "CANCELADO"
                          ? "bg-destructive/15 text-destructive"
                          : isAwaitingOnlinePayment(o)
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-accent/15 text-accent"
                          }`}
                      >
                        {o.status === "CANCELADO" ? (
                          <XCircle className="h-3 w-3" />
                        ) : isAwaitingOnlinePayment(o) ? (
                          <Clock className="h-3 w-3" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {o.status === "EM_ROTA"
                          ? "Saiu para entrega"
                          : o.status === "PROXIMO_500M"
                            ? (Boolean(o.entregador?.gpsAtualizadoEm) &&
                              nowTickMs - Date.parse(o.entregador!.gpsAtualizadoEm!) <=
                              5 * 60_000) ||
                              haversineMeters(
                                ADEGA_ORIGIN.lat,
                                ADEGA_ORIGIN.lng,
                                o.cliente.lat,
                                o.cliente.lng,
                              ) <= 500
                              ? "Chegando!"
                              : "Saiu para entrega"
                            : o.status === "ENTREGUE"
                              ? "Entregue"
                              : o.status === "CANCELADO"
                                ? "Pedido cancelado"
                                : isAwaitingOnlinePayment(o)
                                  ? "Aguardando pagamento"
                                  : o.status === "PENDENTE"
                                    ? "Separando na Adega"
                                    : "Separado • Enviado ao motoboy"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      📍 {o.cliente.endereco}
                      {o.cliente.localizacaoPrecisa && typeof o.cliente.accuracyMetros === "number"
                        ? ` (GPS apoio ±${Math.round(o.cliente.accuracyMetros)}m)`
                        : ""}
                    </p>
                    {o.status !== "ENTREGUE" &&
                      o.status !== "CANCELADO" &&
                      !isAwaitingOnlinePayment(o) &&
                      (() => {
                        const routeIdx = activeRouteOrders.findIndex((ro) => ro.id === o.id);
                        const isOrderInRoute = o.status === "EM_ROTA" || o.status === "PROXIMO_500M";
                        const hasFreshDriverGps =
                          isOrderInRoute &&
                          Boolean(o.entregador?.gpsAtualizadoEm) &&
                          (o.entregador?.gpsAccuracyMetros === undefined ||
                            o.entregador.gpsAccuracyMetros <= 250) &&
                          nowTickMs - Date.parse(o.entregador!.gpsAtualizadoEm!) <= 5 * 60_000;
                        const originLat = hasFreshDriverGps ? o.entregador!.lat : ADEGA_ORIGIN.lat;
                        const originLng = hasFreshDriverGps ? o.entregador!.lng : ADEGA_ORIGIN.lng;
                        const distM =
                          typeof o.cliente.lat === "number" && typeof o.cliente.lng === "number"
                            ? haversineMeters(originLat, originLng, o.cliente.lat, o.cliente.lng)
                            : null;
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-[11px]">
                            <div className="space-y-0.5">
                              <p className="font-extrabold text-emerald-300">
                                {routeIdx >= 0
                                  ? routeIdx === 0
                                    ? `🚀 Sua entrega iniciou! (1ª de ${activeRouteOrders.length})`
                                    : `Sua entrega é a ${routeIdx + 1}ª de ${activeRouteOrders.length} (${routeIdx} na sua frente)`
                                  : o.status === "PENDENTE"
                                    ? "🍺 A Adega está separando seu pedido..."
                                    : "✅ Pedido separado e enviado para o motoboy!"}
                              </p>
                              {distM !== null && (
                                <p className="font-semibold text-emerald-200/90">
                                  Motoboy a{" "}
                                  {distM < 1000
                                    ? `${Math.round(distM)} m`
                                    : `${(distM / 1000).toFixed(1).replace(".", ",")} km`}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setPinnedOrderId(o.id);
                                setCancelledTrackingOrderId(null);
                                setConfirmTrackingCancel(false);
                                setTrackingSheetOpen(true);
                                setOrdersOpen(false);
                              }}
                              className="adega-btn-emerald rounded-xl px-3 py-1.5 text-[10px] font-black"
                            >
                              Acompanhar no mapa
                            </button>
                          </div>
                        );
                      })()}
                    <div className="border-t border-white/10 pt-2 text-xs space-y-1">
                      {o.itens.map((it, idx) => (
                        <div
                          key={`${o.id}-${it.productId}-${idx}`}
                          className="flex justify-between font-bold text-white/95"
                        >
                          <span>
                            {it.qty}x {it.name}
                          </span>
                          <span className="tabular-price font-extrabold text-white">{brl(it.price * it.qty)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-2 space-y-1 text-xs">
                      <div className="flex justify-between font-bold text-white/95">
                        <span>Subtotal</span>
                        <span className="tabular-price font-extrabold text-white">{brl(o.subtotal)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-white/95">
                        <span>Taxa de entrega</span>
                        <span className="tabular-price font-extrabold text-amber-300">{brl(o.frete)}</span>
                      </div>
                      <div className="flex justify-between border-t border-white/15 pt-1.5 text-sm font-black text-white">
                        <span>
                          Total (
                          {o.metodoPgto === "PIX"
                            ? "Pix"
                            : o.metodoPgto === "PAGAR_NA_ENTREGA"
                              ? "Pagar na Entrega"
                              : o.metodoPgto === "CARTAO_DEBITO"
                                ? "Cartão de Débito"
                                : "Cartão de Crédito"}
                          )
                        </span>
                        <span className="tabular-price font-display text-primary">{brl(o.total)}</span>
                      </div>
                    </div>
                    {isAwaitingOnlinePayment(o) && (
                      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-[11px] font-semibold text-amber-200">
                        <p>
                          ⏳ Aguardando confirmação automática do pagamento via Mercado Pago — o pedido só é liberado após o pagamento cair na conta.
                        </p>
                      </div>
                    )}
                    {o.status === "CANCELADO" &&
                      (o.metodoPgto === "PIX" ||
                        o.metodoPgto === "CARTAO_CREDITO" ||
                        o.metodoPgto === "CARTAO_DEBITO") && (
                        <div
                          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${o.pagamento?.status === "ESTORNADO"
                            ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                            : o.pagamento?.status === "NAO_APLICAVEL"
                              ? "border-border bg-muted/40 text-muted-foreground"
                              : o.pagamento?.status === "FALHA_ESTORNO"
                                ? "border-destructive/35 bg-destructive/10 text-destructive"
                                : "border-amber-500/30 bg-amber-500/10 text-amber-200"
                            }`}
                        >
                          <p>
                            {o.pagamento?.status === "ESTORNADO"
                              ? `✅ ${getRefundCustomerGuidance(o.metodoPgto).completedTitle}${o.pagamento.refundId ? ` (#${o.pagamento.refundId})` : ""} — ${getRefundCustomerGuidance(o.metodoPgto).completedTimeline}`
                              : o.pagamento?.status === "NAO_APLICAVEL"
                                ? "Pedido cancelado antes da confirmação do pagamento (sem cobrança)."
                                : o.pagamento?.status === "FALHA_ESTORNO"
                                  ? `⚠️ Não foi possível concluir o estorno automático${o.pagamento.refundError ? `: ${o.pagamento.refundError}` : "."}`
                                  : `💸 ${getRefundCustomerGuidance(o.metodoPgto).inProgressTitle} ${getRefundCustomerGuidance(o.metodoPgto).inProgressSubtitle}`}
                          </p>
                          {o.pagamento?.status === "FALHA_ESTORNO" &&
                            o.pagamento?.externalPaymentId && (
                              <button
                                type="button"
                                onClick={() =>
                                  retryOrderRefund(o.id, {
                                    reason: "Nova tentativa de estorno pelo cliente",
                                    cancelledBy: "CLIENTE",
                                  })
                                }
                                className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-destructive/40 bg-background/80 px-2.5 py-1 text-[11px] font-extrabold text-foreground transition hover:border-primary hover:text-primary"
                              >
                                Tentar estornar novamente
                              </button>
                            )}
                        </div>
                      )}
                    {o.status === "ENTREGUE" && (
                      <a
                        href="https://g.page/r/CUmJqZVWIFXfEBM/review"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 py-2.5 text-xs font-extrabold text-amber-300 transition hover:bg-amber-400/25"
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>Avaliar no Google</span>
                      </a>
                    )}
                    {(o.status === "CANCELADO" || o.status === "ENTREGUE") && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteOrder(o.id);
                          setMyOrderIds(removeMyOrderId(o.id));
                          if (pinnedOrderId === o.id) setPinnedOrderId(null);
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/40 py-2 text-xs font-bold text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Excluir pedido</span>
                      </button>
                    )}
                    {o.status !== "ENTREGUE" && o.status !== "CANCELADO" && (
                      <div className="pt-1">
                        {confirmCancelOrderId === o.id ? (
                          <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2">
                            <span className="flex-1 text-[11px] font-bold text-destructive">
                              Confirmar cancelamento deste pedido?
                            </span>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelOrderId(null)}
                              className="rounded-lg border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const hasOnlinePay =
                                  o.metodoPgto !== "PAGAR_NA_ENTREGA" &&
                                  o.metodoPgto !== "WHATSAPP" &&
                                  o.pagamento?.gateway === "MERCADO_PAGO" &&
                                  (o.pagamento?.status === "PAGO" ||
                                    Boolean(o.pagamento?.externalPaymentId));
                                if (hasOnlinePay) {
                                  cancelOrderDelivery(o.id, {
                                    reason: "Cancelado pelo cliente",
                                    cancelledBy: "CLIENTE",
                                  });
                                } else {
                                  deleteOrder(o.id);
                                  setMyOrderIds(removeMyOrderId(o.id));
                                }
                                setConfirmCancelOrderId(null);
                                if (pinnedOrderId === o.id) {
                                  setPinnedOrderId(null);
                                }
                              }}
                              className="rounded-lg bg-destructive px-2.5 py-1 text-[11px] font-extrabold text-destructive-foreground"
                            >
                              Sim, cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelOrderId(o.id)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-destructive/35 bg-destructive/10 py-2 text-xs font-extrabold text-destructive transition hover:bg-destructive/20"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancelar pedido</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout Drawer / Bottom Sheet */}
      {cartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sua Sacola"
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 backdrop-blur-md md:items-stretch md:justify-end"
          onClick={() => closeOverlay(() => setCartOpen(false))}
        >
          <aside
            className="adega-card-premium flex max-h-[92vh] w-full flex-col overflow-y-auto rounded-t-3xl p-5 md:h-full md:max-h-none md:max-w-lg md:rounded-none md:border-y-0 md:border-r-0 md:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-white/15 md:hidden" />

            <div className="mb-4 flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                  Sua Sacola
                </h2>
                <p className="text-[11px] text-muted-foreground sm:text-xs">
                  Entrega expressa • {selectedZone.tempoMin}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(items.length > 0 || comboCart.length > 0) && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Esvaziar carrinho</span>
                  </button>
                )}
                <button
                  onClick={() => closeOverlay(() => setCartOpen(false))}
                  aria-label="Fechar sacola"
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-white/20 hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                  <span className="hidden sm:inline">Fechar</span>
                </button>
              </div>
            </div>

            {items.length === 0 && comboCart.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                Sua sacola está vazia. Adicione bebidas geladas para continuar!
              </p>
            ) : (
              <div className="flex flex-1 flex-col justify-between space-y-5">
                {/* Cart Items List */}
                <ul className="max-h-52 space-y-2.5 overflow-auto pr-1">
                  {comboCart.map((c) => (
                    <li
                      key={c.uid}
                      className="adega-inset flex items-center gap-3 rounded-2xl border-primary/35 p-2.5"
                    >
                      <img
                        src={c.image}
                        alt={c.name}
                        className="h-12 w-12 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-sm"
                      />
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="truncate font-semibold leading-tight text-primary">
                          {c.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">{c.details}</p>
                        <p className="tabular-price text-xs text-muted-foreground">
                          {brl(c.price)} • Subtotal {brl((Math.round(c.price * 100) * c.qty) / 100)}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover uma unidade de ${c.name}`}
                        onClick={() => changeComboQty(c.uid, -1)}
                        className="h-7 w-7 rounded-full bg-secondary font-bold transition active:scale-95"
                      >
                        −
                      </button>
                      <span className="tabular-price w-4 text-center text-sm font-bold">{c.qty}</span>
                      <button
                        type="button"
                        aria-label={`Adicionar uma unidade de ${c.name}`}
                        onClick={() => changeComboQty(c.uid, 1)}
                        className="adega-btn-primary h-7 w-7 rounded-full font-bold"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => removeComboFromCart(c.uid)}
                        aria-label={`Excluir ${c.name} do carrinho`}
                        title="Excluir combo"
                        className="ml-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                  {items.map((i) => (
                    <li
                      key={i.id}
                      className="adega-inset flex items-center gap-3 rounded-2xl p-2.5"
                    >
                      <img
                        src={i.image}
                        alt={i.name}
                        className="h-12 w-12 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-sm"
                      />
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="truncate font-semibold leading-tight">{i.name}</p>
                        <p className="tabular-price text-xs text-muted-foreground">
                          {brl(i.price)} • Subtotal {brl((Math.round(i.price * 100) * i.qty) / 100)}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover uma unidade de ${i.name}`}
                        onClick={() => change(i.id, -1)}
                        className="h-7 w-7 rounded-full bg-secondary font-bold transition active:scale-95"
                      >
                        −
                      </button>
                      <span className="tabular-price w-4 text-center text-sm font-bold">{i.qty}</span>
                      <button
                        type="button"
                        aria-label={`Adicionar uma unidade de ${i.name}`}
                        onClick={() => change(i.id, 1)}
                        className="adega-btn-primary h-7 w-7 rounded-full font-bold"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(i.id)}
                        aria-label={`Excluir ${i.name} do carrinho`}
                        title="Excluir produto"
                        className="ml-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => closeOverlay(() => setCartOpen(false))}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/45 bg-primary/10 px-4 py-2.5 text-xs font-extrabold text-primary transition hover:bg-primary/20 active:scale-[0.99]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Editar pedido</span>
                </button>

                {/* Checkout Recommendations (Mais pedidas & mesmo nicho) */}
                {checkoutRecommendations.length > 0 && (
                  <div className="border-t border-white/[0.08] pt-3.5">
                    <p className="mb-2 text-[11px] font-extrabold tracking-widest text-primary uppercase">
                      Suas mais pedidas & mesmo nicho
                    </p>
                    <div className="flex gap-2.5 overflow-x-auto pb-1.5 scrollbar-none">
                      {checkoutRecommendations.map((rec) => (
                        <div
                          key={`chk-${rec.id}`}
                          className="adega-inset flex w-[120px] shrink-0 flex-col overflow-hidden rounded-2xl p-2"
                        >
                          <div className="mb-1.5 h-16 w-full overflow-hidden rounded-xl bg-white p-1">
                            <img
                              src={rec.image}
                              alt={rec.name}
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <p className="line-clamp-2 min-h-[2rem] text-[11px] font-bold leading-tight">
                            {rec.name}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            <span className="tabular-price text-xs font-extrabold text-foreground">
                              {brl(rec.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => change(rec.id, 1)}
                              aria-label={`Adicionar ${rec.name}`}
                              className="adega-btn-primary grid h-6 w-6 place-items-center rounded-lg text-xs font-black"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Customer & Delivery Data */}
                <div className="space-y-3 border-t border-white/[0.08] pt-4 text-xs">
                  <p className="font-extrabold tracking-widest text-muted-foreground uppercase">
                    1. Dados para Entrega
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      ref={nameInputRef}
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        setCheckoutError(null);
                      }}
                      autoComplete="name"
                      placeholder="Seu nome completo"
                      className="adega-input rounded-xl px-3 py-2.5 outline-none"
                    />
                    <input
                      ref={phoneInputRef}
                      type="tel"
                      inputMode="tel"
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        setCheckoutError(null);
                      }}
                      autoComplete="tel"
                      placeholder="WhatsApp com DDD"
                      className="adega-input rounded-xl px-3 py-2.5 outline-none"
                    />
                  </div>

                  {/* CEP-first exact location */}
                  <div className="adega-inset space-y-2 rounded-2xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-200/95">
                        Busque primeiro pelo CEP da sua rua
                      </span>
                      <a
                        href="https://buscacepinter.correios.com.br/app/endereco/index.php"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-semibold text-primary underline underline-offset-2 hover:opacity-80"
                      >
                        Não sei meu CEP
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          ref={cepInputRef}
                          value={cep}
                          onChange={(e) => handleCepChange(e.target.value)}
                          placeholder="CEP da sua rua (ex: 13184-662)"
                          inputMode="numeric"
                          maxLength={9}
                          className="adega-input w-full rounded-xl px-3 py-2 font-mono text-xs outline-none"
                        />
                        {cepLoading && (
                          <Loader2 className="absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-primary" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void lookupCep(cep)}
                        disabled={cepLoading}
                        className="shrink-0 rounded-xl border border-primary/35 bg-primary/15 px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary/25 disabled:opacity-50"
                      >
                        Buscar CEP
                      </button>
                    </div>
                    {cepError && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-destructive">{cepError}</p>
                        {cepLookupUnavailable && !addressFieldsUnlocked && (
                          <button
                            type="button"
                            onClick={() => {
                              setManualAddressFallback(true);
                              setCepError(null);
                            }}
                            className="text-[11px] font-bold text-primary underline underline-offset-2"
                          >
                            Preencher endereço manualmente
                          </button>
                        )}
                      </div>
                    )}

                    {!addressFieldsUnlocked ? (
                      <p className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                        Digite o CEP da sua rua para preencher tudo automaticamente — depois você só
                        coloca o número da casa ou apartamento.
                      </p>
                    ) : (
                      <>
                        {cepResolved && (
                          <div className="flex items-start justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                            <div className="min-w-0">
                              <p className="truncate font-bold text-emerald-300">
                                ✓ {street || `CEP ${cep}`}
                              </p>
                              <p className="truncate text-[10px] text-emerald-200/85">
                                {[neighborhood, cityUf, `CEP ${cep}`].filter(Boolean).join(" • ")}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => resetCepAndAddress("cart")}
                              className="shrink-0 font-bold text-emerald-200 underline underline-offset-2 hover:text-white"
                            >
                              Trocar CEP
                            </button>
                          </div>
                        )}
                        {cepInfoNote && (
                          <p className="text-[11px] font-medium text-amber-200/90">{cepInfoNote}</p>
                        )}

                        {cepResolved && cepLockedFields.street && cepLockedFields.cityUf ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                ref={numberInputRef}
                                value={addressNumber}
                                onChange={(e) => {
                                  setAddressNumber(e.target.value);
                                  setAddressGeoFailed(null);
                                  setCheckoutError(null);
                                  syncCustomAddress(
                                    street,
                                    e.target.value,
                                    complement,
                                    neighborhood,
                                    cityUf,
                                    cep,
                                  );
                                }}
                                placeholder="Número da casa *"
                                className="adega-input rounded-xl border-primary/40 px-3 py-2.5 font-semibold outline-none"
                              />
                              <input
                                value={complement}
                                onChange={(e) => {
                                  setComplement(e.target.value);
                                  syncCustomAddress(
                                    street,
                                    addressNumber,
                                    e.target.value,
                                    neighborhood,
                                    cityUf,
                                    cep,
                                  );
                                }}
                                placeholder="Apto / Complemento"
                                className="adega-input rounded-xl px-3 py-2.5 outline-none"
                              />
                            </div>
                            {!cepLockedFields.neighborhood && (
                              <input
                                value={neighborhood}
                                onChange={(e) => {
                                  setNeighborhood(e.target.value);
                                  setAddressGeoFailed(null);
                                  setCheckoutError(null);
                                  syncCustomAddress(
                                    street,
                                    addressNumber,
                                    complement,
                                    e.target.value,
                                    cityUf,
                                    cep,
                                  );
                                }}
                                placeholder="Bairro"
                                className="adega-input w-full rounded-xl px-3 py-2 outline-none"
                              />
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                value={street}
                                onChange={(e) => {
                                  setStreet(e.target.value);
                                  setAddressGeoFailed(null);
                                  setCheckoutError(null);
                                  syncCustomAddress(
                                    e.target.value,
                                    addressNumber,
                                    complement,
                                    neighborhood,
                                    cityUf,
                                    cep,
                                  );
                                }}
                                placeholder="Rua / Avenida"
                                className="adega-input col-span-2 rounded-xl px-3 py-2 outline-none"
                              />
                              <input
                                ref={numberInputRef}
                                value={addressNumber}
                                onChange={(e) => {
                                  setAddressNumber(e.target.value);
                                  setAddressGeoFailed(null);
                                  setCheckoutError(null);
                                  syncCustomAddress(
                                    street,
                                    e.target.value,
                                    complement,
                                    neighborhood,
                                    cityUf,
                                    cep,
                                  );
                                }}
                                placeholder="Número"
                                className="adega-input rounded-xl px-3 py-2 outline-none"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={neighborhood}
                                onChange={(e) => {
                                  setNeighborhood(e.target.value);
                                  setAddressGeoFailed(null);
                                  setCheckoutError(null);
                                  syncCustomAddress(
                                    street,
                                    addressNumber,
                                    complement,
                                    e.target.value,
                                    cityUf,
                                    cep,
                                  );
                                }}
                                placeholder="Bairro"
                                className="adega-input rounded-xl px-3 py-2 outline-none"
                              />
                              <input
                                value={complement}
                                onChange={(e) => {
                                  setComplement(e.target.value);
                                  syncCustomAddress(
                                    street,
                                    addressNumber,
                                    e.target.value,
                                    neighborhood,
                                    cityUf,
                                    cep,
                                  );
                                }}
                                placeholder="Apto / Complemento"
                                className="adega-input rounded-xl px-3 py-2 outline-none"
                              />
                            </div>

                            {!cepLockedFields.cityUf && (
                              <input
                                value={cityUf}
                                onChange={(e) => {
                                  setCityUf(e.target.value);
                                  setAddressGeoFailed(null);
                                  setCheckoutError(null);
                                  syncCustomAddress(
                                    street,
                                    addressNumber,
                                    complement,
                                    neighborhood,
                                    e.target.value,
                                    cep,
                                  );
                                }}
                                placeholder="Cidade / UF"
                                className="adega-input w-full rounded-xl px-3 py-2 outline-none"
                              />
                            )}
                          </>
                        )}

                        <input
                          value={referencePoint}
                          onChange={(e) => {
                            setReferencePoint(e.target.value);
                            syncCustomAddress(
                              street,
                              addressNumber,
                              complement,
                              neighborhood,
                              cityUf,
                              cep,
                              e.target.value,
                            );
                          }}
                          placeholder="Ponto de referência (ex: Portão azul, ao lado da padaria / Bloco B)"
                          maxLength={90}
                          className="adega-input w-full rounded-xl px-3 py-2.5 outline-none"
                        />

                        {effectiveAddressCoords && (
                          <MapErrorBoundary>
                            <Suspense
                              fallback={
                                <div className="flex h-28 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-[11px] text-muted-foreground">
                                  Carregando mapa de localização...
                                </div>
                              }
                            >
                              <AddressPinMap
                                lat={effectiveAddressCoords.lat}
                                lng={effectiveAddressCoords.lng}
                                referenceLat={matchingGeoCoords?.lat ?? effectiveAddressCoords.lat}
                                referenceLng={matchingGeoCoords?.lng ?? effectiveAddressCoords.lng}
                                addressLabel={
                                  street.trim()
                                    ? `${street.trim()}${addressNumber.trim() ? `, ${addressNumber.trim()}` : ""}`
                                    : ""
                                }
                                requireConfirmation={pinCheckpoint.required}
                                checkpointReason={pinCheckpoint.reason}
                                isVerified={Boolean(activeVerifiedPin)}
                                verifiedSource={activeVerifiedPin?.source ?? null}
                                onConfirmPin={handleConfirmAddressPin}
                              />
                            </Suspense>
                          </MapErrorBoundary>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-3 border-t border-white/15 pt-4 text-xs">
                  <p className="font-extrabold tracking-widest text-white uppercase">
                    2. Forma de Pagamento
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod("PIX");
                        setPixError(null);
                        if (
                          isMercadoPagoConfigured &&
                          !pendingPixPayment &&
                          !pixGenerating &&
                          total > 0 &&
                          customerName.trim().length >= 2 &&
                          customerPhone.replace(/\D/g, "").length >= 10 &&
                          street.trim().length > 0 &&
                          addressNumber.trim().length > 0
                        ) {
                          void handleStartPixPayment();
                        }
                      }}
                      className={`flex flex-col items-center gap-1 rounded-2xl border p-2.5 font-extrabold transition ${paymentMethod === "PIX"
                        ? "border-primary bg-primary/20 text-primary shadow-sm ring-1 ring-primary/45"
                        : "border-white/15 bg-white/[0.06] text-white hover:border-white/30"
                        }`}
                    >
                      <QrCode className="h-4 w-4" />
                      <span>Pix</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        cancelPendingPixOnExplicitEdit();
                        setPaymentMethod("PAGAR_NA_ENTREGA");
                      }}
                      className={`flex flex-col items-center gap-1 rounded-2xl border p-2.5 font-extrabold transition ${paymentMethod === "PAGAR_NA_ENTREGA"
                        ? "border-primary bg-primary/20 text-primary shadow-sm ring-1 ring-primary/45"
                        : "border-white/15 bg-white/[0.06] text-white hover:border-white/30"
                        }`}
                    >
                      <Bike className="h-4 w-4" />
                      <span className="text-center leading-tight">Pagar na entrega</span>
                    </button>
                  </div>

                  {paymentMethod === "PIX" && (
                    <div className="adega-inset space-y-3 rounded-2xl border-primary/45 p-3.5">
                      {isMercadoPagoConfigured && (
                        pendingPixPayment ? (
                          <div className="flex flex-col items-center gap-3">
                            <div className="text-center space-y-0.5">
                              <span className="tabular-price inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                                <QrCode className="h-3 w-3" />
                                QR CODE PIX OFICIAL • {brl(pendingPixPayment.amount)}
                              </span>
                              <p className="text-[11px] font-semibold text-white/95">
                                Pedido <strong className="font-mono text-primary">{pendingPixPayment.orderCode}</strong> • Escaneie o QR Code ou copie o código Pix abaixo (confirmação automática)
                              </p>
                            </div>

                            {isPendingPixExpired ? (
                              <div
                                role="alert"
                                className="w-full space-y-2.5 rounded-2xl border border-[#E74C3C]/45 bg-[#E74C3C]/15 p-3 text-center"
                              >
                                <p className="text-xs font-extrabold text-[#ff9b90]">
                                  Este código Pix expirou. Gere um novo QR Code para concluir o pagamento.
                                </p>
                                <button
                                  type="button"
                                  disabled={pixGenerating}
                                  onClick={() => {
                                    cancelPendingPixOnExplicitEdit();
                                    setPixError(null);
                                    void handleStartPixPayment();
                                  }}
                                  className="adega-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black disabled:opacity-40"
                                >
                                  <QrCode className="h-4 w-4" />
                                  <span>Gerar novo QR Code Pix</span>
                                </button>
                              </div>
                            ) : (
                              <>
                                {pendingPixRemainingSec !== null && (
                                  <span
                                    className={`tabular-price inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black ${
                                      pendingPixRemainingSec <= 120
                                        ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                                        : "border-white/15 bg-white/[0.06] text-white/85"
                                    }`}
                                  >
                                    <Clock className="h-3 w-3" />
                                    <span>
                                      Expira em{" "}
                                      {String(Math.floor(pendingPixRemainingSec / 60)).padStart(2, "0")}:
                                      {String(pendingPixRemainingSec % 60).padStart(2, "0")}
                                    </span>
                                  </span>
                                )}

                                {pendingPixPayment.qrCodeBase64 &&
                                  pixImageErrorForId !== pendingPixPayment.mpPaymentId ? (
                                  <img
                                    src={`data:image/png;base64,${pendingPixPayment.qrCodeBase64}`}
                                    alt="QR Code Pix"
                                    width={176}
                                    height={176}
                                    decoding="async"
                                    onError={() => setPixImageErrorForId(pendingPixPayment.mpPaymentId)}
                                    className="h-44 w-44 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-white/20"
                                  />
                                ) : (
                                  <PixQrCode
                                    value={pendingPixPayment.qrCode}
                                    size={176}
                                    className="h-44 w-44 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-white/20"
                                  />
                                )}

                                {/* Botão oficial Pix Copia e Cola do Mercado Pago (confirmação automática no banco) */}
                                {pendingPixPayment.qrCode && (
                                  <div className="w-full space-y-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyPixCode(pendingPixPayment.qrCode)}
                                      className="adega-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black"
                                    >
                                      {pixCopied ? (
                                        <>
                                          <Check className="h-4 w-4" />
                                          <span>Código Pix Copiado!</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-4 w-4" />
                                          <span>Copiar Código Pix (Confirmação Automática)</span>
                                        </>
                                      )}
                                    </button>
                                    <input
                                      readOnly
                                      value={pendingPixPayment.qrCode}
                                      aria-label="Código Pix Copia e Cola do Mercado Pago"
                                      className="w-full truncate rounded-lg border border-white/15 bg-card px-2.5 py-1 text-center font-mono text-[10px] font-semibold text-white/95"
                                    />
                                  </div>
                                )}

                                <button
                                  type="button"
                                  disabled={pixManualChecking}
                                  onClick={() => void handleManualCheckPixPayment()}
                                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 py-2.5 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-wait disabled:opacity-70"
                                >
                                  {pixManualChecking ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      <span>Verificando pagamento...</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      <span>Já paguei • Verificar agora</span>
                                    </>
                                  )}
                                </button>

                                {pixManualFeedback && (
                                  <p
                                    role="status"
                                    className="text-center text-[11px] font-semibold text-amber-200"
                                  >
                                    {pixManualFeedback}
                                  </p>
                                )}

                                <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                                  Aguardando pagamento no banco (confirmação 100% automática)...
                                </p>
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between text-xs font-extrabold text-white">
                              <span className="flex items-center gap-1.5">
                                <QrCode className="h-4 w-4 text-primary" />
                                <span>Pagamento Instantâneo via Pix</span>
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                                <Lock className="h-3 w-3" /> Mercado Pago
                              </span>
                            </div>
                            {pixGenerating ? (
                              <div className="flex items-center gap-2 rounded-xl border border-primary/35 bg-primary/15 px-3 py-2.5 text-xs font-bold text-white">
                                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                                <span>Gerando seu QR Code Pix oficial de {brl(total)}...</span>
                              </div>
                            ) : (
                              <p className="text-xs font-semibold leading-relaxed text-white/95">
                                Preencha seu nome, WhatsApp e endereço acima para finalizar seu pedido via Pix.
                              </p>
                            )}
                          </div>
                        )
                      )}

                      {pixError && (
                        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] font-semibold text-destructive">
                          {pixError}
                        </p>
                      )}
                    </div>
                  )}

                  {paymentMethod === "PAGAR_NA_ENTREGA" && (
                    <div className="adega-inset space-y-2.5 rounded-2xl p-3.5">
                      <div className="flex items-center justify-between text-xs font-bold text-foreground">
                        <span className="flex items-center gap-1.5">
                          <Bike className="h-4 w-4 text-primary" />
                          <span>Pagar na Entrega (Maquininha ou Dinheiro)</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Na porta
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        O motoboy leva a maquininha (Crédito, Débito ou Pix) ou recebe em dinheiro.
                      </p>

                      <div className="space-y-2 border-t border-white/10 pt-2.5">
                        <p className="text-xs font-extrabold text-foreground">
                          Vai pagar em dinheiro e precisa de troco?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setNeedsChange(false);
                              setChangeForInput("");
                              setCheckoutError(null);
                            }}
                            className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                              !needsChange
                                ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                                : "border-white/10 bg-white/[0.04] text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            Não preciso / Maquininha
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNeedsChange(true);
                              setCheckoutError(null);
                            }}
                            className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                              needsChange
                                ? "border-primary bg-primary/20 text-primary"
                                : "border-white/10 bg-white/[0.04] text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            Sim, preciso de troco
                          </button>
                        </div>

                        {needsChange && (
                          <div className="space-y-2 pt-1">
                            <div className="flex flex-wrap gap-1.5">
                              {[50, 100, 150, 200]
                                .filter((val) => val > total)
                                .slice(0, 3)
                                .map((val) => (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() => {
                                      setChangeForInput(String(val));
                                      setCheckoutError(null);
                                    }}
                                    className={`tabular-price rounded-lg border px-2.5 py-1 text-[11px] font-black transition ${
                                      Number(changeForInput.replace(",", ".")) === val
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-white/15 bg-white/[0.05] text-foreground hover:border-primary/50"
                                    }`}
                                  >
                                    Troco p/ R$ {val}
                                  </button>
                                ))}
                            </div>
                            <div className="relative">
                              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-extrabold text-muted-foreground">
                                Troco para R$
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                placeholder="Ex: 100"
                                value={changeForInput}
                                onChange={(e) => {
                                  setChangeForInput(e.target.value);
                                  setCheckoutError(null);
                                }}
                                className="tabular-price w-full rounded-xl border border-white/15 bg-background/80 py-2.5 pr-3 pl-28 text-xs font-black text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                </div>

                {/* Totals & Submit */}
                <div className="space-y-2.5 border-t border-white/15 pt-4">
                  <div className="rounded-2xl border border-white/15 bg-white/[0.06] px-3.5 py-3 space-y-2 shadow-sm">
                    <div className="flex items-center justify-between text-sm font-extrabold text-white">
                      <span>Subtotal ({count} {count === 1 ? "item" : "itens"})</span>
                      <span className="tabular-price font-black text-white">{brl(subtotal)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-white">
                      <span>
                        {(() => {
                          const surchargeLabel =
                            isAfterMidnight && isRaining
                              ? "Após 00h / Chuva"
                              : isAfterMidnight
                                ? "Após 00h"
                                : isRaining
                                  ? "Chuva"
                                  : "";
                          return surchargeLabel
                            ? `Taxa de entrega (${surchargeLabel})`
                            : "Taxa de entrega";
                        })()}
                      </span>
                      <span className="tabular-price shrink-0 font-black text-amber-300">{brl(fee)}</span>
                    </div>
                    {isRaining && (
                      <p className="rounded-xl border border-amber-400/35 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-200">
                        🌧️ Por conta das condições de chuva o frete é R$ 10,00.
                      </p>
                    )}
                    <div className="flex items-center justify-between border-t border-white/15 pt-2 font-display text-lg font-black text-white">
                      <span>Total</span>
                      <span className="tabular-price text-xl text-primary">{brl(total)}</span>
                    </div>
                  </div>

                  {notifSupported && notifPermission !== "granted" && (
                    <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-amber-200">
                          {notifPermission === "denied"
                            ? "Notificações bloqueadas no navegador — libere no cadeado da URL para receber aviso de entrega."
                            : "Ative as notificações para receber aviso quando o motoboy sair e chegar perto."}
                        </span>
                        {notifPermission !== "denied" && (
                          <button
                            type="button"
                            onClick={() => void requestBrowserNotifications()}
                            className="adega-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black"
                          >
                            <Bell className="h-3.5 w-3.5" />
                            <span>Ligar avisos</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {notifSupported && notifPermission === "granted" && (
                    <p className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300">
                      <Bell className="h-3.5 w-3.5 shrink-0" />
                      <span>Notificações ativadas — avisaremos quando o motoboy sair e chegar.</span>
                    </p>
                  )}

                  {checkoutError && (
                    <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
                      {checkoutError}
                    </p>
                  )}

                  {!(paymentMethod === "PIX" && isMercadoPagoConfigured && pendingPixPayment) && (
                    <button
                      type="button"
                      disabled={!customAddress.trim() || pixGenerating || isSubmittingOrder}
                      onClick={() => void handleSubmitCheckoutOrder()}
                      className="adega-btn-primary tabular-price mt-2 w-full rounded-full py-3.5 text-sm font-extrabold disabled:opacity-40"
                    >
                      {isSubmittingOrder
                        ? "Confirmando pedido..."
                        : paymentMethod === "PIX"
                          ? pixGenerating
                            ? "Gerando QR Code Pix..."
                            : isMercadoPagoConfigured
                              ? `Mostrar QR Code Pix (${brl(total)})`
                              : `Confirmar Pedido via Pix (${brl(total)})`
                          : `Confirmar Pedido (Pagar na Entrega: ${brl(total)})`}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => closeOverlay(() => setCartOpen(false))}
                    className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] py-3 text-xs font-extrabold text-foreground transition hover:border-primary/45 hover:bg-primary/10 hover:text-primary active:scale-[0.99]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Editar pedido</span>
                  </button>

                  <p className="text-center text-[11px] text-muted-foreground">
                    🔞 Venda proibida para menores de 18 anos.
                  </p>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ==================== CEP / ADDRESS MODAL ==================== */}
      {addressModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => closeOverlay(() => setAddressModalOpen(false))}
        >
          <div
            className="adega-card-premium max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-tight">
                  Onde você quer receber?
                </h2>
                <p className="text-xs text-muted-foreground">
                  Comece digitando seu CEP para localizar o endereço exato.
                </p>
              </div>
              <button
                type="button"
                onClick={() => closeOverlay(() => setAddressModalOpen(false))}
                aria-label="Fechar endereço"
                className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-muted-foreground transition hover:border-white/20 hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-200/95">
                  Busque primeiro pelo CEP da sua rua
                </span>
                <a
                  href="https://buscacepinter.correios.com.br/app/endereco/index.php"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-semibold text-primary underline underline-offset-2 hover:opacity-80"
                >
                  Não sei meu CEP
                </a>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    ref={modalCepInputRef}
                    value={cep}
                    onChange={(e) => handleCepChange(e.target.value)}
                    placeholder="CEP da sua rua (ex: 13184-662)"
                    inputMode="numeric"
                    maxLength={9}
                    autoFocus
                    className="adega-input w-full rounded-xl px-3 py-2.5 font-mono text-sm outline-none"
                  />
                  {cepLoading && (
                    <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void lookupCep(cep)}
                  disabled={cepLoading}
                  className="adega-btn-primary shrink-0 rounded-xl px-3.5 py-2.5 text-xs font-extrabold disabled:opacity-50"
                >
                  Buscar CEP
                </button>
              </div>

              {cepError && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-destructive">{cepError}</p>
                  {cepLookupUnavailable && !addressFieldsUnlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualAddressFallback(true);
                        setCepError(null);
                      }}
                      className="text-[11px] font-bold text-primary underline underline-offset-2"
                    >
                      Preencher endereço manualmente
                    </button>
                  )}
                </div>
              )}

              {!addressFieldsUnlocked ? (
                <p className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
                  Digite o CEP da sua rua para preencher tudo automaticamente — depois você só
                  coloca o número da casa ou apartamento.
                </p>
              ) : (
                <>
                  {cepResolved && (
                    <div className="flex items-start justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-emerald-300">
                          ✓ {street || `CEP ${cep}`}
                        </p>
                        <p className="truncate text-[10px] text-emerald-200/85">
                          {[neighborhood, cityUf, `CEP ${cep}`].filter(Boolean).join(" • ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => resetCepAndAddress("modal")}
                        className="shrink-0 font-bold text-emerald-200 underline underline-offset-2 hover:text-white"
                      >
                        Trocar CEP
                      </button>
                    </div>
                  )}
                  {cepInfoNote && (
                    <p className="text-[11px] font-medium text-amber-200/90">{cepInfoNote}</p>
                  )}

                  {cepResolved && cepLockedFields.street && cepLockedFields.cityUf ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          ref={modalNumberInputRef}
                          value={addressNumber}
                          onChange={(e) => {
                            setAddressNumber(e.target.value);
                            setAddressGeoFailed(null);
                            setCheckoutError(null);
                            setAddressModalError(null);
                            syncCustomAddress(
                              street,
                              e.target.value,
                              complement,
                              neighborhood,
                              cityUf,
                              cep,
                            );
                          }}
                          placeholder="Número da casa *"
                          className="adega-input rounded-xl border-primary/40 px-3 py-2.5 font-semibold outline-none"
                        />
                        <input
                          value={complement}
                          onChange={(e) => {
                            setComplement(e.target.value);
                            syncCustomAddress(
                              street,
                              addressNumber,
                              e.target.value,
                              neighborhood,
                              cityUf,
                              cep,
                            );
                          }}
                          placeholder="Apto / Complemento"
                          className="adega-input rounded-xl px-3 py-2.5 outline-none"
                        />
                      </div>
                      {!cepLockedFields.neighborhood && (
                        <input
                          value={neighborhood}
                          onChange={(e) => {
                            setNeighborhood(e.target.value);
                            setAddressGeoFailed(null);
                            setCheckoutError(null);
                            setAddressModalError(null);
                            syncCustomAddress(
                              street,
                              addressNumber,
                              complement,
                              e.target.value,
                              cityUf,
                              cep,
                            );
                          }}
                          placeholder="Bairro"
                          className="adega-input w-full rounded-xl px-3 py-2.5 outline-none"
                        />
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={street}
                          onChange={(e) => {
                            setStreet(e.target.value);
                            setAddressGeoFailed(null);
                            setCheckoutError(null);
                            setAddressModalError(null);
                            syncCustomAddress(
                              e.target.value,
                              addressNumber,
                              complement,
                              neighborhood,
                              cityUf,
                              cep,
                            );
                          }}
                          placeholder="Rua / Avenida"
                          className="adega-input col-span-2 rounded-xl px-3 py-2.5 outline-none"
                        />
                        <input
                          ref={modalNumberInputRef}
                          value={addressNumber}
                          onChange={(e) => {
                            setAddressNumber(e.target.value);
                            setAddressGeoFailed(null);
                            setCheckoutError(null);
                            setAddressModalError(null);
                            syncCustomAddress(
                              street,
                              e.target.value,
                              complement,
                              neighborhood,
                              cityUf,
                              cep,
                            );
                          }}
                          placeholder="Número"
                          className="adega-input rounded-xl px-3 py-2.5 outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={neighborhood}
                          onChange={(e) => {
                            setNeighborhood(e.target.value);
                            setAddressGeoFailed(null);
                            setCheckoutError(null);
                            setAddressModalError(null);
                            syncCustomAddress(
                              street,
                              addressNumber,
                              complement,
                              e.target.value,
                              cityUf,
                              cep,
                            );
                          }}
                          placeholder="Bairro"
                          className="adega-input rounded-xl px-3 py-2.5 outline-none"
                        />
                        <input
                          value={complement}
                          onChange={(e) => {
                            setComplement(e.target.value);
                            syncCustomAddress(
                              street,
                              addressNumber,
                              e.target.value,
                              neighborhood,
                              cityUf,
                              cep,
                            );
                          }}
                          placeholder="Apto / Complemento"
                          className="adega-input rounded-xl px-3 py-2.5 outline-none"
                        />
                      </div>

                      {!cepLockedFields.cityUf && (
                        <input
                          value={cityUf}
                          onChange={(e) => {
                            setCityUf(e.target.value);
                            setAddressGeoFailed(null);
                            setCheckoutError(null);
                            setAddressModalError(null);
                            syncCustomAddress(
                              street,
                              addressNumber,
                              complement,
                              neighborhood,
                              e.target.value,
                              cep,
                            );
                          }}
                          placeholder="Cidade / UF"
                          className="adega-input w-full rounded-xl px-3 py-2.5 outline-none"
                        />
                      )}
                    </>
                  )}

                  <input
                    value={referencePoint}
                    onChange={(e) => {
                      setReferencePoint(e.target.value);
                      syncCustomAddress(
                        street,
                        addressNumber,
                        complement,
                        neighborhood,
                        cityUf,
                        cep,
                        e.target.value,
                      );
                    }}
                    placeholder="Ponto de referência (ex: Portão azul, ao lado da padaria / Bloco B)"
                    maxLength={90}
                    className="adega-input w-full rounded-xl px-3 py-2.5 outline-none"
                  />

                  {effectiveAddressCoords && (
                    <MapErrorBoundary>
                      <Suspense
                        fallback={
                          <div className="flex h-28 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-[11px] text-muted-foreground">
                            Carregando mapa de localização...
                          </div>
                        }
                      >
                        <AddressPinMap
                          lat={effectiveAddressCoords.lat}
                          lng={effectiveAddressCoords.lng}
                          referenceLat={matchingGeoCoords?.lat ?? effectiveAddressCoords.lat}
                          referenceLng={matchingGeoCoords?.lng ?? effectiveAddressCoords.lng}
                          addressLabel={
                            street.trim()
                              ? `${street.trim()}${addressNumber.trim() ? `, ${addressNumber.trim()}` : ""}`
                              : ""
                          }
                          requireConfirmation={pinCheckpoint.required}
                          checkpointReason={pinCheckpoint.reason}
                          isVerified={Boolean(activeVerifiedPin)}
                          verifiedSource={activeVerifiedPin?.source ?? null}
                          onConfirmPin={handleConfirmAddressPin}
                        />
                      </Suspense>
                    </MapErrorBoundary>
                  )}
                </>
              )}

              {addressModalError && (
                <p className="text-[11px] font-semibold text-destructive">{addressModalError}</p>
              )}

              <button
                type="button"
                onClick={() => {
                  const cepDigits = cep.replace(/\D/g, "");
                  if (!manualAddressFallback && (cepDigits.length !== 8 || !cepResolved)) {
                    setAddressModalError(
                      "Busque primeiro o CEP da sua rua para preencher o endereço certinho.",
                    );
                    modalCepInputRef.current?.focus();
                    return;
                  }
                  if (!street.trim() || !addressNumber.trim()) {
                    setAddressModalError("Informe a rua e o número da casa.");
                    modalNumberInputRef.current?.focus();
                    return;
                  }
                  if (!neighborhood.trim() || !cityUf.trim()) {
                    setAddressModalError("Confira o bairro e a cidade/UF.");
                    return;
                  }
                  if (pinCheckpoint.required && !activeVerifiedPin && effectiveAddressCoords) {
                    setAddressModalError(
                      "Confirme o pino no mapa na entrada correta antes de continuar.",
                    );
                    return;
                  }
                  setAddressModalError(null);
                  closeOverlay(() => setAddressModalOpen(false));
                }}
                className="adega-btn-primary mt-2 w-full rounded-full py-3 text-sm font-extrabold"
              >
                Confirmar Localização
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Help Button (hidden while product/cart/tracking modal is open to avoid overlapping action buttons) */}
      {!trackingSheetOpen && !selectedProduct && !cartOpen && (
        <a
          href="https://wa.me/5519989141718?text=Ol%C3%A1%2C%20estou%20no%20app%20da%20Adega%20da%20Vila%20e%20gostaria%20de%20tirar%20uma%20d%C3%BAvida!"
          target="_blank"
          rel="noreferrer"
          title="Falar com a Adega no WhatsApp"
          className={`fixed right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition-transform hover:scale-110 active:scale-95 md:bottom-6 md:right-6 ${trackingOrder
            ? count > 0
              ? "bottom-[198px]"
              : "bottom-[132px]"
            : count > 0
              ? "bottom-36"
              : "bottom-20"
            }`}
        >
          <svg
            viewBox="0 0 32 32"
            aria-hidden="true"
            className="h-7 w-7 fill-white"
          >
            <path d="M16.004 3C8.836 3 3 8.834 3 16c0 2.297.601 4.541 1.744 6.519L3 29l6.652-1.744A12.94 12.94 0 0 0 16.004 29C23.17 29 29 23.166 29 16S23.17 3 16.004 3zm0 23.77c-1.947 0-3.854-.522-5.515-1.509l-.395-.235-3.949 1.036 1.055-3.85-.257-.406A10.72 10.72 0 0 1 5.23 16c0-5.942 4.833-10.774 10.774-10.774 5.941 0 10.77 4.832 10.77 10.774 0 5.942-4.829 10.77-10.77 10.77zm5.908-8.067c-.324-.162-1.915-.945-2.212-1.053-.297-.108-.513-.162-.729.162s-.837 1.053-1.026 1.269c-.189.216-.378.243-.702.081-.324-.162-1.368-.504-2.606-1.608-.963-.859-1.613-1.92-1.802-2.244-.189-.324-.02-.499.142-.66.146-.145.324-.378.486-.567.162-.189.216-.324.324-.54.108-.216.054-.405-.027-.567-.081-.162-.729-1.755-.999-2.403-.263-.63-.53-.545-.729-.555-.189-.009-.405-.011-.621-.011s-.567.081-.864.405c-.297.324-1.134 1.107-1.134 2.7s1.161 3.132 1.323 3.348c.162.216 2.285 3.488 5.535 4.892.773.334 1.377.533 1.848.682.776.247 1.483.212 2.041.129.622-.093 1.915-.783 2.185-1.539.27-.756.27-1.404.189-1.539-.081-.135-.297-.216-.621-.378z" />
          </svg>
        </a>
      )}

      {/* Order Confirmed Screen / Modal */}
      {confirmedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setConfirmedOrder(null)}
        >
          <div
            className={`adega-card-premium w-full max-w-md animate-in fade-in zoom-in-95 duration-200 rounded-3xl p-6 ${isAwaitingOnlinePayment(confirmedOrder)
              ? "border-amber-500/45"
              : "border-emerald-500/45"
              }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center space-y-2">
              <div
                className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ring-1 ${isAwaitingOnlinePayment(confirmedOrder)
                  ? "bg-amber-500/20 text-amber-400 ring-amber-400/35"
                  : "bg-emerald-500/20 text-emerald-400 ring-emerald-400/35"
                  }`}
              >
                {isAwaitingOnlinePayment(confirmedOrder) ? (
                  <Clock className="h-9 w-9 animate-pulse" />
                ) : (
                  <CheckCircle2 className="h-10 w-10 animate-bounce" />
                )}
              </div>
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs font-black tracking-wide ${isAwaitingOnlinePayment(confirmedOrder)
                  ? "bg-amber-500/15 text-amber-300"
                  : "bg-emerald-500/15 text-emerald-400"
                  }`}
              >
                {isAwaitingOnlinePayment(confirmedOrder)
                  ? "AGUARDANDO CONFIRMAÇÃO"
                  : "PEDIDO CONFIRMADO"}
              </span>
              <h2 className="font-display text-xl font-black text-foreground">
                {isAwaitingOnlinePayment(confirmedOrder)
                  ? "Pagamento em análise pelo banco"
                  : "Seu pedido foi recebido!"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Código: <strong className="font-mono text-sm text-primary">{confirmedOrder.codigo}</strong>
              </p>
              {isAwaitingOnlinePayment(confirmedOrder) && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-semibold text-amber-200">
                    O pedido só será liberado para o motoboy assim que o Mercado Pago confirmar o pagamento.
                  </p>
                  {confirmedOrder.pagamento?.externalPaymentId && (
                    <button
                      type="button"
                      disabled={pixManualChecking}
                      onClick={() =>
                        void handleManualCheckPixPayment({
                          orderId: confirmedOrder.id,
                          mpPaymentId: confirmedOrder.pagamento!.externalPaymentId!,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 py-2 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-wait disabled:opacity-70"
                    >
                      {pixManualChecking ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Verificando pagamento...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Já paguei • Verificar agora</span>
                        </>
                      )}
                    </button>
                  )}
                  {pixManualFeedback && (
                    <p role="status" className="text-[11px] font-semibold text-amber-200">
                      {pixManualFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>

            {notifSupported && notifPermission !== "granted" && (
              <div className="mt-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">
                    {notifPermission === "denied"
                      ? "Notificações bloqueadas no navegador — libere no cadeado da URL para receber aviso de entrega."
                      : "Ative as notificações para receber aviso quando o motoboy sair e chegar perto."}
                  </span>
                  {notifPermission !== "denied" && (
                    <button
                      type="button"
                      onClick={() => void requestBrowserNotifications()}
                      className="adega-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      <span>Ligar avisos</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="adega-inset mt-4 space-y-3 rounded-2xl p-3.5 text-xs">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-bold text-foreground">Endereço de Entrega:</p>
                  <p className="text-muted-foreground">{confirmedOrder.cliente.endereco}</p>
                </div>
              </div>

              <div className="border-t border-white/15 pt-2 space-y-1">
                <p className="text-[10px] font-extrabold tracking-widest text-white/90 uppercase">
                  Itens solicitados:
                </p>
                {confirmedOrder.itens.map((it, idx) => (
                  <div key={`${confirmedOrder.id}-${it.productId}-${idx}`} className="flex justify-between font-bold text-white/95">
                    <span>{it.qty}x {it.name}</span>
                    <span className="tabular-price font-extrabold text-white">{brl(it.price * it.qty)}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 space-y-1">
                <div className="flex justify-between text-xs font-bold text-white/95">
                  <span>Subtotal</span>
                  <span className="tabular-price font-extrabold text-white">{brl(confirmedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-white/95">
                  <span>Taxa de entrega</span>
                  <span className="tabular-price font-extrabold text-amber-300">{brl(confirmedOrder.frete)}</span>
                </div>
                <div className="flex justify-between border-t border-white/15 pt-1.5 text-sm font-black text-white">
                  <span>
                    Total (
                    {confirmedOrder.metodoPgto === "PIX"
                      ? "Pix"
                      : confirmedOrder.metodoPgto === "PAGAR_NA_ENTREGA"
                        ? "Pagar na Entrega"
                        : confirmedOrder.pagamento?.gateway === "MERCADO_PAGO"
                          ? confirmedOrder.metodoPgto === "CARTAO_DEBITO"
                            ? "Débito Online • Mercado Pago"
                            : "Crédito Online • Mercado Pago"
                          : confirmedOrder.metodoPgto === "CARTAO_DEBITO"
                            ? "Débito na Entrega"
                            : "Crédito na Entrega"}
                    ):
                  </span>
                  <span className="tabular-price font-display text-primary">{brl(confirmedOrder.total)}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setPinnedOrderId(confirmedOrder.id);
                  setConfirmedOrder(null);
                  setOrdersOpen(true);
                }}
                className="adega-btn-emerald w-full rounded-2xl py-3.5 text-sm font-black"
              >
                Ver em Meus Pedidos
              </button>

              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                className="w-full rounded-2xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-bold text-muted-foreground transition hover:border-white/20 hover:text-foreground"
              >
                Voltar às Compras
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Termos de Uso / Privacidade / Trocas e Reembolso */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="adega-card-premium max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-primary/40 p-5 text-foreground sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 -mx-5 -mt-5 mb-4 flex items-center justify-between border-b border-white/10 bg-card/95 px-5 py-4 backdrop-blur-xl sm:-mx-6 sm:-mt-6 sm:px-6">
              <div>
                <h3 className="font-display text-base font-black text-white sm:text-lg">
                  {legalModal === "termos"
                    ? "Termos de Uso"
                    : legalModal === "privacidade"
                      ? "Política de Privacidade"
                      : legalModal === "pagamento"
                        ? "Pagamento & Segurança"
                        : "Política de Trocas e Reembolso"}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Adega da Vila • CNPJ 68.184.839/0001-60 • Atualizado em 23/12/2026
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setLegalModal(null)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-white/90">
              <p className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] text-muted-foreground">
                <strong className="text-foreground">Identificação:</strong> Adega da Vila • Comércio
                Varejista de Bebidas, CNPJ <strong className="text-foreground">68.184.839/0001-60</strong>,
                Rua Agnaldo Roberto Zanre, 550, Parque São Miguel, Hortolândia/SP. Atendimento pelo
                WhatsApp <strong className="text-foreground">(19) 98914-1718</strong>.
              </p>

              {legalModal === "termos" && (
                <>
                  <div>
                    <h4 className="font-bold text-primary">1. Quem pode comprar</h4>
                    <p>
                      A loja vende bebidas alcoólicas somente para maiores de 18 anos (Lei nº
                      13.106/2015). Podemos pedir documento com foto na entrega. Sem a comprovação,
                      os itens alcoólicos não serão entregues e o valor pago por eles será devolvido.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">2. Pedidos e preços</h4>
                    <p>
                      Os preços, produtos e a taxa de entrega aparecem antes da confirmação do
                      pedido. A taxa pode variar conforme a distância, o horário e a chuva. Os
                      produtos dependem de estoque: se algo faltar, avisaremos e você escolhe entre
                      substituir o item ou receber o valor de volta.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">3. Pagamento</h4>
                    <p>
                      Você pode pagar pelas opções exibidas no site, online (Mercado Pago) ou na
                      entrega. No pagamento online, o pedido só é liberado após a confirmação.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">4. Entrega</h4>
                    <p>
                      O prazo informado é uma estimativa. Informe o endereço correto e tenha um maior
                      de 18 anos para receber. Se a entrega atrasar muito ou não acontecer, você pode
                      cancelar e receber o valor de volta.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">5. Uso do site</h4>
                    <p>
                      É proibido fraudar pedidos, usar dados de terceiros ou tentar acessar áreas
                      restritas.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">6. Legislação</h4>
                    <p>
                      Estes termos seguem as leis brasileiras, em especial o Código de Defesa do
                      Consumidor, e não limitam nenhum direito garantido por elas.
                    </p>
                  </div>
                </>
              )}

              {legalModal === "privacidade" && (
                <>
                  <div>
                    <h4 className="font-bold text-primary">1. Dados que coletamos</h4>
                    <ul className="list-disc space-y-1 pl-4">
                      <li>Nome, telefone, endereço e CEP.</li>
                      <li>
                        Localização do aparelho, se você autorizar, para calcular e acompanhar a
                        entrega.
                      </li>
                      <li>Itens do pedido, forma e situação do pagamento.</li>
                      <li>
                        Informações guardadas no seu navegador, como cookies e identificação do
                        aparelho, para mostrar seus pedidos.
                      </li>
                    </ul>
                    <p className="mt-1.5">Os dados do cartão são tratados pelo Mercado Pago.</p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">2. Para que usamos</h4>
                    <p>
                      Para processar, cobrar, entregar, atender, evitar fraudes e cumprir obrigações
                      legais. As bases são a execução da compra, a obrigação legal, o legítimo
                      interesse na prevenção de fraudes e o consentimento para a localização.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">3. Com quem compartilhamos</h4>
                    <p>
                      Com o entregador e com os serviços que fazem a loja funcionar: Mercado Pago
                      (pagamentos), Supabase (banco de dados), Vercel (hospedagem) e serviços de
                      mapas e CEP (endereço). Alguns podem processar dados fora do Brasil. Não
                      vendemos seus dados.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">4. Guarda e segurança</h4>
                    <p>
                      Guardamos os dados pelo tempo necessário às finalidades acima e aos prazos
                      legais. Adotamos medidas de proteção, mas nenhum sistema é totalmente livre de
                      riscos.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">5. Seus direitos (LGPD, art. 18)</h4>
                    <p>
                      Você pode pedir confirmação e acesso aos dados, correção, exclusão,
                      portabilidade, informação sobre compartilhamento e revogação do consentimento
                      pelo WhatsApp (19) 98914-1718. Também pode reclamar à ANPD.
                    </p>
                  </div>
                </>
              )}

              {legalModal === "pagamento" && (
                <>
                  <div>
                    <h4 className="font-bold text-primary">1. Pagamento Online via Pix (Mercado Pago)</h4>
                    <p>
                      Ao escolher Pix na sacola, geramos um QR Code e código Copia e Cola oficial
                      pelo Mercado Pago. A confirmação é 100% automática e o pedido já entra em
                      separação assim que o banco aprova.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">2. Pagar na Entrega</h4>
                    <p>
                      Você também pode pagar na porta ao receber suas bebidas: o motoboy leva a
                      maquininha (Crédito, Débito ou Pix) ou recebe em dinheiro.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">3. Segurança (SSL / HTTPS) e LGPD</h4>
                    <p>
                      Todo o site trafega criptografado via SSL/HTTPS. Não armazenamos dados de
                      cartão e tratamos seus dados de entrega seguindo a Lei Geral de Proteção de
                      Dados (LGPD).
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">4. Estorno e Cancelamento</h4>
                    <p>
                      Se você cancelar um pedido pago via Pix antes da entrega, a devolução é
                      solicitada automaticamente pelo Mercado Pago para a mesma conta de origem.
                    </p>
                  </div>
                </>
              )}

              {legalModal === "reembolso" && (
                <>
                  <div>
                    <h4 className="font-bold text-primary">1. Confira na entrega</h4>
                    <p>
                      Confira os produtos ao receber. Se vier algo errado, avariado, violado ou
                      vencido, avise o entregador ou chame no WhatsApp (19) 98914-1718. Trocamos o
                      item ou devolvemos o valor, sem custo para você. A conferência na entrega não
                      retira seus direitos se o problema aparecer depois.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">2. Arrependimento</h4>
                    <p>
                      Nas compras feitas pelo site, você pode desistir em até 7 dias corridos após o
                      recebimento, sem precisar justificar (art. 49 do CDC), inclusive se pagou na
                      entrega. Devolva o produto sem consumo. Devolvemos o valor total pago,
                      incluindo a entrega.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">3. Produtos com defeito</h4>
                    <p>
                      Você pode reclamar em até 30 dias para produtos não duráveis, como bebidas e
                      alimentos, e 90 dias para duráveis. Defeito oculto conta a partir de quando for
                      percebido.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">4. Como recebe o reembolso</h4>
                    <ul className="list-disc space-y-1 pl-4">
                      <li>Pix: devolução para a conta que fez o pagamento.</li>
                      <li>
                        Cartão online ou na maquininha: estorno no mesmo cartão. O prazo para
                        aparecer depende da operadora.
                      </li>
                      <li>Dinheiro: devolução em dinheiro ou Pix, como você preferir.</li>
                    </ul>
                    <p className="mt-1.5">
                      Iniciamos o reembolso imediatamente após a confirmação do cancelamento ou da
                      devolução.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">5. Como pedir</h4>
                    <p>
                      Envie para o WhatsApp (19) 98914-1718 o número do pedido e o que aconteceu.
                      Fotos ajudam, mas não são obrigatórias para desistir.
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="adega-btn-primary mt-5 w-full rounded-2xl py-3 text-xs font-black"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Modal guia rápido de instalação do App (iPhone / Android fallback) */}
      {installGuideModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setInstallGuideModalOpen(false)}
        >
          <div
            className="adega-card-premium w-full max-w-sm rounded-3xl border-primary/45 p-6 text-foreground"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="Logo Adega da Vila"
                  className="h-10 w-10 rounded-xl border border-primary/60 object-cover shadow"
                />
                <div>
                  <h3 className="font-display text-base font-black text-white">
                    Instalar App Adega da Vila
                  </h3>
                  <p className="text-[11px] font-semibold text-primary">
                    Acesso em 1 toque na tela inicial
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar guia de instalação"
                onClick={() => setInstallGuideModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs font-semibold text-white/95">
              {isIosDevice ? (
                <>
                  <p className="text-amber-300 font-bold">No iPhone / Safari:</p>
                  <ol className="space-y-2 list-decimal pl-4">
                    <li>
                      Toque no botão <strong className="text-primary">Compartilhar</strong> (ícone de quadrado com seta para cima na barra do Safari).
                    </li>
                    <li>
                      Role para baixo e toque em <strong className="text-primary">Adicionar à Tela de Início</strong>.
                    </li>
                    <li>
                      Confirme em <strong className="text-primary">Adicionar</strong> no canto superior direito.
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="text-amber-300 font-bold">No Android / Chrome:</p>
                  <ol className="space-y-2 list-decimal pl-4">
                    <li>
                      Toque nos <strong className="text-primary">3 pontinhos (⋮)</strong> no canto superior direito do navegador.
                    </li>
                    <li>
                      Toque em <strong className="text-primary">Instalar aplicativo</strong> ou <strong className="text-primary">Adicionar à tela inicial</strong>.
                    </li>
                    <li>
                      Confirme em <strong className="text-primary">Instalar</strong> e pronto!
                    </li>
                  </ol>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setInstallGuideModalOpen(false)}
              className="adega-btn-primary mt-5 w-full rounded-2xl py-3 text-xs font-black"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
