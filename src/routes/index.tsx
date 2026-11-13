import { createFileRoute } from "@tanstack/react-router";
import {
  MapPin,
  ShoppingBag,
  QrCode,
  CreditCard,
  MessageCircle,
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
  Flame,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import hero from "@/assets/hero-bebidas.jpg";
import AgeVerificationModal from "@/components/AgeVerificationModal";
import {
  BRANDS,
  PRODUCTS,
  DELIVERY_ZONES,
  DEFAULT_DELIVERY_ZONE,
  brl,
  createNewOrder,
  useStore,
  type PaymentMethod,
  type Product,
} from "@/lib/store";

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

const CATS = [
  { id: "Todas", label: "Todas", emoji: "🔥" },
  { id: "Cervejas", label: "Cervejas", emoji: "🍺" },
  { id: "Brindar com Leveza", label: "Brindar com Leveza", emoji: "🌿" },
  { id: "Movimento e Energia", label: "Movimento e Energia", emoji: "⚡" },
  { id: "Curtir com os Amigos", label: "Curtir com os Amigos", emoji: "🍹" },
  { id: "Destilados", label: "Destilados", emoji: "🥃" },
  { id: "Vinhos", label: "Vinhos", emoji: "🍷" },
  { id: "Sem álcool", label: "Sem álcool", emoji: "🥤" },
  { id: "Conveniência", label: "Conveniência", emoji: "🧊" },
];

const AGE_STORAGE_KEY = "adega_age_verified_18";

function ProductCard({
  product: p,
  qty,
  onChange,
  compact = false,
}: {
  product: Product;
  qty: number;
  onChange: (id: number, delta: number) => void;
  compact?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const isSvg = p.image.endsWith(".svg");

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-card transition hover:border-primary/70 ${
        compact ? "w-[172px] shrink-0 sm:w-[196px]" : ""
      }`}
    >
      {/* Image Area */}
      <div
        className={`relative aspect-square w-full overflow-hidden ${
          isSvg ? "bg-white" : "bg-[#18181b]"
        }`}
      >
        {!imgError ? (
          <img
            src={p.image}
            alt={p.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className={`h-full w-full transition duration-300 group-hover:scale-105 ${
              isSvg ? "object-contain p-2.5" : "object-cover"
            }`}
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-6xl">{p.emoji}</div>
        )}

        {/* Top Badges */}
        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-1">
          {p.discountPct ? (
            <span className="rounded-md bg-[#E74C3C] px-2 py-0.5 text-[11px] font-extrabold text-white shadow">
              -{p.discountPct}%
            </span>
          ) : p.badge ? (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground shadow">
              {p.badge}
            </span>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-0.5 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-sky-300 backdrop-blur-sm">
            <ThermometerSnowflake className="h-2.5 w-2.5" />
            {p.temp}
          </span>
        </div>

        {/* Returnable bottle badge ("Apenas o Líquido") */}
        {p.returnable && (
          <span
            title="Garrafa retornável (Apenas o líquido)"
            className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[9px] font-extrabold text-white shadow"
          >
            ♻️ Retornável
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <span className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
          {p.cat}
        </span>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug sm:text-[15px]">
          {p.name}
        </h3>
        <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">{p.desc}</p>

        <div className="mt-auto pt-3">
          <div className="mb-2 flex items-baseline gap-1.5">
            <span className="text-base font-extrabold text-foreground sm:text-lg">
              {brl(p.price)}
            </span>
            {p.originalPrice && (
              <span className="text-[11px] text-muted-foreground line-through">
                {brl(p.originalPrice)}
              </span>
            )}
          </div>

          {qty > 0 ? (
            <div className="flex items-center justify-between rounded-xl border border-primary/40 bg-primary/10 p-1">
              <button
                aria-label="Remover"
                onClick={() => onChange(p.id, -1)}
                className="grid h-8 w-8 place-items-center rounded-lg bg-secondary font-bold text-foreground transition active:scale-95"
              >
                −
              </button>
              <span className="text-sm font-extrabold text-primary">{qty}</span>
              <button
                aria-label="Adicionar"
                onClick={() => onChange(p.id, 1)}
                className="grid h-8 w-8 place-items-center rounded-lg bg-primary font-bold text-primary-foreground transition active:scale-95"
              >
                +
              </button>
            </div>
          ) : (
            <button
              onClick={() => onChange(p.id, 1)}
              className="w-full rounded-xl bg-primary py-2.5 text-xs font-extrabold text-primary-foreground transition hover:brightness-110 active:scale-95"
            >
              + Adicionar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Index() {
  const { orders } = useStore();
  const [isAdultConfirmed, setIsAdultConfirmed] = useState<boolean>(true);
  const [ageLoaded, setAgeLoaded] = useState(false);

  const [cat, setCat] = useState("Todas");
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [selectedZoneId, setSelectedZoneId] = useState(DEFAULT_DELIVERY_ZONE.id);
  const [customAddress, setCustomAddress] = useState(DEFAULT_DELIVERY_ZONE.label);

  const [cart, setCart] = useState<Record<number, number>>({ 1: 2, 11: 1 });
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);

  // Checkout state
  const [customerName, setCustomerName] = useState("Carlos Eduardo");
  const [customerPhone, setCustomerPhone] = useState("5511998765432");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PIX");
  const [pixCopied, setPixCopied] = useState(false);
  const [cardNumber, setCardNumber] = useState("4532 •••• •••• 8891");
  const [cardHolder, setCardHolder] = useState("CARLOS E MENDES");
  const [cardExpiry, setCardExpiry] = useState("09/29");
  const [cardCvv, setCardCvv] = useState("842");
  const [orderSuccessToast, setOrderSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AGE_STORAGE_KEY);
      setIsAdultConfirmed(saved === "true");
    } catch {
      setIsAdultConfirmed(false);
    }
    setAgeLoaded(true);
  }, []);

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

  const selectedZone = DELIVERY_ZONES.find((z) => z.id === selectedZoneId) ?? DEFAULT_DELIVERY_ZONE;

  const recomendados = useMemo(
    () => PRODUCTS.filter((p) => p.section === "recomendados"),
    [],
  );
  const levezaProducts = useMemo(
    () => PRODUCTS.filter((p) => p.section === "leveza"),
    [],
  );
  const energiaProducts = useMemo(
    () => PRODUCTS.filter((p) => p.section === "energia"),
    [],
  );
  const curtirProducts = useMemo(
    () => PRODUCTS.filter((p) => p.section === "curtir"),
    [],
  );

  const list = useMemo(() => {
    return PRODUCTS.filter((p) => {
      const matchesCat = cat === "Todas" || p.cat === cat;
      const matchesBrand = !selectedBrand || p.brand === selectedBrand;
      const matchesSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.desc.toLowerCase().includes(search.toLowerCase()) ||
        p.cat.toLowerCase().includes(search.toLowerCase()) ||
        (p.brand?.toLowerCase().includes(search.toLowerCase()) ?? false);
      return matchesCat && matchesBrand && matchesSearch;
    });
  }, [cat, selectedBrand, search]);

  const items = useMemo(
    () =>
      PRODUCTS.filter((p) => cart[p.id]).map((p) => ({
        ...p,
        qty: cart[p.id] ?? 0,
      })),
    [cart],
  );

  const count = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const fee = selectedZone.frete;
  const total = subtotal + fee;

  const pixPayload = useMemo(() => {
    const val = total.toFixed(2);
    return `00020126580014BR.GOV.BCB.PIX0136adega-da-vila-pix@pagamentos.com.br520400005303986540${val.length}${val}5802BR5913ADEGA DA VILA6009SAO PAULO62070503***6304ABCD`;
  }, [total]);

  const change = (id: number, d: number) =>
    setCart((c) => {
      const q = Math.max(0, (c[id] ?? 0) + d);
      const n = { ...c, [id]: q };
      if (!q) delete n[id];
      return n;
    });

  const handleFinalizeOrder = () => {
    if (items.length === 0) return;

    const newOrder = createNewOrder({
      nome: customerName,
      telefone: customerPhone,
      endereco: customAddress.trim() || selectedZone.label,
      lat: selectedZone.lat,
      lng: selectedZone.lng,
      metodoPgto: paymentMethod,
      subtotal,
      frete: fee,
      distanciaKm: selectedZone.distanciaKm,
      itens: items.map((i) => ({
        productId: i.id,
        name: i.name,
        price: i.price,
        qty: i.qty,
        emoji: i.emoji,
      })),
    });

    if (paymentMethod === "WHATSAPP") {
      const lines = items.map((i) => `${i.qty}x ${i.name} — ${brl(i.qty * i.price)}`).join("\n");
      const msg = `🍺 *Pedido ${newOrder.codigo} — Adega da Vila*\nCliente: ${customerName}\n\n${lines}\n\nFrete (${selectedZone.distanciaKm}km): ${brl(fee)}\n*Total: ${brl(total)}*\n📍 Entrega: ${customAddress || selectedZone.label}`;
      window.open(
        `https://wa.me/${customerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`,
        "_blank",
      );
    }

    setCart({});
    setCartOpen(false);
    setOrderSuccessToast(
      `Pedido ${newOrder.codigo} confirmado! Já estamos separando suas geladas.`,
    );
    setTimeout(() => setOrderSuccessToast(null), 6000);
  };

  const latestOrder = orders[0];

  return (
    <div className="min-h-screen pb-28 md:pb-16">
      {ageLoaded && !isAdultConfirmed && <AgeVerificationModal onConfirm={handleConfirmAge} />}

      {/* App-style Sticky Header */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            {/* Brand + Address */}
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex shrink-0 items-center gap-2">
                <img
                  src="/logo.png"
                  alt="Logo Adega da Vila"
                  className="h-9 w-9 rounded-full border border-primary/50 object-cover shadow-sm sm:h-10 sm:w-10"
                />
                <span className="font-display text-lg font-extrabold tracking-tight sm:text-xl">
                  Adega<span className="text-primary">DaVila</span>
                </span>
                <button
                  onClick={handleReopenAgeModal}
                  title="Verificação +18"
                  className="rounded-full bg-[#E74C3C]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#ff7b6b] ring-1 ring-[#E74C3C]/30 transition hover:bg-[#E74C3C]/25"
                >
                  +18
                </button>
              </div>

              {/* Desktop Address Selector */}
              <div className="hidden min-w-0 flex-1 items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 md:flex md:max-w-sm">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                <select
                  value={selectedZoneId}
                  onChange={(e) => {
                    const zone =
                      DELIVERY_ZONES.find((z) => z.id === e.target.value) ?? DEFAULT_DELIVERY_ZONE;
                    setSelectedZoneId(zone.id);
                    setCustomAddress(zone.label);
                  }}
                  className="w-full truncate bg-transparent text-xs font-semibold text-foreground outline-none"
                >
                  {DELIVERY_ZONES.map((z) => (
                    <option key={z.id} value={z.id} className="bg-card text-foreground">
                      {z.label} ({brl(z.frete)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-2">
              {latestOrder && (
                <button
                  onClick={() => setOrdersOpen(true)}
                  className="hidden items-center gap-1.5 rounded-full border bg-card px-3.5 py-2 text-xs font-bold text-foreground transition hover:border-primary sm:inline-flex"
                >
                  <ReceiptText className="h-3.5 w-3.5 text-primary" />
                  <span>Meus Pedidos</span>
                </button>
              )}

              <button
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground shadow-sm transition hover:brightness-110 active:scale-95 sm:px-5 sm:text-sm"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{count > 0 ? `${count} · ${brl(subtotal)}` : "Sacola"}</span>
              </button>
            </div>
          </div>

          {/* Mobile Address Bar + Search Bar */}
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center justify-between gap-2 rounded-xl border bg-card/80 px-3 py-1.5 text-xs md:hidden">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                <select
                  value={selectedZoneId}
                  onChange={(e) => {
                    const zone =
                      DELIVERY_ZONES.find((z) => z.id === e.target.value) ?? DEFAULT_DELIVERY_ZONE;
                    setSelectedZoneId(zone.id);
                    setCustomAddress(zone.label);
                  }}
                  className="w-full truncate bg-transparent font-semibold text-foreground outline-none"
                >
                  {DELIVERY_ZONES.map((z) => (
                    <option key={z.id} value={z.id} className="bg-card text-foreground">
                      {z.label} ({brl(z.frete)})
                    </option>
                  ))}
                </select>
              </div>
              <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">
                ⚡ {selectedZone.tempoMin}
              </span>
            </div>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="O que vamos beber hoje? Ex: cerveja, whisky, gelo..."
                className="w-full rounded-full border bg-card py-2.5 pr-9 pl-10 text-sm outline-none transition focus:border-primary"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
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
        <div className="mx-auto mt-3 max-w-6xl px-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/50 bg-accent/15 px-4 py-3 text-xs font-bold text-accent sm:text-sm">
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              {orderSuccessToast}
            </span>
            <button
              onClick={() => setOrdersOpen(true)}
              className="rounded-xl bg-accent px-3 py-1.5 text-xs font-extrabold text-accent-foreground"
            >
              Ver status →
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-5 sm:pt-6">
        {/* Promo Hero Banner (App Style) */}
        {!search && cat === "Todas" && (
          <section className="relative mb-6 overflow-hidden rounded-3xl border bg-card">
            <img
              src={hero}
              alt="Bebidas geladas no gelo"
              className="absolute inset-0 h-full w-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/20" />
            <div className="relative flex flex-col justify-between gap-4 p-5 sm:p-8 md:flex-row md:items-center">
              <div className="max-w-xl">
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-0.5 text-[11px] font-extrabold text-primary-foreground">
                    ⚡ Entrega em {selectedZone.tempoMin}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-3 py-0.5 text-[11px] font-bold text-sky-300 backdrop-blur">
                    <ThermometerSnowflake className="h-3 w-3" />
                    Trincando a -2°C
                  </span>
                </div>
                <h1 className="text-2xl font-extrabold leading-tight sm:text-4xl">
                  Sua bebida gelada em minutos.
                </h1>
                <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">
                  Cervejas, destilados, vinhos e conveniência no precinho de adega com Pix
                  instantâneo.
                </p>
              </div>

              <div className="flex items-center gap-4">
                <img
                  src="/logo.png"
                  alt="Adega da Vila"
                  className="hidden h-28 w-28 rounded-full border-2 border-primary/60 object-cover shadow-glow md:block"
                />
                <a
                  href="#catalogo"
                  className="inline-flex w-fit items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-extrabold text-primary-foreground shadow-glow transition hover:brightness-110 active:scale-95 sm:px-6 sm:py-3 sm:text-sm"
                >
                  <Flame className="h-4 w-4" />
                  Pedir Agora
                </a>
              </div>
            </div>
          </section>
        )}

        {/* Active Customer Order Status Strip (No Driver App UI) */}
        {latestOrder && (
          <section className="mb-6">
            <button
              onClick={() => setOrdersOpen(true)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-card px-4 py-3 text-left transition hover:border-primary"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-primary">
                      Pedido {latestOrder.codigo}
                    </span>
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">
                      {latestOrder.status === "EM_ROTA"
                        ? "Saiu para entrega"
                        : latestOrder.status === "PROXIMO_500M"
                          ? "Chegando!"
                          : latestOrder.status === "ENTREGUE"
                            ? "Entregue"
                            : "Em preparo"}
                    </span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    Entrega em {latestOrder.cliente.endereco}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-bold text-primary">Detalhes →</span>
            </button>
          </section>
        )}

        {/* Grandes Marcas (Logo acima para o cliente escolher) */}
        <section className="mb-6">
          <div className="mb-2.5 flex items-baseline justify-between">
            <div>
              <h2 className="text-lg font-extrabold sm:text-xl">Cerveja Gelada</h2>
              <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                Grandes Marcas
              </p>
            </div>
            {selectedBrand && (
              <button
                onClick={() => setSelectedBrand(null)}
                className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary transition hover:bg-primary/25"
              >
                Marca: {selectedBrand} ✕
              </button>
            )}
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
            {BRANDS.map((b) => {
              const active = selectedBrand === b.id;
              return (
                <button
                  key={b.id}
                  onClick={() => setSelectedBrand(active ? null : b.id)}
                  aria-label={`Filtrar por ${b.name}`}
                  className={`group flex shrink-0 flex-col items-center gap-1.5 transition active:scale-95 ${
                    active ? "opacity-100" : "opacity-90 hover:opacity-100"
                  }`}
                >
                  <div
                    className={`h-20 w-20 overflow-hidden rounded-2xl border-2 transition sm:h-24 sm:w-24 ${
                      active
                        ? "border-primary ring-2 ring-primary/40 shadow-glow"
                        : "border-transparent group-hover:border-primary/50"
                    }`}
                  >
                    <img src={b.image} alt={b.name} className="h-full w-full object-cover" />
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  >
                    {b.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Category Strip */}
        <section className="mb-6">
          <p className="mb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
            Explorar Categoria
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {CATS.map((c) => {
              const active = cat === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCat(c.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition active:scale-95 sm:text-sm ${
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "bg-card text-foreground hover:border-primary/60"
                  }`}
                >
                  <span className="text-base">{c.emoji}</span>
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Curated App Sections from Screenshots */}
        {cat === "Todas" && !selectedBrand && !search.trim() && (
          <div className="mb-8 space-y-8">
            {/* RECOMENDADOS PRA VOCÊ */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-extrabold tracking-wider text-muted-foreground uppercase sm:text-sm">
                  Recomendados pra Você
                </h2>
                <button
                  onClick={() => setCat("Cervejas")}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  Ver todas →
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
                {recomendados.map((p) => (
                  <ProductCard
                    key={`rec-${p.id}`}
                    product={p}
                    qty={cart[p.id] ?? 0}
                    onChange={change}
                    compact
                  />
                ))}
              </div>
            </section>

            {/* BRINDAR COM LEVEZA */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-extrabold tracking-wider text-muted-foreground uppercase sm:text-sm">
                  Brindar com Leveza
                </h2>
                <button
                  onClick={() => setCat("Brindar com Leveza")}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  Ver todas →
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
                {levezaProducts.map((p) => (
                  <ProductCard
                    key={`lev-${p.id}`}
                    product={p}
                    qty={cart[p.id] ?? 0}
                    onChange={change}
                    compact
                  />
                ))}
              </div>
            </section>

            {/* MOVIMENTO E ENERGIA */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-extrabold tracking-wider text-muted-foreground uppercase sm:text-sm">
                  Movimento e Energia
                </h2>
                <button
                  onClick={() => setCat("Movimento e Energia")}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  Ver todas →
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
                {energiaProducts.map((p) => (
                  <ProductCard
                    key={`ene-${p.id}`}
                    product={p}
                    qty={cart[p.id] ?? 0}
                    onChange={change}
                    compact
                  />
                ))}
              </div>
            </section>

            {/* CURTIR COM OS AMIGOS */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-extrabold tracking-wider text-muted-foreground uppercase sm:text-sm">
                  Curtir com os Amigos
                </h2>
                <button
                  onClick={() => setCat("Curtir com os Amigos")}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  Ver todas →
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
                {curtirProducts.map((p) => (
                  <ProductCard
                    key={`cur-${p.id}`}
                    product={p}
                    qty={cart[p.id] ?? 0}
                    onChange={change}
                    compact
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Full Catalog */}
        <section id="catalogo">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-extrabold sm:text-xl">
              {selectedBrand
                ? `Produtos ${selectedBrand}`
                : cat === "Todas"
                  ? "Todo o Cardápio"
                  : cat}
            </h2>
            <span className="text-xs text-muted-foreground">
              {list.length} {list.length === 1 ? "produto" : "produtos"}
            </span>
          </div>

          {list.length === 0 ? (
            <div className="rounded-2xl border bg-card p-10 text-center">
              <p className="text-sm font-semibold text-muted-foreground">
                Nenhuma bebida encontrada com esses filtros.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setCat("Todas");
                  setSelectedBrand(null);
                }}
                className="mt-3 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
              >
                Ver todo o cardápio
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {list.map((p) => (
                <ProductCard key={p.id} product={p} qty={cart[p.id] ?? 0} onChange={change} />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Store Footer */}
      <footer className="mx-auto mt-10 max-w-6xl border-t px-4 py-6 text-xs text-muted-foreground sm:px-5">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Adega da Vila"
              className="h-10 w-10 rounded-full border border-primary/40 object-cover"
            />
            <div>
              <p className="font-bold text-foreground">
                Adega da Vila • Comércio Varejista de Bebidas
              </p>
              <p>Rua Agnaldo Roberto Zanre, 550 — Parque São Miguel, Hortolândia</p>
            </div>
          </div>
          <a
            href="https://instagram.com/adegadavila19"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border bg-card px-3.5 py-1.5 font-semibold text-primary transition hover:border-primary"
          >
            @adegadavila19
          </a>
        </div>
      </footer>

      {/* Floating Cart Bar (Desktop & Mobile above bottom nav) */}
      {count > 0 && !cartOpen && (
        <button
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-4 bottom-20 z-20 mx-auto flex max-w-md items-center justify-between rounded-full bg-primary px-5 py-3.5 text-sm font-extrabold text-primary-foreground shadow-glow transition hover:brightness-110 active:scale-95 md:bottom-6"
        >
          <span>
            Ver sacola ({count} {count === 1 ? "item" : "itens"})
          </span>
          <span>{brl(subtotal)}</span>
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          <button
            onClick={() => {
              setCat("Todas");
              setSearch("");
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
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-muted-foreground hover:text-foreground"
          >
            <Search className="h-5 w-5" />
            <span>Buscar</span>
          </button>

          <button
            onClick={() => setOrdersOpen(true)}
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-muted-foreground hover:text-foreground"
          >
            <ReceiptText className="h-5 w-5" />
            <span>Pedidos</span>
          </button>

          <button
            onClick={() => setCartOpen(true)}
            className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-muted-foreground hover:text-primary"
          >
            <div className="relative">
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-extrabold text-primary-foreground">
                  {count}
                </span>
              )}
            </div>
            <span>Sacola</span>
          </button>
        </div>
      </nav>

      {/* Customer Orders Modal (Simple tracking without Driver App) */}
      {ordersOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-background/75 backdrop-blur-sm md:items-center"
          onClick={() => setOrdersOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border bg-card p-5 md:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted md:hidden" />
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold">Meus Pedidos</h2>
              <button
                onClick={() => setOrdersOpen(false)}
                className="rounded-full border p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {orders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Você ainda não fez nenhum pedido hoje.
              </p>
            ) : (
              <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
                {orders.map((o) => (
                  <div key={o.id} className="rounded-2xl border bg-background p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-primary">Pedido {o.codigo}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                        <CheckCircle2 className="h-3 w-3" />
                        {o.status === "EM_ROTA"
                          ? "Saiu para entrega"
                          : o.status === "PROXIMO_500M"
                            ? "Chegando!"
                            : o.status === "ENTREGUE"
                              ? "Entregue"
                              : "Em preparo"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">📍 {o.cliente.endereco}</p>
                    <div className="border-t pt-2 text-xs space-y-1">
                      {o.itens.map((it) => (
                        <div
                          key={it.productId}
                          className="flex justify-between text-muted-foreground"
                        >
                          <span>
                            {it.qty}x {it.name}
                          </span>
                          <span>{brl(it.price * it.qty)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between border-t pt-2 text-sm font-extrabold">
                      <span>Total ({o.metodoPgto})</span>
                      <span className="text-primary">{brl(o.total)}</span>
                    </div>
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
          className="fixed inset-0 z-40 flex items-end justify-center bg-background/75 backdrop-blur-sm md:items-stretch md:justify-end"
          onClick={() => setCartOpen(false)}
        >
          <aside
            className="flex max-h-[92vh] w-full flex-col overflow-y-auto rounded-t-3xl border-t bg-card p-5 md:h-full md:max-h-none md:max-w-lg md:rounded-none md:border-t-0 md:border-l md:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-muted md:hidden" />

            <div className="mb-4 flex items-center justify-between border-b pb-3.5">
              <div>
                <h2 className="text-xl font-extrabold sm:text-2xl">Sua Sacola</h2>
                <p className="text-[11px] text-muted-foreground sm:text-xs">
                  Entrega expressa • {selectedZone.tempoMin}
                </p>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                aria-label="Fechar sacola"
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Fechar</span>
              </button>
            </div>

            {items.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                Sua sacola está vazia. Adicione bebidas geladas para continuar!
              </p>
            ) : (
              <div className="flex flex-1 flex-col justify-between space-y-5">
                {/* Cart Items List */}
                <ul className="max-h-52 space-y-2.5 overflow-auto pr-1">
                  {items.map((i) => (
                    <li
                      key={i.id}
                      className="flex items-center gap-3 rounded-xl border bg-background p-2.5"
                    >
                      <img
                        src={i.image}
                        alt={i.name}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover bg-muted"
                      />
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="truncate font-semibold leading-tight">{i.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {brl(i.price)} • Subtotal {brl(i.price * i.qty)}
                        </p>
                      </div>
                      <button
                        onClick={() => change(i.id, -1)}
                        className="h-7 w-7 rounded-full bg-secondary font-bold"
                      >
                        −
                      </button>
                      <span className="w-4 text-center text-sm font-bold">{i.qty}</span>
                      <button
                        onClick={() => change(i.id, 1)}
                        className="h-7 w-7 rounded-full bg-primary font-bold text-primary-foreground"
                      >
                        +
                      </button>
                    </li>
                  ))}
                </ul>

                {/* Customer & Delivery Data */}
                <div className="space-y-3 border-t pt-4 text-xs">
                  <p className="font-bold tracking-wider text-muted-foreground uppercase">
                    1. Dados para Entrega
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Seu nome"
                      className="rounded-xl border bg-background px-3 py-2.5 outline-none focus:border-primary"
                    />
                    <input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="WhatsApp (ex: 5511999999999)"
                      className="rounded-xl border bg-background px-3 py-2.5 outline-none focus:border-primary"
                    />
                  </div>
                  <input
                    value={customAddress}
                    onChange={(e) => setCustomAddress(e.target.value)}
                    placeholder="Endereço completo de entrega"
                    className="w-full rounded-xl border bg-background px-3 py-2.5 outline-none focus:border-primary"
                  />
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-3 border-t pt-4 text-xs">
                  <p className="font-bold tracking-wider text-muted-foreground uppercase">
                    2. Forma de Pagamento
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("PIX")}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 font-bold transition ${
                        paymentMethod === "PIX"
                          ? "border-primary bg-primary/15 text-primary"
                          : "bg-background text-muted-foreground"
                      }`}
                    >
                      <QrCode className="h-4 w-4" />
                      <span>Pix</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("CARTAO_CREDITO")}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 font-bold transition ${
                        paymentMethod === "CARTAO_CREDITO"
                          ? "border-primary bg-primary/15 text-primary"
                          : "bg-background text-muted-foreground"
                      }`}
                    >
                      <CreditCard className="h-4 w-4" />
                      <span>Cartão</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("WHATSAPP")}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 font-bold transition ${
                        paymentMethod === "WHATSAPP"
                          ? "border-primary bg-primary/15 text-primary"
                          : "bg-background text-muted-foreground"
                      }`}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>WhatsApp</span>
                    </button>
                  </div>

                  {paymentMethod === "PIX" && (
                    <div className="space-y-2.5 rounded-2xl border bg-background p-3.5">
                      <div className="flex items-center gap-3">
                        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-white p-1.5 text-black">
                          <QrCode className="h-10 w-10" />
                        </div>
                        <div className="space-y-1">
                          <span className="inline-block rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                            Aprovação imediata
                          </span>
                          <p className="text-muted-foreground">
                            Copie o código Pix abaixo para finalizar seu pedido.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          readOnly
                          value={pixPayload}
                          className="flex-1 truncate rounded-lg border bg-card px-2.5 py-1.5 font-mono text-[10px] text-muted-foreground"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(pixPayload);
                            setPixCopied(true);
                            setTimeout(() => setPixCopied(false), 2000);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1.5 font-bold"
                        >
                          {pixCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copiar Pix
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {paymentMethod === "CARTAO_CREDITO" && (
                    <div className="space-y-2 rounded-2xl border bg-background p-3.5">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Cartão de Crédito</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Lock className="h-3 w-3" /> Pagamento Seguro
                        </span>
                      </div>
                      <input
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="Número do Cartão"
                        className="w-full rounded-lg border bg-card px-3 py-2 font-mono"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Titular"
                          className="col-span-1 rounded-lg border bg-card px-2.5 py-1.5"
                        />
                        <input
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/AA"
                          className="rounded-lg border bg-card px-2.5 py-1.5 font-mono"
                        />
                        <input
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="CVV"
                          className="rounded-lg border bg-card px-2.5 py-1.5 font-mono"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Totals & Submit */}
                <div className="space-y-2 border-t pt-4">
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Subtotal ({count} itens)</span>
                    <span>{brl(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Taxa de entrega ({selectedZone.distanciaKm} km)</span>
                    <span>{brl(fee)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-extrabold">
                    <span>Total</span>
                    <span className="text-primary">{brl(total)}</span>
                  </div>

                  <button
                    disabled={!customAddress.trim()}
                    onClick={handleFinalizeOrder}
                    className="mt-2 w-full rounded-full bg-primary py-3.5 text-sm font-extrabold text-primary-foreground shadow-lg transition hover:brightness-110 disabled:opacity-40"
                  >
                    {paymentMethod === "PIX"
                      ? `Confirmar Pedido Pix (${brl(total)})`
                      : paymentMethod === "CARTAO_CREDITO"
                        ? `Pagar com Cartão (${brl(total)})`
                        : `Enviar Pedido pelo WhatsApp (${brl(total)})`}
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
    </div>
  );
}
