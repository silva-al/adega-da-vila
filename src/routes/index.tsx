import { createFileRoute } from "@tanstack/react-router";
import {
  MapPin,
  ShoppingCart,
  ShieldCheck,
  QrCode,
  CreditCard,
  MessageCircle,
  Copy,
  Check,
  Sparkles,
  Search,
  Truck,
  ThermometerSnowflake,
  Lock,
  BellRing,
  Store,
  Bike,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import hero from "@/assets/hero-bebidas.jpg";
import AgeVerificationModal from "@/components/AgeVerificationModal";
import DriverPanel from "@/components/DriverPanel";
import {
  PRODUCTS,
  DELIVERY_ZONES,
  DEFAULT_DELIVERY_ZONE,
  brl,
  createNewOrder,
  useStore,
  type PaymentMethod,
} from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Adega da Vila • Gelada Já — Delivery de Bebidas (+18)" },
      {
        name: "description",
        content:
          "E-Commerce e Delivery de bebidas geladas com trava +18, Checkout Pix/Cartão, Rastreamento PostGIS e Geofencing de 500m via WhatsApp.",
      },
      {
        property: "og:title",
        content: "Adega da Vila • Gelada Já — Delivery de Bebidas (+18)",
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

const CATS = ["Todas", ...Array.from(new Set(PRODUCTS.map((p) => p.cat)))];
const AGE_STORAGE_KEY = "adega_age_verified_18";

type ActiveTab = "loja" | "entregador";

function Index() {
  const { orders } = useStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>("loja");
  const [isAdultConfirmed, setIsAdultConfirmed] = useState<boolean>(true);
  const [ageLoaded, setAgeLoaded] = useState(false);

  const [cat, setCat] = useState("Todas");
  const [search, setSearch] = useState("");
  const [selectedZoneId, setSelectedZoneId] = useState(
    DEFAULT_DELIVERY_ZONE.id,
  );
  const [customAddress, setCustomAddress] = useState(
    DEFAULT_DELIVERY_ZONE.label,
  );

  const [cart, setCart] = useState<Record<number, number>>({ 1: 2, 11: 1 });
  const [open, setOpen] = useState(false);

  // Checkout state
  const [customerName, setCustomerName] = useState("Carlos Eduardo");
  const [customerPhone, setCustomerPhone] = useState("5511998765432");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PIX");
  const [pixCopied, setPixCopied] = useState(false);
  const [cardNumber, setCardNumber] = useState("4532 •••• •••• 8891");
  const [cardHolder, setCardHolder] = useState("CARLOS E MENDES");
  const [cardExpiry, setCardExpiry] = useState("09/29");
  const [cardCvv, setCardCvv] = useState("842");
  const [orderSuccessToast, setOrderSuccessToast] = useState<string | null>(
    null,
  );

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

  const selectedZone =
    DELIVERY_ZONES.find((z) => z.id === selectedZoneId) ??
    DEFAULT_DELIVERY_ZONE;

  const list = useMemo(() => {
    return PRODUCTS.filter((p) => {
      const matchesCat = cat === "Todas" || p.cat === cat;
      const matchesSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.desc.toLowerCase().includes(search.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [cat, search]);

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
      const lines = items
        .map((i) => `${i.qty}x ${i.name} — ${brl(i.qty * i.price)}`)
        .join("\n");
      const msg = `🍺 *Pedido ${newOrder.codigo} — Adega da Vila*\nCliente: ${customerName}\n\n${lines}\n\nFrete (${selectedZone.distanciaKm}km): ${brl(fee)}\n*Total: ${brl(total)}*\n📍 Entrega: ${customAddress || selectedZone.label}`;
      window.open(
        `https://wa.me/${customerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`,
        "_blank",
      );
    }

    setCart({});
    setOpen(false);
    setOrderSuccessToast(
      `Pedido ${newOrder.codigo} confirmado via ${paymentMethod}! Acompanhe o entregador em tempo real.`,
    );
    setTimeout(() => setOrderSuccessToast(null), 6000);
  };

  const latestOrder = orders[0];

  return (
    <div className="min-h-screen pb-32 md:pb-24">
      {ageLoaded && !isAdultConfirmed && (
        <AgeVerificationModal onConfirm={handleConfirmAge} />
      )}

      {/* Top Navigation & Mode Switcher (Mobile-First Compact App Bar) */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">
              Adega<span className="text-primary">DaVila</span>
            </span>
            <button
              onClick={handleReopenAgeModal}
              title="Clique para testar a trava +18 novamente"
              className="inline-flex items-center gap-1 rounded-full bg-[#E74C3C]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#ff7b6b] ring-1 ring-[#E74C3C]/30 transition hover:bg-[#E74C3C]/25 sm:px-2.5 sm:py-1 sm:text-[11px]"
            >
              +18
            </button>
          </div>

          {/* Desktop Module Tabs (Hidden on mobile - moved to Bottom Nav) */}
          <div className="hidden items-center gap-1.5 rounded-full border bg-card p-1 md:flex">
            <button
              onClick={() => setActiveTab("loja")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === "loja"
                  ? "bg-primary text-primary-foreground shadow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              🛒 Loja Cliente
            </button>
            <button
              onClick={() => setActiveTab("entregador")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === "entregador"
                  ? "bg-primary text-primary-foreground shadow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              🛵 App Entregador (500m)
            </button>
          </div>

          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition active:scale-95 sm:px-5 sm:text-sm"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Carrinho ·</span>
            <span>{count}</span>
          </button>
        </div>

        {/* Location & Delivery Radius Bar (Compact Mobile-First) */}
        {activeTab === "loja" && (
          <div className="border-t bg-card/60">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2 text-xs sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF6B00]" />
                <select
                  value={selectedZoneId}
                  onChange={(e) => {
                    const zone =
                      DELIVERY_ZONES.find((z) => z.id === e.target.value) ??
                      DEFAULT_DELIVERY_ZONE;
                    setSelectedZoneId(zone.id);
                    setCustomAddress(zone.label);
                  }}
                  className="w-full max-w-full truncate rounded-lg border bg-background px-2 py-1.5 text-xs font-semibold text-foreground outline-none focus:border-primary sm:w-auto"
                >
                  {DELIVERY_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.label} ({z.distanciaKm} km • {brl(z.frete)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground sm:gap-4 sm:text-xs">
                <span className="rounded-full bg-accent/15 px-2 py-0.5 font-bold text-accent">
                  ⚡ {selectedZone.tempoMin}
                </span>
                <span className="hidden items-center gap-1 text-emerald-400 md:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5" /> TLS 1.3 & LGPD
                </span>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Toast Notification on Order Created */}
      {orderSuccessToast && (
        <div className="mx-auto mt-4 max-w-6xl px-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/50 bg-accent/15 px-5 py-3.5 text-sm font-bold text-accent">
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              {orderSuccessToast}
            </span>
            <button
              onClick={() => setActiveTab("entregador")}
              className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-extrabold text-accent-foreground"
            >
              Simular Rota & Geofence 500m →
            </button>
          </div>
        </div>
      )}

      {/* Render Selected Module */}
      {activeTab === "entregador" ? (
        <DriverPanel />
      ) : (
        <>
          {/* Hero Section (Compact on Mobile so catalog appears immediately) */}
          <section className="relative overflow-hidden">
            <img
              src={hero}
              alt="Bebidas geladas no gelo"
              className="absolute inset-0 h-full w-full object-cover opacity-40"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/25" />
            <div className="relative mx-auto max-w-6xl px-4 py-7 sm:px-5 md:py-20">
              <div className="mb-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="inline-block rounded-full bg-accent px-3 py-0.5 text-[11px] font-extrabold text-accent-foreground sm:px-3.5 sm:py-1 sm:text-xs">
                  ⚡ Entrega em {selectedZone.tempoMin}
                </span>
                <span className="inline-block rounded-full border border-white/15 bg-background/70 px-3 py-0.5 text-[11px] font-bold text-foreground backdrop-blur sm:px-3.5 sm:py-1 sm:text-xs">
                  🍺 -2°C • Alerta 500m
                </span>
              </div>
              <h1 className="max-w-2xl text-2xl font-extrabold leading-tight sm:text-4xl md:text-6xl">
                Bebida gelada na sua porta em minutos.
              </h1>
              <p className="mt-2 max-w-xl text-xs text-muted-foreground sm:mt-4 sm:text-base md:text-lg">
                Cervejas, destilados, vinhos e gelo com Pix instantâneo e aviso no
                WhatsApp quando o entregador estiver a 500m.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
                <a
                  href="#cardapio"
                  className="rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-glow transition active:scale-95 sm:px-7 sm:py-3.5 sm:text-sm"
                >
                  Ver Cardápio
                </a>
                <button
                  onClick={() => setActiveTab("entregador")}
                  className="rounded-full border border-white/20 bg-card/80 px-4 py-2.5 text-xs font-bold backdrop-blur transition hover:border-primary active:scale-95 sm:px-6 sm:py-3.5 sm:text-sm"
                >
                  🛵 App Entregador
                </button>
              </div>
            </div>
          </section>

          {/* Live Order Tracking Banner */}
          {latestOrder && (
            <section className="mx-auto max-w-6xl px-4 pt-3 sm:px-5 sm:pt-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-card p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <div className="flex items-start gap-3 sm:items-center">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/20 text-xl sm:h-11 sm:w-11 sm:text-2xl">
                    🛵
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-extrabold text-primary uppercase sm:text-xs">
                        Ao Vivo • {latestOrder.codigo}
                      </span>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold sm:text-[11px]">
                        {latestOrder.status}
                      </span>
                      {latestOrder.notificadoGeofence && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-accent sm:text-[11px]">
                          <BellRing className="h-3 w-3" /> 500m!
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <strong className="text-foreground">
                        {latestOrder.entregador?.nome}
                      </strong>{" "}
                      a{" "}
                      <strong className="text-primary">
                        {latestOrder.distanciaMetros}m
                      </strong>{" "}
                      de {latestOrder.cliente.endereco}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab("entregador")}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary/15 px-4 py-2 text-xs font-bold text-primary transition hover:bg-primary hover:text-primary-foreground sm:w-auto"
                >
                  <Truck className="h-4 w-4" />
                  Acompanhar / Geofence 500m
                </button>
              </div>
            </section>
          )}

          {/* Storefront Catalog */}
          <main id="cardapio" className="mx-auto max-w-6xl px-4 pt-5 sm:px-5 sm:pt-8">
            <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
              {/* Search first on mobile for fast thumb typing */}
              <div className="relative w-full sm:order-2 sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar cerveja, whisky, gelo..."
                  className="w-full rounded-full border bg-card py-2.5 pr-4 pl-10 text-sm outline-none focus:border-primary"
                />
              </div>

              {/* Horizontal Swipeable Category Pills */}
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none sm:order-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {CATS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCat(c)}
                    className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition active:scale-95 sm:text-sm ${
                      cat === c
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card hover:border-primary"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {list.map((p) => (
                <div
                  key={p.id}
                  className="group relative flex flex-col rounded-2xl border bg-card p-3 transition hover:border-primary sm:p-4"
                >
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold sm:mb-2 sm:text-[11px]">
                    <span className="truncate text-muted-foreground uppercase">
                      {p.cat}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-sky-500/15 px-1.5 py-0.5 text-sky-300 sm:gap-1 sm:px-2">
                      <ThermometerSnowflake className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      {p.temp}
                    </span>
                  </div>

                  <div className="mb-2.5 grid aspect-square place-items-center rounded-xl bg-muted text-5xl transition group-hover:scale-[1.02] sm:mb-3 sm:text-6xl">
                    {p.emoji}
                  </div>
                  <h3 className="text-sm font-semibold leading-tight sm:text-base">
                    {p.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground sm:text-xs">
                    {p.desc}
                  </p>

                  <div className="mt-auto flex flex-col gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between sm:pt-4">
                    <span className="text-base font-extrabold text-[#2ECC71] sm:text-lg">
                      {brl(p.price)}
                    </span>
                    {cart[p.id] ? (
                      <div className="flex items-center justify-between rounded-full bg-secondary/60 p-1 sm:justify-end sm:gap-2 sm:bg-transparent sm:p-0">
                        <button
                          aria-label="Remover"
                          onClick={() => change(p.id, -1)}
                          className="grid h-9 w-9 place-items-center rounded-full bg-secondary font-bold active:scale-95 sm:h-8 sm:w-8"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-sm font-bold">
                          {cart[p.id]}
                        </span>
                        <button
                          aria-label="Adicionar"
                          onClick={() => change(p.id, 1)}
                          className="grid h-9 w-9 place-items-center rounded-full bg-primary font-bold text-primary-foreground active:scale-95 sm:h-8 sm:w-8"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => change(p.id, 1)}
                        className="w-full rounded-xl bg-[#FF6B00] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#ff7b1a] active:scale-95 sm:w-auto sm:px-3.5 sm:py-2"
                      >
                        + ADICIONAR
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </main>
        </>
      )}

      {/* Floating Cart Bar (Positioned above Bottom Nav on Mobile) */}
      {count > 0 && !open && activeTab === "loja" && (
        <button
          onClick={() => setOpen(true)}
          className="fixed inset-x-4 bottom-20 z-20 mx-auto flex max-w-md items-center justify-between rounded-full bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-glow transition active:scale-95 md:bottom-5 md:px-6 md:py-4"
        >
          <span>Ver carrinho ({count} {count === 1 ? "item" : "itens"})</span>
          <span className="font-extrabold">{brl(subtotal)}</span>
        </button>
      )}

      {/* Mobile-First Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-3">
          <button
            onClick={() => setActiveTab("loja")}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold transition ${
              activeTab === "loja" ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <Store className="h-5 w-5" />
            <span>Cardápio</span>
          </button>

          <button
            onClick={() => setActiveTab("entregador")}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold transition ${
              activeTab === "entregador"
                ? "text-primary"
                : "text-muted-foreground"
            }`}
          >
            <Bike className="h-5 w-5" />
            <span>Entregador</span>
          </button>

          <button
            onClick={() => setOpen(true)}
            className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold text-muted-foreground transition hover:text-primary"
          >
            <div className="relative">
              <ShoppingCart className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-extrabold text-primary-foreground">
                  {count}
                </span>
              )}
            </div>
            <span>Carrinho</span>
          </button>
        </div>
      </nav>

      {/* Complete Checkout Drawer (Bottom Sheet on Mobile, Side Drawer on Desktop) */}
      {open && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-background/75 backdrop-blur-sm md:items-stretch md:justify-end"
          onClick={() => setOpen(false)}
        >
          <aside
            className="flex max-h-[92vh] w-full flex-col rounded-t-3xl border-t bg-card p-5 overflow-y-auto md:h-full md:max-h-none md:max-w-lg md:rounded-none md:border-t-0 md:border-l md:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile drag handle indicator */}
            <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-muted md:hidden" />

            <div className="mb-4 flex items-center justify-between border-b pb-3.5">
              <div>
                <h2 className="text-xl font-extrabold sm:text-2xl">
                  Finalizar Pedido
                </h2>
                <p className="text-[11px] text-muted-foreground sm:text-xs">
                  Checkout Seguro TLS 1.3 • Entrega Expressa (+18)
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Fechar carrinho"
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Fechar</span>
              </button>
            </div>

            {items.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                Seu carrinho está vazio. Adicione bebidas geladas para continuar!
              </p>
            ) : (
              <div className="flex flex-1 flex-col justify-between space-y-5">
                {/* Cart Items List */}
                <ul className="max-h-48 space-y-2.5 overflow-auto pr-1">
                  {items.map((i) => (
                    <li
                      key={i.id}
                      className="flex items-center gap-3 rounded-xl border bg-background p-2.5"
                    >
                      <span className="text-2xl">{i.emoji}</span>
                      <div className="flex-1 text-sm">
                        <p className="font-semibold leading-tight">{i.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {brl(i.price)} cada • Subtotal {brl(i.price * i.qty)}
                        </p>
                      </div>
                      <button
                        onClick={() => change(i.id, -1)}
                        className="h-7 w-7 rounded-full bg-secondary font-bold"
                      >
                        −
                      </button>
                      <span className="w-4 text-center text-sm font-bold">
                        {i.qty}
                      </span>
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
                    1. Dados para Entrega & Alerta Geofence 500m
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
                    2. Escolha a Forma de Pagamento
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
                      <span>Pix Instantâneo</span>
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
                      <span>Cartão Crédito</span>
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
                      <span>Via WhatsApp</span>
                    </button>
                  </div>

                  {/* Dynamic Payment Details Box */}
                  {paymentMethod === "PIX" && (
                    <div className="rounded-2xl border bg-background p-3.5 space-y-2.5">
                      <div className="flex items-center gap-3">
                        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-white p-1.5 text-black">
                          <QrCode className="h-12 w-12" />
                        </div>
                        <div className="space-y-1">
                          <span className="inline-block rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                            QR Code Dinâmico em Tempo Real
                          </span>
                          <p className="text-muted-foreground">
                            Aprovação imediata e liberação automática para o entregador mais próximo.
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
                              Pix Copia e Cola
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {paymentMethod === "CARTAO_CREDITO" && (
                    <div className="rounded-2xl border bg-background p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Gateway Stripe / Mercado Pago</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Lock className="h-3 w-3" /> Tokenizado TLS 1.3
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
                    <span>
                      Frete por Raio ({selectedZone.distanciaKm} km)
                    </span>
                    <span>{brl(fee)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-extrabold">
                    <span>Total a Pagar</span>
                    <span className="text-primary">{brl(total)}</span>
                  </div>

                  <button
                    disabled={!customAddress.trim()}
                    onClick={handleFinalizeOrder}
                    className="mt-2 w-full rounded-full bg-accent py-3.5 text-sm font-extrabold text-accent-foreground shadow-lg transition hover:opacity-95 disabled:opacity-40"
                  >
                    {paymentMethod === "PIX"
                      ? `Confirmar Pagamento Pix (${brl(total)})`
                      : paymentMethod === "CARTAO_CREDITO"
                        ? `Pagar com Cartão (${brl(total)})`
                        : `Enviar Pedido pelo WhatsApp (${brl(total)})`}
                  </button>
                  <p className="text-center text-[11px] text-muted-foreground">
                    🔞 Venda proibida para menores de 18 anos. Documento pode ser solicitado na entrega.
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
