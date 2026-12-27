import { useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  createInitialPaymentMetadata,
  isAwaitingOnlinePayment,
  prepareCancellationPaymentState,
  requestAutomaticRefund,
  type PaymentMetadata,
  type RefundRequestOptions,
} from "@/lib/payments";

export type OrderStatus =
  | "PENDENTE"
  | "PREPARANDO"
  | "EM_ROTA"
  | "PROXIMO_500M"
  | "ENTREGUE"
  | "CANCELADO";

export type PaymentMethod =
  | "PIX"
  | "CARTAO_CREDITO"
  | "CARTAO_DEBITO"
  | "PAGAR_NA_ENTREGA"
  | "WHATSAPP";

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  dataNasc: string;
  endereco: string;
  lat: number;
  lng: number;
  /** true = coordenada do GPS do celular do cliente (porta da casa) */
  localizacaoPrecisa?: boolean;
  accuracyMetros?: number;
  /** Valor para o qual o cliente precisa de troco em dinheiro (0 = não precisa / maquininha) */
  trocoPara?: number;
  criadoEm: string;
}

export interface Entregador {
  id: string;
  nome: string;
  cnh: string;
  veiculo: string;
  placa: string;
  disponivel: boolean;
  lat: number;
  lng: number;
  gpsAtualizadoEm?: string;
  gpsAccuracyMetros?: number;
  backgroundGeoAtivo: boolean;
  antiGpsFakeOk: boolean;
}

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  qty: number;
  emoji: string;
}

export interface WhatsAppNotificationLog {
  id: string;
  orderId: string;
  cacheKey: string;
  telefoneMascarado: string;
  telefoneReal: string;
  clienteNome: string;
  distanciaMetros: number;
  mensagem: string;
  disparadoEm: string;
}

export interface Pedido {
  id: string;
  codigo: string;
  clienteId: string;
  cliente: Usuario;
  entregadorId?: string;
  entregador?: Entregador;
  status: OrderStatus;
  subtotal: number;
  frete: number;
  total: number;
  metodoPgto: PaymentMethod;
  pagamento?: PaymentMetadata;
  itens: OrderItem[];
  distanciaMetros: number;
  notificadoGeofence: boolean;
  criadoEm: string;
}

export interface Brand {
  id: string;
  name: string;
  image: string;
  banner?: string;
}

export const BRANDS: Brand[] = [
  { id: "Copão de 10", name: "Copão de 10", image: "/brands/copao-de-10.svg" },
  { id: "Ice", name: "Ice", image: "/brands/ice.svg" },
  { id: "Spaten", name: "Spaten", image: "/brands/spaten.svg", banner: "/brands/spaten-banner.svg" },
  { id: "Heineken", name: "Heineken", image: "/brands/heineken.svg" },
  { id: "Corona", name: "Corona", image: "/brands/corona.svg" },
  { id: "Brahma", name: "Brahma", image: "/brands/brahma.svg" },
  { id: "Skol", name: "Skol", image: "/brands/skol.svg" },
  { id: "Original", name: "Original", image: "/brands/original.svg" },
  { id: "Antarctica", name: "Antarctica", image: "/brands/antarctica.svg" },
  { id: "Bohemia", name: "Bohemia", image: "/brands/bohemia.svg" },
  { id: "Budweiser", name: "Budweiser", image: "/brands/budweiser.svg" },
  { id: "Beck's", name: "Beck's", image: "/brands/becks.svg" },
];

export type ProductSection =
  | "recomendados"
  | "ofertas"
  | "cervejas"
  | "retornaveis"
  | "zero"
  | "packs"
  | "combos"
  | "destilados"
  | "vinhos"
  | "drinks"
  | "energeticos"
  | "refris"
  | "snacks"
  | "conveniencia";

export interface CategoryTile {
  id: string;
  label: string;
  images: string[];
  badge?: string;
}

export const CATEGORIES: CategoryTile[] = [
  {
    id: "Todas",
    label: "Tudo",
    images: [
      "/products/red-label-1l.png?v=8",
      "/products/spaten-350.png?v=8",
      "/products/guarana-2l.png?v=8",
      "/products/redbull-melancia-250.png?v=8",
      "/products/doritos-75g.png?v=8",
    ],
  },
  {
    id: "Cervejas",
    label: "Cerveja Gelada",
    images: [
      "/products/corona-330.png?v=8",
      "/products/spaten-350.png?v=8",
      "/products/brahma-350.png?v=8",
      "/products/original-350.png?v=8",
      "/products/stella-330.png?v=8",
    ],
  },
  {
    id: "Retornáveis",
    label: "Retornáveis",
    images: [
      "/products/brahma-300.png?v=8",
      "/products/skol-300.png?v=8",
      "/products/antarctica-300.png?v=8",
      "/products/original-600.png?v=8",
    ],
    badge: "♻️",
  },
  { id: "Combos", label: "Combos • Brindar com Amigos", images: ["/products/red-label-1l.png?v=8", "/products/absolut-1l.png?v=8", "/products/beefeater-750.png?v=8"], badge: "COMBO" },
  {
    id: "Copão de 10",
    label: "Copão de 10",
    images: ["/products/copao-de-10.png?v=8", "/products/baly/baly-melancia.png?v=8"],
    badge: "R$ 10",
  },
  {
    id: "Ice",
    label: "Ice",
    images: [
      "/products/ice/smirnoff-ice-original.png?v=8",
      "/products/ice/smirnoff-ice-raspberry.png?v=8",
      "/products/ice/askov-ice-blueberry.png?v=8",
    ],
  },
  {
    id: "Energéticos",
    label: "Energéticos",
    images: [
      "/products/baly/baly-tropical.png?v=8",
      "/products/redbull-250.png?v=8",
      "/products/redbull-melancia-250.png?v=8",
    ],
  },
  { id: "Conveniência", label: "Conveniência", images: ["/products/gelo.png?v=8", "/products/carvao.png?v=8", "/products/lacta-caixa.png?v=8"] },
  { id: "Drinks Prontos", label: "Drinks Prontos", images: ["/products/beats-pink-269.png?v=8", "/products/beats-senses-ln.png?v=8", "/products/beats-red-269.png?v=8"] },
  { id: "Vinhos", label: "Vinhos", images: ["/products/vinho-pergola-suave.png?v=8"] },
  { id: "Salgadinhos", label: "Salgadinhos", images: ["/products/doritos-75g.png?v=8"] },
  { id: "Refri e Energ", label: "Refri e Energ", images: ["/products/guarana-2l.png?v=8", "/products/redbull-250.png?v=8", "/products/pepsi-black-350.png?v=8"] },
  { id: "Zero e Fit", label: "Zero e Fit", images: ["/products/skol-zero-350.png?v=8", "/products/corona-cero-330.png?v=8"] },
  { id: "Churrasco", label: "Churrasco", images: ["/products/carvao.png?v=8", "/products/pack-brahma-12.png?v=8"] },
  { id: "Packs", label: "Packs", images: ["/products/pack-brahma-12.png?v=8", "/products/pack-skol-15.png?v=8"] },
  { id: "Águas e Gelo", label: "Águas e Gelo", images: ["/products/agua-gas.png?v=8", "/products/gelo.png?v=8"] },
  {
    id: "Destilados",
    label: "Destilados",
    images: [
      "/products/chivas-12.png?v=8",
      "/products/absolut-1l.png?v=8",
      "/products/tanqueray-750.png?v=8",
      "/products/red-label-1l.png?v=8",
      "/products/beefeater-750.png?v=8",
      "/products/jack-daniels-1l.png?v=8",
    ],
  },
  { id: "Chocolates", label: "Chocolates", images: ["/products/lacta-caixa.png?v=8", "/products/bis-aoleite.png?v=8"] },
];

export const HOME_SECTIONS: { id: ProductSection; title: string; catId: string }[] = [
  { id: "recomendados", title: "Recomendados para Você", catId: "Cervejas" },
  { id: "ofertas", title: "Ofertas & Black Friday", catId: "Ofertas" },
  { id: "cervejas", title: "Cervejas para Você", catId: "Cervejas" },
  { id: "retornaveis", title: "Retornáveis no Precinho", catId: "Retornáveis" },
  { id: "zero", title: "Zero e Fit para Você", catId: "Zero e Fit" },
  { id: "packs", title: "Pack Econômico", catId: "Packs" },
  { id: "combos", title: "Brindar com os Amigos • Garrafas & Combos", catId: "Combos" },
  { id: "destilados", title: "Destilados Selecionados", catId: "Destilados" },
  { id: "vinhos", title: "Festival de Vinhos", catId: "Vinhos" },
  { id: "drinks", title: "Drinks Prontos pro seu Rolê", catId: "Drinks Prontos" },
  { id: "energeticos", title: "Energético para Você", catId: "Energéticos" },
  { id: "refris", title: "Refris e Sucos para Você", catId: "Refri e Energ" },
  { id: "snacks", title: "Snacks e Chocolates", catId: "Chocolates" },
  { id: "conveniencia", title: "Águas, Gelo e Churrasco", catId: "Águas e Gelo" },
];

export function isReturnableProduct(p: Pick<Product, "name" | "desc" | "cat" | "returnable" | "section" | "sections">): boolean {
  return (
    Boolean(p.returnable) ||
    p.cat === "Retornáveis" ||
    p.section === "retornaveis" ||
    (p.sections?.includes("retornaveis") ?? false) ||
    /retorn[aá]vel|apenas o l[ií]quido/i.test(`${p.name} ${p.desc ?? ""}`)
  );
}

export function isZeroFitProduct(
  p: Pick<Product, "name" | "desc" | "cat" | "section" | "sections">,
): boolean {
  if (
    p.cat === "Zero e Fit" ||
    p.section === "zero" ||
    (p.sections?.includes("zero") ?? false)
  ) {
    return true;
  }
  const text = `${p.name} ${p.desc ?? ""}`;
  return /\bzero\b|\bcero\b|\b0[,.]0%?|sem\s+[aá]lcool|sem\s+a[çc][uú]car|sugar\s*free|sem\s+gl[uú]ten|baixa\s+caloria|\bpepsi\s+black\b|\bmichelob\s+ultra\b|\bamstel\s+ultra\b|\bdiet\b|\blight\b/i.test(
    text,
  );
}

const PACK_NAME_RE = /\b(pack|fardo|caixa)\b/i;

function normalizePackMatchTokens(s: string): string[] {
  const stop = new Set([
    "pack",
    "fardo",
    "caixa",
    "com",
    "unidades",
    "unidade",
    "un",
    "und",
    "long",
    "neck",
    "lata",
    "latas",
    "garrafa",
    "garrafas",
    "apenas",
    "liquido",
    "de",
    "da",
    "do",
    "das",
    "dos",
    "e",
    "o",
    "a",
    "em",
    "economico",
    "fechado",
    "gelada",
    "gelado",
  ]);
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter(
      (t) =>
        t.length >= 2 &&
        !stop.has(t) &&
        !/^\d+x$/.test(t) &&
        !/^\d+$/.test(t),
    );
}

export function isPackProduct(p: Pick<Product, "cat" | "name">): boolean {
  return p.cat === "Packs" || PACK_NAME_RE.test(p.name);
}

export function isExactPackForProduct(
  single: Pick<Product, "name">,
  pack: Pick<Product, "cat" | "name">,
): boolean {
  if (!isPackProduct(pack)) return false;
  const singleTokens = normalizePackMatchTokens(single.name);
  const packTokens = normalizePackMatchTokens(pack.name);
  if (singleTokens.length === 0 || packTokens.length === 0) return false;
  const singleSet = new Set(singleTokens);
  const packSet = new Set(packTokens);

  const singleWords = singleTokens.filter((t) => !/^\d/.test(t));
  const packWords = packTokens.filter((t) => !/^\d/.test(t));
  if (singleWords.length === 0 || packWords.length === 0) return false;

  const allSingleWordsInPack = singleWords.every((w) => packSet.has(w));
  const allPackWordsInSingle = packWords.every((w) => singleSet.has(w));
  if (!allSingleWordsInPack || !allPackWordsInSingle) return false;

  const singleVols = singleTokens.filter((t) => /^\d+(ml|l)$/.test(t));
  const packVols = packTokens.filter((t) => /^\d+(ml|l)$/.test(t));
  if (singleVols.length > 0 && packVols.length > 0) {
    return singleVols.some((v) => packSet.has(v));
  }
  return true;
}

export function getRelatedProductsForModal(
  selectedProduct: Product,
  catalogProducts: Product[],
  limit = 10,
): Product[] {
  const candidates = catalogProducts.filter((p) => p.id !== selectedProduct.id);
  const selectedIsPack = isPackProduct(selectedProduct);

  const isEssentialAddon = (p: Product) =>
    p.id === 11 || p.id === 12 || /\b(gelo|carv[aã]o)\b/i.test(p.name);

  // Sempre garantir Gelo e Carvão a partir da 4ª posição (índice 3+), sem ocupar os 3 primeiros slots
  const essentialAddons = [
    ...candidates.filter((p) => p.id === 11 || /\bgelo\b/i.test(p.name)),
    ...candidates.filter((p) => p.id === 12 || /\bcarv[aã]o\b/i.test(p.name)),
  ].filter((p, idx, arr) => arr.findIndex((x) => x.id === p.id) === idx);
  const essentialIds = new Set(essentialAddons.map((p) => p.id));

  let primaryOrdered: Product[];
  if (selectedIsPack) {
    const matchingSingles = candidates.filter(
      (p) => !isPackProduct(p) && !essentialIds.has(p.id) && isExactPackForProduct(p, selectedProduct),
    );
    const sameCategory = candidates.filter(
      (p) =>
        p.cat === selectedProduct.cat &&
        !essentialIds.has(p.id) &&
        !matchingSingles.includes(p),
    );
    const otherSingles = candidates.filter(
      (p) =>
        !isPackProduct(p) &&
        !essentialIds.has(p.id) &&
        !matchingSingles.includes(p) &&
        !sameCategory.includes(p),
    );
    primaryOrdered = [...matchingSingles, ...sameCategory, ...otherSingles];
  } else {
    // Apenas o pack EXATO do mesmo produto/sabor (nunca packs de outro sabor ou marca)
    const exactMatchingPacks = candidates.filter(
      (p) => !essentialIds.has(p.id) && isExactPackForProduct(selectedProduct, p),
    );
    const sameCategorySingles = candidates.filter(
      (p) => !isPackProduct(p) && !essentialIds.has(p.id) && p.cat === selectedProduct.cat,
    );
    const otherSingles = candidates.filter(
      (p) => !isPackProduct(p) && !essentialIds.has(p.id) && p.cat !== selectedProduct.cat,
    );
    primaryOrdered = [...exactMatchingPacks, ...sameCategorySingles, ...otherSingles];
  }

  // Deduplica primeiro os produtos principais e depois insere Gelo e Carvão a partir da 4ª posição (índice 3)
  const seen = new Set<string>();
  const primaryDeduped: Product[] = [];
  for (const p of primaryOrdered) {
    if (isEssentialAddon(p)) continue;
    const key = `${p.name.toLowerCase().replace(/\s+/g, " ").trim()}|${p.image}`;
    if (seen.has(key)) continue;
    seen.add(key);
    primaryDeduped.push(p);
    if (primaryDeduped.length >= limit) break;
  }

  const uniqueAddons: Product[] = [];
  for (const addon of essentialAddons) {
    const key = `${addon.name.toLowerCase().replace(/\s+/g, " ").trim()}|${addon.image}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueAddons.push(addon);
  }

  const insertAt = Math.min(3, primaryDeduped.length);
  const combined = [
    ...primaryDeduped.slice(0, insertAt),
    ...uniqueAddons,
    ...primaryDeduped.slice(insertAt),
  ];

  return combined.slice(0, limit);
}

export interface FlavorOption {
  name: string;
  image: string;
  accent?: string;
}

export interface Product {
  id: number;
  name: string;
  cat: string;
  brand?: string;
  section?: ProductSection;
  sections?: ProductSection[];
  returnable?: boolean;
  discountPct?: number;
  price: number;
  originalPrice?: number;
  comboPrice?: number;
  comboLabel?: string;
  comboIceCount?: number;
  comboIceFlavors?: string[];
  comboIceOptions?: FlavorOption[];
  comboBalyFlavors?: string[];
  comboBalyOptions?: FlavorOption[];
  ginFlavors?: FlavorOption[];
  badge?: string;
  image: string;
  emoji: string;
  desc: string;
  temp: string;
  featured?: boolean;
  /** false = desativado/indisponível no /admin (oculto na loja) */
  available?: boolean;
}

export interface DeliveryZone {
  id: string;
  label: string;
  bairro: string;
  distanciaKm: number;
  frete: number;
  tempoMin: string;
  lat: number;
  lng: number;
}

const NEARBY_R4_NEIGHBORHOODS = [
  "parque gabriel",
  "pq gabriel",
  "sao sebastiao",
  "remanso campineiro",
  "pinheiros",
  "parque hortolandia",
  "pq hortolandia",
  "olivio franceschini",
  "jatoba",
  "jd do monaco",
  "jardim do monaco",
];

function isNearbyR4Neighborhood(text?: string | null): boolean {
  if (!text) return false;
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return NEARBY_R4_NEIGHBORHOODS.some((b) => normalized.includes(b));
}

/**
 * Calcula a taxa de entrega conforme bairro próximo, horário e chuva:
 * - Se estiver chovendo: R$ 10,00
 * - Depois da 00:00 (sexta/sábado até 02:00, sem chuva): R$ 6,00
 * - Bairros próximos da loja (sem chuva e antes da 00:00): R$ 4,00
 * - Demais regiões (horário normal, sem chuva): R$ 5,00
 */
export function calculateDeliveryFeeByKm(
  _distanceKm: number,
  options?: { isAfterMidnight?: boolean; isRaining?: boolean; neighborhood?: string | null },
): number {
  if (options?.isRaining) return 10.0;
  if (options?.isAfterMidnight) return 6.0;
  if (isNearbyR4Neighborhood(options?.neighborhood)) return 4.0;
  return 5.0;
}

/**
 * Verifica se o horário atual em Brasília (America/Sao_Paulo) já passou da meia-noite (00:00 às 05:59).
 */
export function isAfterMidnightNow(now = new Date()): boolean {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      hour: "numeric",
      hourCycle: "h23",
    }).format(now);
    const hour = Number(hourStr) % 24;
    return Number.isFinite(hour) && hour >= 0 && hour < 6;
  } catch {
    const hour = now.getHours();
    return hour >= 0 && hour < 6;
  }
}

/**
 * Consulta o clima atual em Hortolândia-SP (Open-Meteo, sem chave de API)
 * para detectar chuva automaticamente.
 */
export async function fetchIsRainingHortolandia(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=-22.87269&longitude=-47.21411&current=rain,showers,weather_code&timezone=America%2FSao_Paulo",
      { signal: controller.signal },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as {
      current?: { rain?: number; showers?: number; weather_code?: number };
    };
    const rain = Number(data.current?.rain ?? 0);
    const showers = Number(data.current?.showers ?? 0);
    const code = Number(data.current?.weather_code ?? 0);
    const isRainWeatherCode =
      (code >= 51 && code <= 67) ||
      (code >= 80 && code <= 82) ||
      (code >= 95 && code <= 99);
    return rain > 0 || showers > 0 || isRainWeatherCode;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export const DEFAULT_DELIVERY_ZONE: DeliveryZone = {
  id: "parque-sao-miguel",
  label: "Rua Agnaldo Roberto Zanre, 550 - Parque São Miguel",
  bairro: "Parque São Miguel, Hortolândia",
  distanciaKm: 1.2,
  frete: calculateDeliveryFeeByKm(1.2),
  tempoMin: "15-22 min",
  lat: -22.87269,
  lng: -47.21411,
};

export const DELIVERY_ZONES: DeliveryZone[] = [
  DEFAULT_DELIVERY_ZONE,
  {
    id: "jardim-amanda",
    label: "Av. Santana, 800 - Jardim Amanda",
    bairro: "Jardim Amanda, Hortolândia",
    distanciaKm: 2.8,
    frete: calculateDeliveryFeeByKm(2.8),
    tempoMin: "20-28 min",
    lat: -22.8851,
    lng: -47.2245,
  },
  {
    id: "centro-hortolandia",
    label: "Rua Luiz Camilo de Camargo, 350 - Centro",
    bairro: "Centro, Hortolândia",
    distanciaKm: 3.1,
    frete: calculateDeliveryFeeByKm(3.1),
    tempoMin: "22-30 min",
    lat: -22.8583,
    lng: -47.2202,
  },
  {
    id: "jardim-rosolen",
    label: "Av. da Emancipação, 1500 - Jardim Rosolen",
    bairro: "Jardim Rosolen, Hortolândia",
    distanciaKm: 3.9,
    frete: calculateDeliveryFeeByKm(3.9),
    tempoMin: "25-35 min",
    lat: -22.8667,
    lng: -47.1984,
  },
];

export const PRODUCTS: Product[] = [
  // RECOMENDADOS & RETORNÁVEIS
  {
    id: 1,
    name: "Brahma 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Brahma",
    sections: ["recomendados", "retornaveis", "ofertas"],
    returnable: true,
    discountPct: 3,
    price: 2.59,
    originalPrice: 2.69,
    image: "/products/brahma-300.png",
    emoji: "🍺",
    desc: "Litrinho retornável trincando",
    temp: "-2°C",
    featured: true,
  },
  {
    id: 2,
    name: "Skol 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Skol",
    sections: ["recomendados", "retornaveis", "ofertas"],
    returnable: true,
    discountPct: 3,
    price: 2.59,
    originalPrice: 2.69,
    image: "/products/skol-300.png",
    emoji: "🍺",
    desc: "Litrinho retornável bem gelado",
    temp: "-2°C",
    featured: true,
  },
  {
    id: 3,
    name: "Antarctica Pilsen 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Antarctica",
    sections: ["recomendados", "retornaveis", "ofertas"],
    returnable: true,
    discountPct: 26,
    price: 1.99,
    originalPrice: 2.69,
    image: "/products/antarctica-300.png",
    emoji: "🍺",
    desc: "A Boa retornável no precinho",
    temp: "-2°C",
    featured: true,
  },
  {
    id: 13,
    name: "Original 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Original",
    sections: ["recomendados", "retornaveis"],
    returnable: true,
    price: 3.39,
    image: "/products/original-300.png",
    emoji: "🍺",
    desc: "Antarctica Original retornável",
    temp: "-2°C",
  },
  {
    id: 14,
    name: "Budweiser 350ml",
    cat: "Cervejas",
    brand: "Budweiser",
    sections: ["recomendados", "cervejas"],
    price: 4.39,
    image: "/products/budweiser-350.png",
    emoji: "🍺",
    desc: "Lata 350ml super gelada",
    temp: "-3°C",
  },
  {
    id: 15,
    name: "Budweiser 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Budweiser",
    sections: ["recomendados", "retornaveis"],
    returnable: true,
    price: 3.19,
    image: "/products/budweiser-300.png",
    emoji: "🍺",
    desc: "Litrinho retornável American Lager",
    temp: "-2°C",
  },
  {
    id: 16,
    name: "Michelob Ultra Lager 350ml",
    cat: "Cervejas",
    sections: ["recomendados", "cervejas"],
    price: 5.49,
    image: "/products/michelob-350.png",
    emoji: "🍺",
    desc: "Leve, baixa caloria e refrescante",
    temp: "-2°C",
  },
  {
    id: 17,
    name: "Original 350ml",
    cat: "Cervejas",
    brand: "Original",
    sections: ["recomendados", "cervejas", "ofertas"],
    discountPct: 4,
    price: 4.69,
    originalPrice: 4.89,
    image: "/products/original-350.png",
    emoji: "🍺",
    desc: "Lata 350ml trincando",
    temp: "-3°C",
  },
  {
    id: 18,
    name: "Brahma 350ml",
    cat: "Cervejas",
    brand: "Brahma",
    sections: ["recomendados", "cervejas"],
    price: 3.79,
    image: "/products/brahma-350.png",
    emoji: "🍺",
    desc: "Brahma Chopp lata 350ml",
    temp: "-3°C",
  },
  {
    id: 19,
    name: "Spaten 350ml",
    cat: "Cervejas",
    brand: "Spaten",
    sections: ["recomendados", "cervejas", "ofertas"],
    discountPct: 4,
    price: 4.69,
    originalPrice: 4.89,
    image: "/products/spaten-350.png",
    emoji: "🍺",
    desc: "Puro Malte estilo Munich Helles",
    temp: "-2°C",
    featured: true,
  },
  {
    id: 94,
    name: "Spaten 330ml",
    cat: "Cervejas",
    brand: "Spaten",
    sections: ["cervejas"],
    price: 6.19,
    image: "/products/spaten-330.png",
    emoji: "🍺",
    desc: "Long neck puro malte Munich",
    temp: "-2°C",
  },
  {
    id: 95,
    name: "Spaten 600ml | Vasilhame Incluso",
    cat: "Cervejas",
    brand: "Spaten",
    sections: ["cervejas"],
    price: 9.89,
    image: "/products/spaten-600.png",
    emoji: "🍺",
    desc: "Garrafa 600ml com vasilhame incluso",
    temp: "-2°C",
  },
  {
    id: 96,
    name: "Spaten 600ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Spaten",
    sections: ["retornaveis"],
    returnable: true,
    price: 8.89,
    image: "/products/spaten-600.png",
    emoji: "🍺",
    desc: "Garrafa 600ml retornável",
    temp: "-2°C",
  },
  {
    id: 35,
    name: "Brahma Duplo Malte 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Brahma",
    sections: ["retornaveis"],
    returnable: true,
    price: 3.19,
    image: "/products/brahma-duplo-300.png",
    emoji: "🍺",
    desc: "Duplo Malte retornável",
    temp: "-2°C",
  },
  {
    id: 36,
    name: "Original 600ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Original",
    sections: ["retornaveis", "ofertas"],
    returnable: true,
    discountPct: 4,
    price: 8.82,
    originalPrice: 9.19,
    image: "/products/original-600.png",
    emoji: "🍺",
    desc: "Garrafa 600ml retornável",
    temp: "-2°C",
  },

  // CERVEJAS & GRANDES MARCAS
  {
    id: 37,
    name: "Corona 350ml",
    cat: "Cervejas",
    brand: "Corona",
    sections: ["cervejas", "ofertas"],
    discountPct: 7,
    price: 5.82,
    originalPrice: 6.29,
    image: "/products/corona-350.png",
    emoji: "🍺",
    desc: "Lata 350ml super gelada",
    temp: "-2°C",
  },
  {
    id: 20,
    name: "Cerveja Corona Extra 330ml",
    cat: "Cervejas",
    brand: "Corona",
    sections: ["cervejas", "ofertas"],
    price: 7.99,
    image: "/products/corona-330.png",
    emoji: "🍺",
    desc: "Cerveja mexicana leve e refrescante",
    temp: "-2°C",
  },
  {
    id: 38,
    name: "Cerveja Coronita 210ml",
    cat: "Cervejas",
    brand: "Corona",
    sections: ["cervejas"],
    price: 5.99,
    image: "/products/coronita-210.png",
    emoji: "🍺",
    desc: "Garrafa 210ml gelada",
    temp: "-2°C",
  },
  {
    id: 39,
    name: "Stella Pure Gold 350ml",
    cat: "Zero e Fit",
    sections: ["cervejas", "zero", "ofertas"],
    discountPct: 7,
    price: 5.73,
    originalPrice: 6.19,
    image: "/products/stella-gold-350.png",
    emoji: "🍺",
    desc: "Sem glúten, baixa caloria",
    temp: "-2°C",
  },
  {
    id: 40,
    name: "Stella Artois 330ml",
    cat: "Cervejas",
    sections: ["cervejas"],
    price: 7.19,
    image: "/products/stella-330.png",
    emoji: "🍺",
    desc: "Long neck belga premium",
    temp: "-2°C",
  },
  {
    id: 41,
    name: "Stella Pure Gold 330ml",
    cat: "Zero e Fit",
    sections: ["zero", "ofertas"],
    discountPct: 7,
    price: 6.49,
    originalPrice: 6.99,
    image: "/products/stella-gold-330.png",
    emoji: "🍺",
    desc: "Long neck sem glúten",
    temp: "-2°C",
  },
  {
    id: 21,
    name: "Bohemia Puro Malte 350ml",
    cat: "Cervejas",
    brand: "Bohemia",
    sections: ["cervejas"],
    price: 4.19,
    image: "/products/bohemia-350.png",
    emoji: "🍺",
    desc: "A primeira cerveja do Brasil, puro malte",
    temp: "-3°C",
  },
  {
    id: 22,
    name: "Beck's Long Neck 330ml",
    cat: "Cervejas",
    brand: "Beck's",
    sections: ["cervejas"],
    price: 6.99,
    image: "/products/becks-330.png",
    emoji: "🍺",
    desc: "German Pils puro malte marcante",
    temp: "-2°C",
  },

  // ZERO E FIT
  {
    id: 23,
    name: "Skol Zero Zero 330ml",
    cat: "Zero e Fit",
    brand: "Skol",
    sections: ["zero"],
    price: 4.99,
    image: "/products/skol-zero-330.png",
    emoji: "🌿",
    desc: "0,0% álcool, leve e refrescante",
    temp: "-2°C",
  },
  {
    id: 24,
    name: "Skol Zero Zero 350ml",
    cat: "Zero e Fit",
    brand: "Skol",
    sections: ["zero"],
    price: 3.99,
    image: "/products/skol-zero-350.png?v=5",
    emoji: "🌿",
    desc: "Lata 350ml sem álcool",
    temp: "-2°C",
  },
  {
    id: 25,
    name: "Corona Cero Sunbrew 330ml",
    cat: "Zero e Fit",
    brand: "Corona",
    sections: ["zero"],
    price: 7.99,
    image: "/products/corona-cero-330.png",
    emoji: "☀️",
    desc: "Sem álcool com vitamina D",
    temp: "-2°C",
  },
  {
    id: 26,
    name: "Corona Cero Sunbrew 350ml",
    cat: "Zero e Fit",
    brand: "Corona",
    sections: ["zero", "ofertas"],
    price: 6.29,
    image: "/products/corona-cero-350.png",
    emoji: "☀️",
    desc: "Lata 350ml sem álcool",
    temp: "-2°C",
  },
  {
    id: 42,
    name: "Budweiser Zero 350ml",
    cat: "Zero e Fit",
    brand: "Budweiser",
    sections: ["zero", "ofertas"],
    discountPct: 4,
    price: 4.29,
    originalPrice: 4.49,
    image: "/products/bud-zero-350.png",
    emoji: "🌿",
    desc: "Lata 350ml zero álcool",
    temp: "-2°C",
  },
  {
    id: 43,
    name: "Budweiser Zero 330ml",
    cat: "Zero e Fit",
    brand: "Budweiser",
    sections: ["zero"],
    price: 5.49,
    image: "/products/bud-zero-330.png",
    emoji: "🌿",
    desc: "Long neck zero álcool",
    temp: "-2°C",
  },
  {
    id: 44,
    name: "Brahma Zero 350ml",
    cat: "Zero e Fit",
    brand: "Brahma",
    sections: ["zero"],
    price: 3.89,
    image: "/products/brahma-zero-350.png",
    emoji: "🌿",
    desc: "Lata 350ml 0,0% álcool",
    temp: "-2°C",
  },

  // PACK ECONÔMICO
  {
    id: 45,
    name: "Brahma 350ml - Pack Econômico (12 unidades)",
    cat: "Packs",
    brand: "Brahma",
    sections: ["packs"],
    price: 43.09,
    image: "/products/pack-brahma-12.png",
    emoji: "🍻",
    desc: "Caixa com 12 latas de 350ml",
    temp: "-3°C",
  },
  {
    id: 106,
    name: "Fardo Heineken Long Neck 330ml (6 unidades)",
    cat: "Packs",
    brand: "Heineken",
    sections: ["packs", "cervejas"],
    price: 49.9,
    image: "/products/heineken-pack-ln.png",
    emoji: "🍺",
    desc: "Pack com 6 garrafas long neck de 330ml",
    temp: "-3°C",
  },
  {
    id: 46,
    name: "Brahma 350ml - Pack Econômico (18 unidades)",
    cat: "Packs",
    brand: "Brahma",
    sections: ["packs"],
    price: 64.69,
    image: "/products/pack-brahma-18.png",
    emoji: "🍻",
    desc: "Caixa com 18 latas de 350ml",
    temp: "-3°C",
  },
  {
    id: 47,
    name: "Skol 269ml - Pack Econômico (15 unidades)",
    cat: "Packs",
    brand: "Skol",
    sections: ["packs"],
    price: 43.39,
    image: "/products/pack-skol-15.png",
    emoji: "🍻",
    desc: "Caixa com 15 latas de 269ml",
    temp: "-3°C",
  },
  {
    id: 48,
    name: "Skol 350ml - Pack Econômico (12 unidades)",
    cat: "Packs",
    brand: "Skol",
    sections: ["packs"],
    price: 43.09,
    image: "/products/pack-skol-12.png",
    emoji: "🍻",
    desc: "Caixa com 12 latas de 350ml",
    temp: "-3°C",
  },
  {
    id: 49,
    name: "Skol 350ml - Pack Econômico (18 unidades)",
    cat: "Packs",
    brand: "Skol",
    sections: ["packs"],
    price: 64.69,
    image: "/products/pack-skol-18.png",
    emoji: "🍻",
    desc: "Caixa com 18 latas de 350ml",
    temp: "-3°C",
  },
  {
    id: 50,
    name: "Original 269ml - Pack Econômico (15 unidades)",
    cat: "Packs",
    brand: "Original",
    sections: ["packs"],
    price: 55.39,
    image: "/products/pack-original-15.png",
    emoji: "🍻",
    desc: "Caixa com 15 latas de 269ml",
    temp: "-3°C",
  },
  {
    id: 51,
    name: "Original 350ml - Pack Econômico (12 unidades)",
    cat: "Packs",
    brand: "Original",
    sections: ["packs", "ofertas"],
    discountPct: 2,
    price: 53.89,
    originalPrice: 55.09,
    image: "/products/pack-original-12.png",
    emoji: "🍻",
    desc: "Caixa com 12 latas de 350ml",
    temp: "-3°C",
  },
  {
    id: 910,
    name: "Skol Lata 350ml",
    cat: "Cervejas",
    brand: "Skol",
    sections: ["cervejas"],
    price: 3.79,
    image: "/products/skol-350.webp",
    emoji: "🍺",
    desc: "Skol Pilsen lata 350ml trincando",
    temp: "-3°C",
  },
  {
    id: 911,
    name: "Heineken Lata 350ml",
    cat: "Cervejas",
    brand: "Heineken",
    sections: ["cervejas"],
    price: 5.99,
    image: "/products/heineken-350.png",
    emoji: "🍺",
    desc: "Heineken lata 350ml gelada",
    temp: "-3°C",
  },
  {
    id: 912,
    name: "Heineken Long Neck 330ml",
    cat: "Cervejas",
    brand: "Heineken",
    sections: ["cervejas"],
    price: 7.49,
    image: "/products/heineken-ln-330.webp",
    emoji: "🍺",
    desc: "Heineken long neck 330ml trincando",
    temp: "-2°C",
  },
  {
    id: 913,
    name: "Budweiser Long Neck 330ml",
    cat: "Cervejas",
    brand: "Budweiser",
    sections: ["cervejas"],
    price: 6.49,
    image: "/products/budweiser-ln-330.png",
    emoji: "🍺",
    desc: "Budweiser long neck 330ml gelada",
    temp: "-2°C",
  },
  {
    id: 914,
    name: "Fardo Budweiser Lata 350ml (12 unidades)",
    cat: "Packs",
    brand: "Budweiser",
    sections: ["packs", "cervejas"],
    price: 49.9,
    image: "/products/pack-budweiser-12.png",
    emoji: "🍻",
    desc: "Fardo com 12 latas de Budweiser 350ml",
    temp: "-3°C",
  },
  {
    id: 915,
    name: "Antarctica Lata 350ml",
    cat: "Cervejas",
    brand: "Antarctica",
    sections: ["cervejas"],
    price: 3.69,
    image: "/products/antarctica-350.png",
    emoji: "🍺",
    desc: "Antarctica Pilsen lata 350ml gelada",
    temp: "-3°C",
  },
  {
    id: 916,
    name: "Fardo Antarctica Lata 350ml (12 unidades)",
    cat: "Packs",
    brand: "Antarctica",
    sections: ["packs", "cervejas"],
    price: 41.9,
    image: "/products/pack-antarctica-12.png",
    emoji: "🍻",
    desc: "Fardo com 12 latas de Antarctica 350ml",
    temp: "-3°C",
  },
  {
    id: 917,
    name: "Amstel Lata 350ml",
    cat: "Cervejas",
    brand: "Amstel",
    sections: ["cervejas"],
    price: 3.99,
    image: "/products/pack-amstel-12.png",
    emoji: "🍺",
    desc: "Amstel puro malte lata 350ml",
    temp: "-3°C",
  },
  {
    id: 918,
    name: "Fardo Amstel Lata 350ml (12 unidades)",
    cat: "Packs",
    brand: "Amstel",
    sections: ["packs", "cervejas"],
    price: 45.9,
    image: "/products/pack-amstel-12.png",
    emoji: "🍻",
    desc: "Fardo com 12 latas de Amstel 350ml",
    temp: "-3°C",
  },
  {
    id: 919,
    name: "Fardo Spaten Lata 350ml (12 unidades)",
    cat: "Packs",
    brand: "Spaten",
    sections: ["packs", "cervejas"],
    price: 53.9,
    image: "/products/pack-spaten-12.png",
    emoji: "🍻",
    desc: "Fardo com 12 latas de Spaten 350ml",
    temp: "-3°C",
  },
  {
    id: 920,
    name: "Cristal Lata 350ml",
    cat: "Cervejas",
    brand: "Cristal",
    sections: ["cervejas"],
    price: 3.49,
    image: "/products/crystal-350.png",
    emoji: "🍺",
    desc: "Cerveja Cristal lata 350ml gelada",
    temp: "-3°C",
  },
  {
    id: 921,
    name: "Fardo Cristal Lata 350ml (12 unidades)",
    cat: "Packs",
    brand: "Cristal",
    sections: ["packs", "cervejas"],
    price: 39.9,
    image: "/products/pack-crystal-12.png",
    emoji: "🍻",
    desc: "Fardo com 12 latas de Cristal 350ml",
    temp: "-3°C",
  },
  {
    id: 922,
    name: "Fardo Corona Long Neck 330ml (6 unidades)",
    cat: "Packs",
    brand: "Corona",
    sections: ["packs", "cervejas"],
    price: 44.9,
    image: "/products/pack-corona-6.png",
    emoji: "🍻",
    desc: "Fardo com 6 garrafas Corona long neck 330ml",
    temp: "-2°C",
  },
  {
    id: 923,
    name: "Fardo Eisenbahn Lata 350ml (12 unidades)",
    cat: "Packs",
    brand: "Eisenbahn",
    sections: ["packs", "cervejas"],
    price: 52.9,
    image: "/products/pack-eisenbahn-12.png",
    emoji: "🍻",
    desc: "Fardo com 12 latas de Eisenbahn 350ml",
    temp: "-3°C",
  },
  {
    id: 924,
    name: "Amstel Ultra Long Neck 275ml",
    cat: "Cervejas",
    brand: "Amstel",
    sections: ["cervejas", "zero"],
    price: 5.99,
    image: "/products/amstel-ultra-275.png",
    emoji: "🍺",
    desc: "Amstel Ultra long neck 275ml baixa caloria",
    temp: "-2°C",
  },
  {
    id: 925,
    name: "Fardo Stella Pure Gold Long Neck 330ml (6 unidades)",
    cat: "Packs",
    brand: "Stella",
    sections: ["packs", "cervejas"],
    price: 39.9,
    image: "/products/pack-stella-gold-6.png",
    emoji: "🍻",
    desc: "Fardo com 6 long necks Stella Pure Gold 330ml",
    temp: "-2°C",
  },
  {
    id: 926,
    name: "Fardo Stella Artois Long Neck 330ml (6 unidades)",
    cat: "Packs",
    brand: "Stella",
    sections: ["packs", "cervejas"],
    price: 42.9,
    image: "/products/stella-330.png",
    emoji: "🍻",
    desc: "Fardo com 6 long necks Stella Artois 330ml",
    temp: "-2°C",
  },
  {
    id: 927,
    name: "Michelob Ultra Long Neck 330ml",
    cat: "Cervejas",
    brand: "Michelob",
    sections: ["cervejas", "zero"],
    price: 6.49,
    image: "/products/michelob-ln-330.png",
    emoji: "🍺",
    desc: "Michelob Ultra long neck 330ml leve e refrescante",
    temp: "-2°C",
  },
  {
    id: 928,
    name: "Fardo Michelob Ultra Lata 350ml (12 unidades)",
    cat: "Packs",
    brand: "Michelob",
    sections: ["packs", "cervejas"],
    price: 59.9,
    image: "/products/michelob-350.png",
    emoji: "🍻",
    desc: "Fardo com 12 latas de Michelob Ultra 350ml",
    temp: "-3°C",
  },

  // DESTILADOS SELECIONADOS
  {
    id: 52,
    name: "Whisky Chivas Regal 12 anos Blended Escocês 1L",
    cat: "Destilados",
    sections: ["destilados", "ofertas"],
    discountPct: 5,
    price: 159.9,
    originalPrice: 168.9,
    image: "/products/chivas-12.png?v=5",
    emoji: "🥃",
    desc: "Escocês 12 anos original 1L",
    temp: "Ambiente",
    featured: true,
  },
  {
    id: 53,
    name: "Vodka Absolut Original 1L",
    cat: "Destilados",
    sections: ["combos", "destilados", "ofertas"],
    price: 120.0,
    comboPrice: 150.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/absolut-1l.png",
    emoji: "🍸",
    desc: "Vodka sueca premium 1L",
    temp: "-4°C",
  },
  {
    id: 930,
    name: "Vodka Askov Tradicional 900ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 25.0,
    comboPrice: 55.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/askov-tradicional.png",
    emoji: "🍸",
    desc: "Vodka Askov Tridestilada 900ml",
    temp: "-4°C",
  },
  {
    id: 931,
    name: "Vodka Balalaika 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 22.0,
    comboPrice: 52.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/balalaika-1l.png",
    emoji: "🍸",
    desc: "Vodka Balalaika 12x filtrada 1L",
    temp: "-4°C",
  },
  {
    id: 932,
    name: "Vodka Askov Limão 900ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 27.0,
    comboPrice: 57.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/askov-limao.png",
    emoji: "🍸",
    desc: "Coquetel alcoólico Askov sabor Limão 900ml",
    temp: "-4°C",
  },
  {
    id: 933,
    name: "Vodka Askov Blueberry 900ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 27.0,
    comboPrice: 57.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/askov-blueberry.png",
    emoji: "🍸",
    desc: "Coquetel alcoólico Askov Remix Blueberry 900ml",
    temp: "-4°C",
  },
  {
    id: 934,
    name: "Vodka Askov Frutas Vermelhas 900ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 27.0,
    comboPrice: 57.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/askov-frutas-vermelhas.png",
    emoji: "🍸",
    desc: "Coquetel alcoólico Askov sabor Frutas Vermelhas 900ml",
    temp: "-4°C",
  },
  // COPÃO DE 10
  {
    id: 940,
    name: "Copão de 10 - Escolher sabor",
    cat: "Copão de 10",
    brand: "Copão de 10",
    sections: ["combos", "destilados"],
    price: 10.0,
    comboPrice: 10.0,
    comboLabel: "Copão",
    comboIceCount: 1,
    comboIceFlavors: ["Morango", "Maracujá", "Melancia", "Coco"],
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/copao-de-10.png?v=4",
    emoji: "🥤",
    desc: "Copão 700ml pronto — escolha o sabor do energético Baly e o sabor do gelo",
    temp: "-2°C",
  },
  // ICE (DRINKS PRONTOS & PACK)
  {
    id: 950,
    name: "Smirnoff Ice Original 275ml",
    cat: "Drinks Prontos",
    brand: "Ice",
    sections: ["drinks"],
    price: 8.9,
    image: "/products/ice/smirnoff-ice-original.png",
    emoji: "🧊",
    desc: "Long neck 275ml sabor limão clássico, trincando de gelada",
    temp: "2°C",
  },
  {
    id: 951,
    name: "Smirnoff Ice Raspberry 275ml",
    cat: "Drinks Prontos",
    brand: "Ice",
    sections: ["drinks"],
    price: 8.9,
    image: "/products/ice/smirnoff-ice-raspberry.png",
    emoji: "🧊",
    desc: "Long neck 275ml sabor framboesa, refrescante e gelada",
    temp: "2°C",
  },
  {
    id: 952,
    name: "Pack 6x Smirnoff Ice Original 275ml",
    cat: "Packs",
    brand: "Ice",
    sections: ["drinks", "packs"],
    price: 47.9,
    badge: "PACK 6",
    image: "/products/ice/smirnoff-ice-pack-6.png",
    emoji: "🧊",
    desc: "Pack com 6 unidades de Smirnoff Ice Original 275ml (limão clássico)",
    temp: "2°C",
  },
  {
    id: 953,
    name: "Askov Ice Remix Blueberry 275ml",
    cat: "Drinks Prontos",
    brand: "Ice",
    sections: ["drinks"],
    price: 7.9,
    image: "/products/ice/askov-ice-blueberry.png?v=2",
    emoji: "🧊",
    desc: "Long neck 275ml sabor blueberry, pronta para beber",
    temp: "2°C",
  },
  {
    id: 954,
    name: "Askov Ice Remix Frutas Vermelhas 275ml",
    cat: "Drinks Prontos",
    brand: "Ice",
    sections: ["drinks"],
    price: 7.9,
    image: "/products/ice/askov-ice-frutas-vermelhas.png",
    emoji: "🧊",
    desc: "Long neck 275ml sabor frutas vermelhas, pronta para beber",
    temp: "2°C",
  },
  {
    id: 955,
    name: "Askov Ice Remix Limão 275ml",
    cat: "Drinks Prontos",
    brand: "Ice",
    sections: ["drinks"],
    price: 7.9,
    image: "/products/ice/askov-ice-limao.png",
    emoji: "🧊",
    desc: "Long neck 275ml sabor limão, pronta para beber",
    temp: "2°C",
  },
  {
    id: 956,
    name: "Pack 6x Smirnoff Ice Raspberry 275ml",
    cat: "Packs",
    brand: "Ice",
    sections: ["drinks", "packs"],
    price: 47.9,
    badge: "PACK 6",
    image: "/products/ice/smirnoff-ice-pack-6-raspberry.png",
    emoji: "🧊",
    desc: "Pack com 6 unidades de Smirnoff Ice Raspberry 275ml (framboesa)",
    temp: "2°C",
  },
  {
    id: 957,
    name: "Pack 6x Askov Ice Remix Blueberry 275ml",
    cat: "Packs",
    brand: "Ice",
    sections: ["drinks", "packs"],
    price: 42.9,
    badge: "PACK 6",
    image: "/products/ice/askov-ice-pack-6-blueberry.png?v=2",
    emoji: "🧊",
    desc: "Pack com 6 unidades de Askov Ice Remix Blueberry 275ml",
    temp: "2°C",
  },
  {
    id: 958,
    name: "Pack 6x Askov Ice Remix Frutas Vermelhas 275ml",
    cat: "Packs",
    brand: "Ice",
    sections: ["drinks", "packs"],
    price: 42.9,
    badge: "PACK 6",
    image: "/products/ice/askov-ice-pack-6-frutas-vermelhas.png",
    emoji: "🧊",
    desc: "Pack com 6 unidades de Askov Ice Remix Frutas Vermelhas 275ml",
    temp: "2°C",
  },
  {
    id: 959,
    name: "Pack 6x Askov Ice Remix Limão 275ml",
    cat: "Packs",
    brand: "Ice",
    sections: ["drinks", "packs"],
    price: 42.9,
    badge: "PACK 6",
    image: "/products/ice/askov-ice-pack-6-limao.png",
    emoji: "🧊",
    desc: "Pack com 6 unidades de Askov Ice Remix Limão 275ml",
    temp: "2°C",
  },
  {
    id: 54,
    name: "Gin Beefeater London Dry 750ml",
    cat: "Destilados",
    sections: ["combos", "destilados", "ofertas"],
    price: 100.0,
    comboPrice: 139.99,
    comboLabel: "Combo",
    comboIceCount: 3,
    comboIceFlavors: ["Morango", "Maracujá", "Melancia", "Coco"],
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    ginFlavors: [
      { name: "London Dry", image: "/products/gins/beefeater-london-dry.png?v=3", accent: "from-slate-300/20 to-white/5 border-white/25" },
    ],
    image: "/products/beefeater-750.png",
    emoji: "🍸",
    desc: "Gin inglês clássico 750ml",
    temp: "Ambiente",
  },
  {
    id: 55,
    name: "Aperitivo Aperol 750ml",
    cat: "Destilados",
    sections: ["destilados"],
    price: 74.9,
    image: "/products/aperol-750.png",
    emoji: "🍊",
    desc: "Ideal para Aperol Spritz",
    temp: "Ambiente",
  },
  {
    id: 56,
    name: "Whisky Johnnie Walker Red Label 1L",
    cat: "Destilados",
    sections: ["combos", "destilados", "ofertas"],
    price: 100.0,
    comboPrice: 130.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/red-label-1l.png",
    emoji: "🥃",
    desc: "Clássico escocês 1L",
    temp: "Ambiente",
  },
  {
    id: 57,
    name: "Gin Tanqueray London Dry 750ml",
    cat: "Destilados",
    sections: ["destilados", "ofertas"],
    discountPct: 5,
    price: 114.9,
    originalPrice: 120.9,
    image: "/products/tanqueray-750.png",
    emoji: "🍸",
    desc: "Gin botânico refinado 750ml",
    temp: "Ambiente",
  },
  {
    id: 58,
    name: "Vodka Smirnoff 998ml",
    cat: "Destilados",
    sections: ["destilados", "ofertas"],
    discountPct: 7,
    price: 42.9,
    originalPrice: 46.2,
    image: "/products/smirnoff-998.png",
    emoji: "🍸",
    desc: "Vodka clássica 998ml",
    temp: "-4°C",
  },
  {
    id: 103,
    name: "Gin Gordon's London Dry 750ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 80.0,
    comboPrice: 119.99,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    ginFlavors: [
      { name: "London Dry", image: "/products/gins/gordons-london-dry.png?v=3", accent: "from-amber-400/20 to-white/5 border-amber-300/30" },
    ],
    image: "/products/gordons-750.png",
    emoji: "🍸",
    desc: "Gin inglês tradicional 750ml",
    temp: "Ambiente",
  },
  {
    id: 104,
    name: "Gin Rocks 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 40.0,
    comboPrice: 60.0,
    comboLabel: "Combo de Rocks",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    ginFlavors: [
      { name: "Dry Gin", image: "/products/gins/rocks-dry.png?v=3", accent: "from-slate-300/20 to-white/5 border-white/25" },
    ],
    image: "/products/rocks-1l.png",
    emoji: "🍸",
    desc: "Gin nacional clássico 1L",
    temp: "Ambiente",
  },
  {
    id: 105,
    name: "Gin Dobber 900ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 30.0,
    comboPrice: 60.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    ginFlavors: [
      { name: "Maracujá", image: "/products/gins/dober-maracuja.png?v=3", accent: "from-yellow-400/20 to-white/5 border-yellow-400/35" },
      { name: "Melancia", image: "/products/gins/dober-melancia.png?v=3", accent: "from-red-500/20 to-white/5 border-red-400/35" },
      { name: "Morango", image: "/products/gins/dober-morango.png?v=3", accent: "from-pink-500/20 to-white/5 border-pink-400/35" },
    ],
    image: "/products/dobber-900.png",
    emoji: "🍸",
    desc: "Gin Dobber garrafa 900ml",
    temp: "Ambiente",
  },
  {
    id: 97,
    name: "Gin Eternit 900ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 30.0,
    comboPrice: 50.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    ginFlavors: [
      { name: "Tropical Fruits", image: "/products/gins/eternity-tropical.png?v=3", accent: "from-amber-400/20 to-white/5 border-amber-400/35" },
      { name: "Melancia", image: "/products/gins/eternity-melancia.png?v=3", accent: "from-red-500/20 to-white/5 border-red-400/35" },
      { name: "Morango", image: "/products/gins/eternity-morango.png?v=3", accent: "from-pink-500/20 to-white/5 border-pink-400/35" },
    ],
    image: "/products/eternit-900.png",
    emoji: "🍸",
    desc: "Gin Eternit garrafa 900ml",
    temp: "Ambiente",
  },
  {
    id: 98,
    name: "Whisky Old Parr 12 Anos 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 149.99,
    comboPrice: 199.99,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/old-parr-1l.png",
    emoji: "🥃",
    desc: "Blended Scotch 12 anos 1L",
    temp: "Ambiente",
    featured: true,
  },
  {
    id: 99,
    name: "Whisky Jack Daniel's Old No. 7 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 150.0,
    comboPrice: 199.99,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/jack-daniels-1l.png?v=5",
    emoji: "🥃",
    desc: "Tennessee Whiskey original 1L",
    temp: "Ambiente",
    featured: true,
  },
  {
    id: 100,
    name: "Whisky White Horse 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 80.0,
    comboPrice: 120.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/white-horse-1l.png",
    emoji: "🥃",
    desc: "Scotch Whisky tradicional 1L",
    temp: "Ambiente",
  },
  {
    id: 101,
    name: "Whisky Ballantine's Finest 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 80.0,
    comboPrice: 100.0,
    comboLabel: "Combo",
    comboBalyFlavors: ["Tropical", "Morango & Pêssego", "Melancia", "Tradicional", "Maçã Verde", "Coco & Açaí"],
    image: "/products/ballantines-1l.png",
    emoji: "🥃",
    desc: "Blended Scotch suave 1L",
    temp: "Ambiente",
  },
  {
    id: 102,
    name: "Whisky Passport Scotch 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 60.0,
    image: "/products/passport-1l.png",
    emoji: "🥃",
    desc: "Garrafa 1L no precinho",
    temp: "Ambiente",
  },

  // FESTIVAL DE VINHOS
  {
    id: 59,
    name: "Vinho Pérgola Suave",
    cat: "Vinhos",
    sections: ["vinhos"],
    price: 29.9,
    image: "/products/vinho-pergola-suave.png",
    emoji: "🍷",
    desc: "Vinho de mesa tinto suave",
    temp: "14°C",
  },
  {
    id: 60,
    name: "Vinho Tinto Cabernet Sauvignon Reservado 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 39.9,
    originalPrice: 42.0,
    image: "/products/vinho-cabernet-res.png",
    emoji: "🍷",
    desc: "Demi-sec chileno 750ml",
    temp: "16°C",
  },
  {
    id: 61,
    name: "Vinho Tinto Seco Cabernet Sauvignon 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 41.9,
    originalPrice: 44.1,
    image: "/products/vinho-cabernet-seco.png",
    emoji: "🍷",
    desc: "Tinto seco encorpado 750ml",
    temp: "16°C",
  },
  {
    id: 62,
    name: "Espumante Brut Salton 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 44.9,
    originalPrice: 47.3,
    image: "/products/espumante-salton.png",
    emoji: "🥂",
    desc: "Espumante brasileiro gelado",
    temp: "6°C",
  },
  {
    id: 63,
    name: "Vinho Tinto Carménère Reservado Concha y Toro 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 39.9,
    originalPrice: 42.0,
    image: "/products/vinho-carmenere.png",
    emoji: "🍷",
    desc: "Carménère chileno suave",
    temp: "16°C",
  },
  {
    id: 64,
    name: "Vinho Rosé Suave Reservado Sweet Concha y Toro 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 39.9,
    originalPrice: 42.0,
    image: "/products/vinho-rose.png",
    emoji: "🍷",
    desc: "Rosé leve e frutado",
    temp: "10°C",
  },
  {
    id: 65,
    name: "Vinho Tinto Cabernet Novecento 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 36.9,
    originalPrice: 38.9,
    image: "/products/vinho-novecento.png",
    emoji: "🍷",
    desc: "Tinto argentino seco 750ml",
    temp: "16°C",
  },

  // DRINKS PRONTOS PRO SEU ROLÊ
  {
    id: 66,
    name: "Beats Pink Lemonade 269ml",
    cat: "Drinks Prontos",
    sections: ["drinks"],
    price: 5.99,
    image: "/products/beats-pink-269.png",
    emoji: "🍹",
    desc: "Lata 269ml limonada rosa",
    temp: "-2°C",
  },
  {
    id: 67,
    name: "Beats Pink Lemonade 269ml Long Neck",
    cat: "Drinks Prontos",
    sections: ["drinks"],
    price: 7.99,
    image: "/products/beats-pink-ln.png",
    emoji: "🍹",
    desc: "Long neck 269ml",
    temp: "-2°C",
  },
  {
    id: 68,
    name: "Beats Red Mix 269ml",
    cat: "Drinks Prontos",
    sections: ["drinks", "ofertas"],
    discountPct: 4,
    price: 5.99,
    originalPrice: 6.29,
    image: "/products/beats-red-269.png",
    emoji: "🍹",
    desc: "Lata 269ml frutas vermelhas",
    temp: "-2°C",
  },
  {
    id: 69,
    name: "Beats Red Mix 269ml Long Neck",
    cat: "Drinks Prontos",
    sections: ["drinks", "ofertas"],
    discountPct: 8,
    price: 7.49,
    originalPrice: 8.19,
    image: "/products/beats-red-ln.png",
    emoji: "🍹",
    desc: "Long neck frutas vermelhas",
    temp: "-2°C",
  },
  {
    id: 70,
    name: "Beats Senses 269ml",
    cat: "Drinks Prontos",
    sections: ["drinks", "ofertas"],
    discountPct: 4,
    price: 5.99,
    originalPrice: 6.29,
    image: "/products/beats-senses-269.png",
    emoji: "🍹",
    desc: "Lata 269ml clássico",
    temp: "-2°C",
  },
  {
    id: 71,
    name: "Beats Senses 269ml Long Neck",
    cat: "Drinks Prontos",
    sections: ["drinks", "ofertas"],
    discountPct: 4,
    price: 7.79,
    originalPrice: 8.19,
    image: "/products/beats-senses-ln.png?v=5",
    emoji: "🍹",
    desc: "Long neck clássico",
    temp: "-2°C",
  },
  {
    id: 72,
    name: "Beats Tropical 269ml",
    cat: "Drinks Prontos",
    sections: ["drinks", "ofertas"],
    discountPct: 4,
    price: 5.99,
    originalPrice: 6.29,
    image: "/products/beats-tropical-269.png",
    emoji: "🍹",
    desc: "Lata 269ml sabores tropicais",
    temp: "-2°C",
  },
  {
    id: 33,
    name: "Beats Green Mix 269ml",
    cat: "Drinks Prontos",
    sections: ["drinks", "ofertas"],
    discountPct: 10,
    price: 5.73,
    originalPrice: 6.39,
    image: "/products/beats-green-269.png",
    emoji: "🍏",
    desc: "Drink pronto maçã verde lata 269ml",
    temp: "-2°C",
  },
  {
    id: 34,
    name: "Beats Green Mix 269ml Long Neck",
    cat: "Drinks Prontos",
    sections: ["drinks", "ofertas"],
    discountPct: 4,
    price: 7.79,
    originalPrice: 8.19,
    image: "/products/beats-green-ln.png",
    emoji: "🍏",
    desc: "Garrafa long neck maçã verde",
    temp: "-2°C",
  },
  {
    id: 30,
    name: "Flying Fish 330ml",
    cat: "Drinks Prontos",
    sections: ["cervejas", "drinks", "ofertas"],
    discountPct: 2,
    price: 5.84,
    originalPrice: 5.99,
    image: "/products/flying-fish-330.png",
    emoji: "🍹",
    desc: "Cerveja sabor limão refrescante",
    temp: "-2°C",
  },
  {
    id: 31,
    name: "Flying Fish 350ml",
    cat: "Drinks Prontos",
    sections: ["drinks"],
    price: 4.89,
    image: "/products/flying-fish-350.png",
    emoji: "🍹",
    desc: "Lata 350ml sabor limão",
    temp: "-2°C",
  },
  {
    id: 32,
    name: "Brutal Fruit Spritzer 275ml",
    cat: "Drinks Prontos",
    sections: ["drinks"],
    price: 10.99,
    image: "/products/brutal-fruit-275.png",
    emoji: "🍓",
    desc: "Drink frutado suave e borbulhante",
    temp: "2°C",
  },

  // ENERGÉTICO PARA VOCÊ
  {
    id: 73,
    name: "Energético Red Bull Energy Drink 250ml",
    cat: "Refri e Energ",
    sections: ["energeticos", "ofertas"],
    discountPct: 7,
    price: 10.22,
    originalPrice: 10.99,
    image: "/products/redbull-250.png",
    emoji: "⚡",
    desc: "Tradicional lata 250ml",
    temp: "1°C",
  },
  {
    id: 29,
    name: "Energético Red Bull Sugarfree 250ml",
    cat: "Refri e Energ",
    sections: ["energeticos", "ofertas"],
    discountPct: 5,
    price: 10.44,
    originalPrice: 10.99,
    image: "/products/redbull-sugarfree-250.png",
    emoji: "⚡",
    desc: "Sem açúcar lata 250ml",
    temp: "1°C",
  },
  {
    id: 74,
    name: "Energético Red Bull Melancia 250ml",
    cat: "Refri e Energ",
    sections: ["energeticos", "ofertas"],
    discountPct: 5,
    price: 10.44,
    originalPrice: 10.99,
    image: "/products/redbull-melancia-250.png",
    emoji: "🍉",
    desc: "Red Edition sabor melancia",
    temp: "1°C",
  },
  {
    id: 75,
    name: "Energético Red Bull Maracujá E Melão 250ml",
    cat: "Refri e Energ",
    sections: ["energeticos", "ofertas"],
    discountPct: 5,
    price: 10.44,
    originalPrice: 10.99,
    image: "/products/redbull-maracuja-250.png",
    emoji: "🍈",
    desc: "Green Edition maracujá e melão",
    temp: "1°C",
  },
  {
    id: 76,
    name: "Energético Red Bull Cereja e Frutas Silvestres 250ml",
    cat: "Refri e Energ",
    sections: ["energeticos", "ofertas"],
    discountPct: 5,
    price: 10.44,
    originalPrice: 10.99,
    image: "/products/redbull-cereja-250.png",
    emoji: "🍒",
    desc: "Ice Edition cereja",
    temp: "1°C",
  },
  {
    id: 77,
    name: "Energético Red Bull Amora Sugarfree 250ml",
    cat: "Refri e Energ",
    sections: ["energeticos", "ofertas"],
    discountPct: 5,
    price: 10.44,
    originalPrice: 10.99,
    image: "/products/redbull-amora-250.png",
    emoji: "🫐",
    desc: "Pink Edition sem açúcar",
    temp: "1°C",
  },
  {
    id: 78,
    name: "Energético Baly 2L",
    cat: "Refri e Energ",
    sections: ["energeticos", "ofertas"],
    discountPct: 5,
    price: 18.23,
    originalPrice: 19.19,
    image: "/products/baly/baly-tradicional.png?v=4",
    emoji: "⚡",
    desc: "Garrafa 2 litros para o combo",
    temp: "2°C",
  },
  {
    id: 901,
    name: "Energético Baly Morango & Pêssego 2L",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 18.23,
    originalPrice: 19.19,
    discountPct: 5,
    image: "/products/baly/baly-morango-pessego.png?v=4",
    emoji: "🍑",
    desc: "Garrafa 2 litros sabor Morango & Pêssego bem gelada",
    temp: "2°C",
  },
  {
    id: 902,
    name: "Energético Baly Coco & Açaí 2L",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 18.23,
    originalPrice: 19.19,
    discountPct: 5,
    image: "/products/baly/baly-coco-acai.png?v=6",
    emoji: "🥥",
    desc: "Garrafa 2 litros sabor Coco & Açaí bem gelada",
    temp: "2°C",
  },
  {
    id: 903,
    name: "Energético Baly Melancia 2L",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 18.23,
    originalPrice: 19.19,
    discountPct: 5,
    image: "/products/baly/baly-melancia.png?v=4",
    emoji: "🍉",
    desc: "Garrafa 2 litros sabor Melancia bem gelada",
    temp: "2°C",
  },
  {
    id: 904,
    name: "Energético Baly Maçã Verde 2L",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 18.23,
    originalPrice: 19.19,
    discountPct: 5,
    image: "/products/baly/baly-maca-verde.png?v=4",
    emoji: "🍏",
    desc: "Garrafa 2 litros sabor Maçã Verde bem gelada",
    temp: "2°C",
  },
  {
    id: 905,
    name: "Energético Baly Tropical 2L",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 18.23,
    originalPrice: 19.19,
    discountPct: 5,
    image: "/products/baly/baly-tropical.png?v=4",
    emoji: "🍍",
    desc: "Garrafa 2 litros sabor Tropical bem gelada",
    temp: "2°C",
  },
  {
    id: 906,
    name: "Energético Baly Tradicional 2L",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 18.23,
    originalPrice: 19.19,
    discountPct: 5,
    image: "/products/baly/baly-tradicional.png?v=4",
    emoji: "⚡",
    desc: "Garrafa 2 litros sabor Tradicional bem gelada",
    temp: "2°C",
  },
  {
    id: 28,
    name: "Energético Baly Tradicional Sem Açúcar 473ml",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 8.89,
    image: "/products/baly-473.png",
    emoji: "⚡",
    desc: "Lata 473ml zero açúcar bem gelada",
    temp: "1°C",
  },

  // REFRIS E SUCOS PARA VOCÊ
  {
    id: 79,
    name: "Guaraná Antarctica Zero 350ml",
    cat: "Refri e Energ",
    sections: ["refris", "ofertas"],
    discountPct: 4,
    price: 3.83,
    originalPrice: 3.99,
    image: "/products/guarana-zero-350.png",
    emoji: "🥤",
    desc: "Lata 350ml zero açúcar",
    temp: "2°C",
  },
  {
    id: 80,
    name: "Pepsi Black 350ml",
    cat: "Refri e Energ",
    sections: ["refris", "ofertas"],
    discountPct: 4,
    price: 3.83,
    originalPrice: 3.99,
    image: "/products/pepsi-black-350.png",
    emoji: "🥤",
    desc: "Lata 350ml zero açúcar",
    temp: "2°C",
  },
  {
    id: 81,
    name: "Guaraná Antarctica Zero 2L",
    cat: "Refri e Energ",
    sections: ["refris", "ofertas"],
    discountPct: 7,
    price: 9.29,
    originalPrice: 9.99,
    image: "/products/guarana-zero-2l.png",
    emoji: "🥤",
    desc: "Garrafa 2L zero açúcar",
    temp: "2°C",
  },
  {
    id: 82,
    name: "Guaraná Antarctica 2L",
    cat: "Refri e Energ",
    sections: ["refris", "ofertas"],
    discountPct: 3,
    price: 9.69,
    originalPrice: 9.99,
    image: "/products/guarana-2l.png",
    emoji: "🥤",
    desc: "Garrafa 2L bem gelada",
    temp: "2°C",
  },
  {
    id: 83,
    name: "Guaraná Antarctica 350ml",
    cat: "Refri e Energ",
    sections: ["refris", "ofertas"],
    discountPct: 4,
    price: 3.83,
    originalPrice: 3.99,
    image: "/products/guarana-350.png",
    emoji: "🥤",
    desc: "Lata 350ml gelada",
    temp: "2°C",
  },
  {
    id: 84,
    name: "Pepsi Black 2L",
    cat: "Refri e Energ",
    sections: ["refris", "ofertas"],
    discountPct: 3,
    price: 9.69,
    originalPrice: 9.99,
    image: "/products/pepsi-black-2l.png",
    emoji: "🥤",
    desc: "Garrafa 2L zero açúcar",
    temp: "2°C",
  },
  {
    id: 85,
    name: "Pepsi 2L",
    cat: "Refri e Energ",
    sections: ["refris", "ofertas"],
    discountPct: 3,
    price: 9.69,
    originalPrice: 9.99,
    image: "/products/pepsi-2l.png",
    emoji: "🥤",
    desc: "Garrafa 2L bem gelada",
    temp: "2°C",
  },
  {
    id: 86,
    name: "Guaraná Antarctica 300ml | Apenas o Líquido",
    cat: "Refri e Energ",
    sections: ["retornaveis", "refris"],
    returnable: true,
    price: 2.49,
    image: "/products/guarana-300.png",
    emoji: "🥤",
    desc: "Garrafa retornável 300ml",
    temp: "2°C",
  },
  {
    id: 27,
    name: "Tônica Antarctica Intense 350ml",
    cat: "Conveniência",
    brand: "Antarctica",
    sections: ["refris", "conveniencia"],
    price: 3.79,
    image: "/products/tonica-antarctica-350.png",
    emoji: "🥤",
    desc: "Ideal para drinks ou puro com gelo",
    temp: "2°C",
  },

  // SNACKS E CHOCOLATES
  {
    id: 87,
    name: "Doritos Queijo Nacho 75g",
    cat: "Salgadinhos",
    sections: ["snacks"],
    price: 10.49,
    image: "/products/doritos-75g.png",
    emoji: "🧀",
    desc: "Tortilha crocante sabor queijo nacho",
    temp: "Ambiente",
  },
  {
    id: 88,
    name: "Chocolate Lacta Caixa De Variedades Favoritos 250g",
    cat: "Chocolates",
    sections: ["snacks", "ofertas"],
    discountPct: 5,
    price: 18.33,
    originalPrice: 19.29,
    image: "/products/lacta-caixa.png",
    emoji: "🍫",
    desc: "Caixa de bombons variados",
    temp: "Ambiente",
  },
  {
    id: 89,
    name: "Chocolate Lacta Ao Leite 80g",
    cat: "Chocolates",
    sections: ["snacks", "ofertas"],
    discountPct: 5,
    price: 11.87,
    originalPrice: 12.49,
    image: "/products/lacta-aoleite.png",
    emoji: "🍫",
    desc: "Barra ao leite cremosa 80g",
    temp: "Ambiente",
  },
  {
    id: 90,
    name: "Chocolate Lacta Shot 80g",
    cat: "Chocolates",
    sections: ["snacks", "ofertas"],
    discountPct: 5,
    price: 11.87,
    originalPrice: 12.49,
    image: "/products/lacta-shot.png",
    emoji: "🍫",
    desc: "Barra ao leite com amendoim 80g",
    temp: "Ambiente",
  },
  {
    id: 91,
    name: "Chocolate Diamante Negro Laka 80g",
    cat: "Chocolates",
    sections: ["snacks", "ofertas"],
    discountPct: 5,
    price: 9.78,
    originalPrice: 10.29,
    image: "/products/lacta-diamante.png",
    emoji: "🍫",
    desc: "Mix Laka + Diamante Negro 80g",
    temp: "Ambiente",
  },
  {
    id: 92,
    name: "Chocolate Lacta Amaro 40% Cacau 80g",
    cat: "Chocolates",
    sections: ["snacks", "ofertas"],
    discountPct: 5,
    price: 11.87,
    originalPrice: 12.49,
    image: "/products/lacta-amaro.png",
    emoji: "🍫",
    desc: "Meio amargo 40% cacau 80g",
    temp: "Ambiente",
  },
  {
    id: 93,
    name: "Chocolate Bis Ao Leite 100,8g",
    cat: "Chocolates",
    sections: ["snacks"],
    price: 9.69,
    image: "/products/bis-aoleite.png",
    emoji: "🍫",
    desc: "Wafer crocante coberto com chocolate",
    temp: "Ambiente",
  },

  // ÁGUAS, GELO & CHURRASCO
  {
    id: 10,
    name: "Água com Gás 500ml",
    cat: "Águas e Gelo",
    sections: ["conveniencia"],
    price: 3.5,
    image: "/products/agua-gas.png",
    emoji: "💧",
    desc: "Cristalina e bem gelada",
    temp: "2°C",
  },
  {
    id: 11,
    name: "Saco de Gelo 5kg",
    cat: "Águas e Gelo",
    sections: ["conveniencia"],
    price: 12.0,
    badge: "Essencial",
    image: "/products/gelo.png",
    emoji: "🧊",
    desc: "Cubos cristalinos filtrados",
    temp: "-10°C",
    featured: true,
  },
  {
    id: 12,
    name: "Carvão Vegetal 4kg",
    cat: "Churrasco",
    sections: ["conveniencia"],
    price: 19.9,
    image: "/products/carvao.png",
    emoji: "🔥",
    desc: "Eucalipto selecionado pro churrasco",
    temp: "Seco",
  },
];

export const DEFAULT_DRIVER: Entregador = {
  id: "ent-01",
  nome: "Entregador Adega da Vila",
  cnh: "",
  veiculo: "Moto Entrega Expressa",
  placa: "Hortolândia-SP",
  disponivel: true,
  lat: -22.87269,
  lng: -47.21411,
  backgroundGeoAtivo: true,
  antiGpsFakeOk: true,
};

const INITIAL_ORDERS: Pedido[] = [];

function roundMoneyCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const abs = Math.abs(value);
  const scaled = abs * 100;
  const cents = Math.round(scaled + Number.EPSILON * Math.max(1, scaled) * 4);
  const result = ((value < 0 ? -1 : 1) * cents) / 100;
  return result === 0 ? 0 : result;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export const brl = (n: number) =>
  roundMoneyCents(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * LGPD Anonymization helpers for Driver Device
 */
export function anonymizeNameLGPD(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return fullName;
  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  return `${first} ${last.charAt(0)}.`;
}

export function anonymizePhoneLGPD(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return "****-****";
  let national = digits;
  if (national.startsWith("55") && (national.length === 12 || national.length === 13)) {
    national = national.slice(2);
  }
  if (national.startsWith("0") && (national.length === 11 || national.length === 12)) {
    national = national.slice(1);
  }
  const last4 = national.slice(-4);
  const ddd = national.length >= 10 ? national.slice(0, 2) : "11";
  return `(${ddd}) 9****-${last4}`;
}

export function anonymizeEmailLGPD(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***@***.com";
  return `${user.slice(0, 2)}***@${domain}`;
}

/**
 * Spatial PostGIS ST_DWithin equivalent calculation in meters (Haversine)
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  if (!isValidLatLng(lat1, lng1) || !isValidLatLng(lat2, lng2)) return 0;
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
  return Math.round(R * c);
}

export type ProductOverride = Partial<
  Pick<
    Product,
    | "name"
    | "price"
    | "image"
    | "available"
    | "desc"
    | "cat"
    | "brand"
    | "comboLabel"
    | "comboIceCount"
    | "comboBalyFlavors"
    | "comboBalyOptions"
    | "comboIceFlavors"
    | "comboIceOptions"
    | "ginFlavors"
  >
> & {
  comboPrice?: number | null;
  isCustom?: boolean;
};

export interface RouteQueueStop {
  id: string;
  status: OrderStatus;
  lat: number;
  lng: number;
}

export type StoreScope = "customer" | "staff" | "catalog";

interface StoreState {
  orders: Pedido[];
  routeQueueStops: RouteQueueStop[];
  driver: Entregador;
  whatsappLogs: WhatsAppNotificationLog[];
  redisCache: Record<string, string>;
  productOverrides: Record<number, ProductOverride>;
  products: Product[];
}

const STORAGE_KEY = "adega_da_vila_state_v1";
const CUSTOMER_STORAGE_KEY = "adega_da_vila_customer_state_v1";
const CUSTOMER_UID_KEY = "adega_da_vila_customer_uid_v1";
const PRODUCT_OVERRIDES_KEY = "adega_da_vila_product_overrides_v1";
const PENDING_MUTATIONS_KEY = "adega_da_vila_pending_mutations_v1";
const PENDING_DELETES_KEY = "adega_da_vila_pending_deletes_v1";
const PENDING_INSERTS_KEY = "adega_da_vila_pending_inserts_v1";

let activeStoreScope: StoreScope = "staff";
let inMemoryCustomerUid: string | null = null;

function generateCustomerUid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `cli-${crypto.randomUUID()}`;
  }
  const rnd = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 10)}`;
  return `cli-${rnd}`;
}

/**
 * Identificador criptograficamente único e exclusivo por cliente/aparelho que entra na loja.
 * Garante que cada cliente seja sempre único no carrinho, nos pedidos, no Supabase e no Mercado Pago.
 */
export function getOrCreateCustomerUid(): string {
  if (inMemoryCustomerUid) return inMemoryCustomerUid;
  if (typeof window !== "undefined") {
    try {
      const existing = window.localStorage.getItem(CUSTOMER_UID_KEY)?.trim();
      if (existing && /^cli-[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
        inMemoryCustomerUid = existing;
        return existing;
      }
      const fresh = generateCustomerUid();
      window.localStorage.setItem(CUSTOMER_UID_KEY, fresh);
      inMemoryCustomerUid = fresh;
      return fresh;
    } catch {
      // fallback em memória se localStorage estiver bloqueado
    }
  }
  const fresh = generateCustomerUid();
  inMemoryCustomerUid = fresh;
  return fresh;
}

export function getUniqueCustomerEmail(customerUid?: string): string {
  const uid = (customerUid || getOrCreateCustomerUid())
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(-12);
  return `cliente.${uid || "unico"}@adegadavila19.com.br`;
}

export function isOrderOwnedByCurrentCustomer(
  order: Pick<Pedido, "id" | "clienteId" | "cliente">,
  knownMyOrderIds?: string[],
): boolean {
  const uid = typeof window !== "undefined" ? getOrCreateCustomerUid() : "";
  if (uid && (order.clienteId === uid || order.cliente?.id === uid)) {
    return true;
  }
  const ids = knownMyOrderIds ?? getMyOrderIds();
  return ids.includes(order.id);
}

function getActiveStorageKey(): string {
  return activeStoreScope === "customer" ? CUSTOMER_STORAGE_KEY : STORAGE_KEY;
}

const PENDING_UNSYNCED_TTL_MS = 15 * 60_000;
const SYNCED_SHIELD_TTL_MS = 15_000;
const DELETED_TOMBSTONE_TTL_MS = 10 * 60_000;

const DEMO_ORDER_IDS = new Set(["ped-9841"]);

interface PendingMutation {
  status: OrderStatus;
  distanciaMetros?: number;
  notificadoGeofence?: boolean;
  at: number;
  synced?: boolean;
}

interface PendingDelete {
  at: number;
  synced?: boolean;
}

function readJsonStorage<T extends Record<string, unknown>>(key: string): T {
  if (typeof window === "undefined") return {} as T;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {} as T;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {} as T;
    }
    return parsed as T;
  } catch {
    return {} as T;
  }
}

function writeJsonStorage(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function loadPendingMutationsFromStorage(): Record<string, PendingMutation> {
  const parsed = readJsonStorage<Record<string, PendingMutation>>(PENDING_MUTATIONS_KEY);
  const now = Date.now();
  const result: Record<string, PendingMutation> = {};
  for (const [id, m] of Object.entries(parsed)) {
    if (!m || typeof m.at !== "number") continue;
    const ttl = m.synced ? SYNCED_SHIELD_TTL_MS : PENDING_UNSYNCED_TTL_MS;
    if (now - m.at < ttl) {
      result[id] = m;
    }
  }
  return result;
}

function loadPendingDeletesFromStorage(): Record<string, PendingDelete> {
  const parsed = readJsonStorage<Record<string, PendingDelete>>(PENDING_DELETES_KEY);
  const now = Date.now();
  const result: Record<string, PendingDelete> = {};
  for (const [id, d] of Object.entries(parsed)) {
    if (!d || typeof d.at !== "number") continue;
    // Enquanto não confirmado no banco, mantém até 7 dias; após confirmado, segura 10 min contra ecos
    const ttl = d.synced ? DELETED_TOMBSTONE_TTL_MS : 7 * 24 * 60 * 60_000;
    if (now - d.at < ttl) {
      result[id] = d;
    }
  }
  return result;
}

function loadPendingInsertsFromStorage(): Record<string, number> {
  const parsed = readJsonStorage<Record<string, number>>(PENDING_INSERTS_KEY);
  const now = Date.now();
  const result: Record<string, number> = {};
  for (const [id, at] of Object.entries(parsed)) {
    if (typeof at === "number" && now - at < PENDING_UNSYNCED_TTL_MS) {
      result[id] = at;
    }
  }
  return result;
}

let pendingMutations: Record<string, PendingMutation> = loadPendingMutationsFromStorage();
let pendingDeletes: Record<string, PendingDelete> = loadPendingDeletesFromStorage();
let pendingInserts: Record<string, number> = loadPendingInsertsFromStorage();

function reloadSyncMapsFromStorage() {
  pendingMutations = loadPendingMutationsFromStorage();
  pendingDeletes = loadPendingDeletesFromStorage();
  pendingInserts = loadPendingInsertsFromStorage();
}

function savePendingMutations() {
  writeJsonStorage(PENDING_MUTATIONS_KEY, pendingMutations);
}

function savePendingDeletes() {
  writeJsonStorage(PENDING_DELETES_KEY, pendingDeletes);
}

function savePendingInserts() {
  writeJsonStorage(PENDING_INSERTS_KEY, pendingInserts);
}

function isOrderDeleted(orderId: string): boolean {
  const d = pendingDeletes[orderId];
  if (!d) return false;
  const ttl = d.synced ? DELETED_TOMBSTONE_TTL_MS : 7 * 24 * 60 * 60_000;
  if (Date.now() - d.at >= ttl) {
    delete pendingDeletes[orderId];
    savePendingDeletes();
    return false;
  }
  return true;
}

function markPendingMutation(
  orderId: string,
  patch: Pick<PendingMutation, "status" | "distanciaMetros" | "notificadoGeofence">,
) {
  pendingMutations[orderId] = { ...patch, at: Date.now(), synced: false };
  savePendingMutations();
}

function markPendingMutationSynced(orderId: string, confirmedStatus: OrderStatus) {
  const pending = pendingMutations[orderId];
  if (pending && pending.status === confirmedStatus) {
    pending.synced = true;
    pending.at = Date.now();
    savePendingMutations();
  }
}

function markPendingDeletes(orderIds: string[]) {
  if (orderIds.length === 0) return;
  const now = Date.now();
  let changedMutations = false;
  let changedInserts = false;
  for (const id of orderIds) {
    pendingDeletes[id] = { at: now, synced: false };
    if (pendingMutations[id]) {
      delete pendingMutations[id];
      changedMutations = true;
    }
    if (pendingInserts[id]) {
      delete pendingInserts[id];
      changedInserts = true;
    }
  }
  savePendingDeletes();
  if (changedMutations) savePendingMutations();
  if (changedInserts) savePendingInserts();
}

function markPendingDeleteSynced(orderId: string) {
  if (pendingDeletes[orderId]) {
    pendingDeletes[orderId] = { at: Date.now(), synced: true };
    savePendingDeletes();
  }
}

function markPendingInsert(orderId: string) {
  pendingInserts[orderId] = Date.now();
  savePendingInserts();
}

function clearPendingInsert(orderId: string) {
  if (pendingInserts[orderId]) {
    delete pendingInserts[orderId];
    savePendingInserts();
  }
}

function applyPendingMutationToOrder(order: Pedido): Pedido {
  const pending = pendingMutations[order.id];
  if (!pending) return order;
  const ttl = pending.synced ? SYNCED_SHIELD_TTL_MS : PENDING_UNSYNCED_TTL_MS;
  if (Date.now() - pending.at >= ttl) {
    delete pendingMutations[order.id];
    savePendingMutations();
    return order;
  }
  if (pending.synced && order.status === pending.status) {
    return order;
  }
  return {
    ...order,
    status: pending.status,
    ...(pending.distanciaMetros !== undefined ? { distanciaMetros: pending.distanciaMetros } : {}),
    ...(pending.notificadoGeofence !== undefined
      ? { notificadoGeofence: pending.notificadoGeofence }
      : {}),
  };
}

export function sanitizeImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    /^\/[a-zA-Z0-9._/-]+(\?[a-zA-Z0-9=&._-]+)?$/.test(trimmed) &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("..")
  ) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|jpg|png|webp|avif|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Normaliza coordenadas legadas da Adega salvas em pedidos antigos no Supabase/localStorage
 * apenas quando ainda NÃO há telemetria GPS ativa (evita teleportar o motoboy real na rua).
 */
function normalizeDriverOrigin(driver?: Entregador | null): Entregador {
  if (!driver) return { ...DEFAULT_DRIVER };
  const lat = Number(driver.lat);
  const lng = Number(driver.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { ...driver, lat: DEFAULT_DRIVER.lat, lng: DEFAULT_DRIVER.lng };
  }
  if (!driver.gpsAtualizadoEm) {
    const isLegacyGarajau =
      Math.abs(lat - -22.8742) < 0.00008 && Math.abs(lng - -47.2138) < 0.00008;
    const isLegacyPaulista =
      Math.abs(lat - -23.561) < 0.002 && Math.abs(lng - -46.655) < 0.002;
    const isPrevAdegaUnmoved =
      Math.abs(lat - -22.87262) < 0.00003 && Math.abs(lng - -47.21409) < 0.00003;

    if (isLegacyGarajau || isLegacyPaulista || isPrevAdegaUnmoved) {
      return {
        ...driver,
        lat: DEFAULT_DRIVER.lat,
        lng: DEFAULT_DRIVER.lng,
      };
    }
  }
  return driver;
}

function isLegacySystemDriverRow(row: { id?: string | null; status?: string | null }): boolean {
  if (!row) return false;
  return (
    row.status === "__DRIVER__" ||
    (typeof row.id === "string" && row.id.startsWith("__driver__:"))
  );
}

function sanitizeOrders(orders: Pedido[]): Pedido[] {
  return orders
    .filter(
      (o) =>
        !isLegacySystemDriverRow(o) &&
        (!isSupabaseConfigured || !DEMO_ORDER_IDS.has(o.id)) &&
        !isOrderDeleted(o.id),
    )
    .map((o) => {
      const merged = applyPendingMutationToOrder(o);
      return {
        ...merged,
        entregador: normalizeDriverOrigin(merged.entregador),
      };
    });
}

function loadProductOverridesFromStorage(): Record<number, ProductOverride> {
  const parsed = readJsonStorage<Record<string, ProductOverride>>(PRODUCT_OVERRIDES_KEY);
  const out: Record<number, ProductOverride> = {};
  for (const [k, v] of Object.entries(parsed)) {
    const id = Number(k);
    if (Number.isFinite(id) && v && typeof v === "object") {
      out[id] = v;
    }
  }
  return out;
}

function saveProductOverridesToStorage(overrides: Record<number, ProductOverride>) {
  writeJsonStorage(PRODUCT_OVERRIDES_KEY, overrides);
}

function sanitizeFlavorOptions(list: unknown): FlavorOption[] | undefined {
  if (!Array.isArray(list)) return undefined;
  const out: FlavorOption[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item as { name?: unknown; image?: unknown; accent?: unknown };
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    if (!name) continue;
    const rawImg = typeof rec.image === "string" ? rec.image : "";
    const safeImg = sanitizeImageUrl(rawImg) || "/logo.png";
    out.push({
      name,
      image: safeImg,
      ...(typeof rec.accent === "string" && rec.accent.trim() ? { accent: rec.accent.trim() } : {}),
    });
  }
  return out;
}

function applyProductOverrides(overrides: Record<number, ProductOverride>): Product[] {
  const baseIds = new Set(PRODUCTS.map((p) => p.id));
  const merged = PRODUCTS.map((p) => {
    const ov = overrides[p.id];
    if (!ov) return p;
    const safeImg = typeof ov.image === "string" ? sanitizeImageUrl(ov.image) : null;
    const hasPriceOverride =
      typeof ov.price === "number" && Number.isFinite(ov.price) && ov.price > 0;
    const nextPrice = hasPriceOverride ? ov.price! : p.price;
    const recalculatedDiscount = hasPriceOverride
      ? p.originalPrice && nextPrice < p.originalPrice
        ? Math.max(1, Math.round(((p.originalPrice - nextPrice) / p.originalPrice) * 100))
        : undefined
      : p.discountPct;
    const { discountPct: _oldDisc, comboPrice: baseComboPrice, ...baseWithoutDiscount } = p;
    const nextComboPrice =
      ov.comboPrice === null
        ? undefined
        : typeof ov.comboPrice === "number" && Number.isFinite(ov.comboPrice) && ov.comboPrice > 0
          ? ov.comboPrice
          : baseComboPrice;
    const baseSections = p.sections ?? [];
    const nextSections =
      nextComboPrice != null && !baseSections.includes("combos")
        ? (["combos", ...baseSections] as ProductSection[])
        : ov.comboPrice === null
          ? baseSections.filter((s) => s !== "combos")
          : baseSections;
    return {
      ...baseWithoutDiscount,
      ...(nextSections.length > 0 ? { sections: nextSections } : {}),
      ...(nextComboPrice !== undefined ? { comboPrice: nextComboPrice } : {}),
      ...(typeof ov.comboLabel === "string" && ov.comboLabel.trim()
        ? { comboLabel: ov.comboLabel.trim() }
        : {}),
      ...(typeof ov.comboIceCount === "number" && ov.comboIceCount >= 1 && ov.comboIceCount <= 12
        ? { comboIceCount: Math.round(ov.comboIceCount) }
        : {}),
      ...(typeof ov.name === "string" && ov.name.trim() ? { name: ov.name.trim() } : {}),
      ...(typeof ov.desc === "string" && ov.desc.trim() ? { desc: ov.desc.trim() } : {}),
      ...(typeof ov.cat === "string" && ov.cat.trim() ? { cat: ov.cat.trim() } : {}),
      ...(typeof ov.brand === "string" && ov.brand.trim() ? { brand: ov.brand.trim() } : {}),
      price: nextPrice,
      ...(recalculatedDiscount !== undefined ? { discountPct: recalculatedDiscount } : {}),
      ...(safeImg ? { image: safeImg } : {}),
      ...(typeof ov.available === "boolean" ? { available: ov.available } : {}),
      ...(Array.isArray(ov.ginFlavors) ? { ginFlavors: ov.ginFlavors } : {}),
      ...(Array.isArray(ov.comboBalyFlavors) ? { comboBalyFlavors: ov.comboBalyFlavors } : {}),
      ...(Array.isArray(ov.comboBalyOptions) ? { comboBalyOptions: ov.comboBalyOptions } : {}),
      ...(Array.isArray(ov.comboIceFlavors) ? { comboIceFlavors: ov.comboIceFlavors } : {}),
      ...(Array.isArray(ov.comboIceOptions) ? { comboIceOptions: ov.comboIceOptions } : {}),
    };
  });

  const customProducts: Product[] = [];
  for (const [idStr, ov] of Object.entries(overrides)) {
    const id = Number(idStr);
    if (!Number.isInteger(id) || id <= 0 || baseIds.has(id)) continue;
    const name = typeof ov.name === "string" ? ov.name.trim() : "";
    const price =
      typeof ov.price === "number" && Number.isFinite(ov.price) && ov.price > 0 ? ov.price : 0;
    if (!name || price <= 0) continue;
    const safeImg =
      (typeof ov.image === "string" ? sanitizeImageUrl(ov.image) : null) || "/logo.png";
    const hasCombo =
      typeof ov.comboPrice === "number" && Number.isFinite(ov.comboPrice) && ov.comboPrice > 0;
    const resolvedCat = typeof ov.cat === "string" && ov.cat.trim() ? ov.cat.trim() : "Cervejas";
    const resolvedDesc = typeof ov.desc === "string" && ov.desc.trim() ? ov.desc.trim() : name;
    const isRet =
      resolvedCat === "Retornáveis" ||
      /retorn[aá]vel|apenas o l[ií]quido/i.test(`${name} ${resolvedDesc}`);
    const isZero = isZeroFitProduct({ name, desc: resolvedDesc, cat: resolvedCat });
    const customSections: ProductSection[] = hasCombo
      ? ["combos", "recomendados"]
      : isRet
        ? ["retornaveis"]
        : isZero
          ? ["zero"]
          : ["recomendados"];
    customProducts.push({
      id,
      name,
      cat: resolvedCat,
      ...(typeof ov.brand === "string" && ov.brand.trim() ? { brand: ov.brand.trim() } : {}),
      sections: customSections,
      ...(isRet ? { returnable: true } : {}),
      price,
      ...(hasCombo ? { comboPrice: ov.comboPrice! } : {}),
      ...(typeof ov.comboLabel === "string" && ov.comboLabel.trim()
        ? { comboLabel: ov.comboLabel.trim() }
        : {}),
      ...(typeof ov.comboIceCount === "number" && ov.comboIceCount >= 1 && ov.comboIceCount <= 12
        ? { comboIceCount: Math.round(ov.comboIceCount) }
        : {}),
      ...(Array.isArray(ov.ginFlavors) ? { ginFlavors: ov.ginFlavors } : {}),
      ...(Array.isArray(ov.comboBalyFlavors) ? { comboBalyFlavors: ov.comboBalyFlavors } : {}),
      ...(Array.isArray(ov.comboBalyOptions) ? { comboBalyOptions: ov.comboBalyOptions } : {}),
      ...(Array.isArray(ov.comboIceFlavors) ? { comboIceFlavors: ov.comboIceFlavors } : {}),
      ...(Array.isArray(ov.comboIceOptions) ? { comboIceOptions: ov.comboIceOptions } : {}),
      image: safeImg,
      emoji: "🛒",
      desc: resolvedDesc,
      temp: "Gelada",
      available: typeof ov.available === "boolean" ? ov.available : true,
    });
  }
  customProducts.sort((a, b) => b.id - a.id);
  return [...customProducts, ...merged];
}

const SSR_INITIAL_STATE: StoreState = {
  orders: INITIAL_ORDERS,
  routeQueueStops: [],
  driver: DEFAULT_DRIVER,
  whatsappLogs: [],
  redisCache: {},
  productOverrides: {},
  products: PRODUCTS,
};

function loadInitialState(): StoreState {
  if (typeof window === "undefined") {
    return SSR_INITIAL_STATE;
  }
  const productOverrides = loadProductOverridesFromStorage();
  const products = applyProductOverrides(productOverrides);
  const storageKey = getActiveStorageKey();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsedRaw: unknown = JSON.parse(raw);
      if (parsedRaw && typeof parsedRaw === "object" && !Array.isArray(parsedRaw)) {
        const parsed = parsedRaw as Partial<StoreState>;
        const rawOrders = Array.isArray(parsed.orders) ? sanitizeOrders(parsed.orders) : [];
        const orders =
          activeStoreScope === "customer"
            ? rawOrders.filter((o) => isOrderOwnedByCurrentCustomer(o))
            : rawOrders;
        return {
          orders,
          routeQueueStops: Array.isArray(parsed.routeQueueStops) ? parsed.routeQueueStops : [],
          driver: normalizeDriverOrigin(parsed.driver),
          whatsappLogs: Array.isArray(parsed.whatsappLogs) ? parsed.whatsappLogs : [],
          redisCache:
            parsed.redisCache &&
            typeof parsed.redisCache === "object" &&
            !Array.isArray(parsed.redisCache)
              ? parsed.redisCache
              : {},
          productOverrides,
          products,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    orders: isSupabaseConfigured ? [] : INITIAL_ORDERS,
    routeQueueStops: [],
    driver: DEFAULT_DRIVER,
    whatsappLogs: [],
    redisCache: {},
    productOverrides,
    products,
  };
}

let memoryState: StoreState = loadInitialState();
const listeners = new Set<() => void>();
const syncChannel =
  typeof window !== "undefined" && "BroadcastChannel" in window
    ? new window.BroadcastChannel("adega_da_vila_sync")
    : null;

let lastExternalSyncAt = 0;
let pendingExternalSyncTimer: ReturnType<typeof setTimeout> | null = null;

function runExternalSyncNow() {
  lastExternalSyncAt = Date.now();
  reloadSyncMapsFromStorage();
  memoryState = loadInitialState();
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  const handleExternalSync = () => {
    const now = Date.now();
    const elapsed = now - lastExternalSyncAt;
    if (elapsed >= 80) {
      if (pendingExternalSyncTimer !== null) {
        clearTimeout(pendingExternalSyncTimer);
        pendingExternalSyncTimer = null;
      }
      runExternalSyncNow();
      return;
    }
    if (pendingExternalSyncTimer === null) {
      pendingExternalSyncTimer = setTimeout(() => {
        pendingExternalSyncTimer = null;
        runExternalSyncNow();
      }, 80 - elapsed);
    }
  };

  window.addEventListener("storage", (e) => {
    if (
      e.key === STORAGE_KEY ||
      e.key === CUSTOMER_STORAGE_KEY ||
      e.key === PRODUCT_OVERRIDES_KEY ||
      e.key === PENDING_MUTATIONS_KEY ||
      e.key === PENDING_DELETES_KEY ||
      e.key === PENDING_INSERTS_KEY
    ) {
      handleExternalSync();
    }
  });

  syncChannel?.addEventListener("message", () => {
    handleExternalSync();
  });
}

function setState(updater: (prev: StoreState) => StoreState) {
  const next = updater(memoryState);
  const sanitized = sanitizeOrders(next.orders);
  const scopedOrders =
    activeStoreScope === "customer"
      ? sanitized.filter((o) => isOrderOwnedByCurrentCustomer(o))
      : sanitized;
  memoryState = {
    ...next,
    orders: scopedOrders,
  };
  if (typeof window !== "undefined") {
    try {
      // Nunca serializa `products` (99 itens) nem `productOverrides` (base64) dentro de STORAGE_KEY.
      // No escopo "customer", salva exclusivamente os pedidos deste cliente (isolamento total).
      window.localStorage.setItem(
        getActiveStorageKey(),
        JSON.stringify({
          orders: memoryState.orders,
          routeQueueStops: memoryState.routeQueueStops,
          driver: memoryState.driver,
          redisCache: memoryState.redisCache,
        }),
      );
    } catch {
      // ignore QuotaExceededError
    }
    try {
      syncChannel?.postMessage({ updatedAt: Date.now() });
    } catch {
      // ignore closed channel
    }
  }
  listeners.forEach((l) => l());
}

interface SupabaseOrderRow {
  id: string;
  codigo: string;
  status: OrderStatus;
  metodo_pgto: PaymentMethod;
  subtotal: number;
  frete: number;
  total: number;
  distancia_metros: number;
  notificado_geofence: boolean;
  criado_em: string;
  cliente: Usuario & { pagamento?: PaymentMetadata };
  itens: OrderItem[];
  entregador?: Entregador | null;
  pagamento?: PaymentMetadata | null;
}

function buildSupabaseClientePayload(
  cliente: Usuario,
  pagamento?: PaymentMetadata,
): Usuario & { pagamento?: PaymentMetadata } {
  return {
    ...cliente,
    ...(pagamento ? { pagamento } : {}),
  };
}

function orderToRow(order: Pedido): SupabaseOrderRow {
  return {
    id: order.id,
    codigo: order.codigo,
    status: order.status,
    metodo_pgto: order.metodoPgto,
    subtotal: Number(order.subtotal),
    frete: Number(order.frete),
    total: Number(order.total),
    distancia_metros: order.distanciaMetros,
    notificado_geofence: order.notificadoGeofence,
    criado_em: order.criadoEm,
    cliente: buildSupabaseClientePayload(order.cliente, order.pagamento),
    itens: order.itens,
    entregador: order.entregador ?? DEFAULT_DRIVER,
  };
}

function rowToOrder(row: SupabaseOrderRow): Pedido {
  const rawCliente = (row.cliente ?? {}) as Usuario & { pagamento?: PaymentMetadata };
  const { pagamento: clientePagamento, ...cleanCliente } = rawCliente;
  const resolvedPagamento = row.pagamento ?? clientePagamento;
  return {
    id: row.id,
    codigo: row.codigo,
    clienteId: cleanCliente?.id ?? `usr-${row.id}`,
    cliente: cleanCliente as Usuario,
    entregadorId: row.entregador?.id ?? DEFAULT_DRIVER.id,
    entregador: normalizeDriverOrigin(row.entregador),
    status: row.status,
    subtotal: Number(row.subtotal),
    frete: Number(row.frete),
    total: Number(row.total),
    metodoPgto: row.metodo_pgto,
    ...(resolvedPagamento ? { pagamento: resolvedPagamento } : {}),
    itens: row.itens ?? [],
    distanciaMetros: Number(row.distancia_metros ?? 1200),
    notificadoGeofence: Boolean(row.notificado_geofence),
    criadoEm: row.criado_em,
  };
}

let supabaseInitialized = false;
let realtimeChannel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
let realtimePollInterval: ReturnType<typeof setInterval> | null = null;
let realtimeTeardownTimer: ReturnType<typeof setTimeout> | null = null;
let realtimeVisibilityHandler: (() => void) | null = null;
let realtimeOnlineHandler: (() => void) | null = null;

export const ORDER_SYNC_ERROR_EVENT = "adega:order-sync-error";

const IS_VITEST_RUNTIME =
  import.meta.env["MODE"] === "test" || Boolean(import.meta.env["VITEST"]);

let forceServerDataApiForTests: boolean | null = null;

export function setUseServerDataApiForTests(enabled: boolean | null) {
  forceServerDataApiForTests = enabled;
}

function shouldUseServerDataApi(): boolean {
  if (typeof window === "undefined" || !isSupabaseConfigured) return false;
  if (forceServerDataApiForTests !== null) return forceServerDataApiForTests;
  return !IS_VITEST_RUNTIME;
}

const serverApiUtf8Encoder = new TextEncoder();

function isTransientServerFailure(status: number): boolean {
  return status === 0 || status === 429 || status >= 500;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callServerDataApi<T extends Record<string, unknown>>(
  path: string,
  options: { method?: "GET" | "POST" | "DELETE"; body?: unknown; timeoutMs?: number } = {},
): Promise<{ ok: true; data: T } | { ok: false; status: number; code?: string; message: string }> {
  const method = options.method ?? "GET";
  const serialized = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = {};
  if (serialized !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const baseInit: RequestInit = {
    method,
    credentials: "include",
    headers,
    ...(serialized !== undefined ? { body: serialized } : {}),
  };
  const useKeepalive =
    method !== "GET" &&
    serialized !== undefined &&
    serverApiUtf8Encoder.encode(serialized).byteLength < 32_000;

  const timeoutMs = options.timeoutMs ?? (path.startsWith("/api/catalog/") ? 30_000 : 15_000);
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const reqInit: RequestInit = {
      ...baseInit,
      ...(controller ? { signal: controller.signal } : {}),
    };
    let res: Response;
    if (useKeepalive) {
      try {
        res = await fetch(path, { ...reqInit, keepalive: true });
      } catch (err: unknown) {
        if (err instanceof TypeError && !controller?.signal.aborted) {
          res = await fetch(path, reqInit);
        } else {
          throw err;
        }
      }
    } else {
      res = await fetch(path, reqInit);
    }

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || json["ok"] === false) {
      const code = typeof json["code"] === "string" ? json["code"] : undefined;
      const msg =
        typeof json["message"] === "string"
          ? json["message"]
          : typeof json["error"] === "string"
            ? json["error"]
            : `HTTP ${res.status}`;
      return { ok: false, status: res.status, ...(code ? { code } : {}), message: msg };
    }
    return { ok: true, data: json as T };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        ok: false,
        status: 0,
        code: "TIMEOUT",
        message: "Tempo esgotado ao conectar com o servidor. Verifique sua internet e tente novamente.",
      };
    }
    return {
      ok: false,
      status: 0,
      message: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

function reportOrderSyncError(orderId: string, message: string) {
  console.error("Erro ao sincronizar pedido no Supabase:", message);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(ORDER_SYNC_ERROR_EVENT, { detail: { orderId, message } }),
    );
  }
}

const STATUS_RANK: Record<OrderStatus, number> = {
  PENDENTE: 1,
  PREPARANDO: 2,
  EM_ROTA: 3,
  PROXIMO_500M: 4,
  ENTREGUE: 5,
  CANCELADO: 6,
};

// Fila sequencial por pedido: garante que um PATCH antigo nunca sobrescreve um ENTREGUE ou DELETE mais novo.
const orderWriteQueues = new Map<string, Promise<void>>();

function enqueueOrderWrite(orderId: string, task: () => Promise<void>): Promise<void> {
  const prev = orderWriteQueues.get(orderId) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(task)
    .catch((err: unknown) => {
      console.error("Erro na fila de sincronização do pedido:", err);
    })
    .finally(() => {
      if (orderWriteQueues.get(orderId) === next) {
        orderWriteQueues.delete(orderId);
      }
    });
  orderWriteQueues.set(orderId, next);
  return next;
}

const PAYMENT_STATUS_RANK: Record<PaymentMetadata["status"], number> = {
  PENDENTE: 1,
  NAO_APLICAVEL: 2,
  PAGO: 3,
  ESTORNO_SOLICITADO: 4,
  FALHA_ESTORNO: 5,
  ESTORNADO: 6,
};

function mergePaymentMetadata(
  localPag?: PaymentMetadata,
  incomingPag?: PaymentMetadata,
): PaymentMetadata | undefined {
  if (!incomingPag) return localPag;
  if (!localPag) return incomingPag;
  const localRank = PAYMENT_STATUS_RANK[localPag.status] ?? 0;
  const incomingRank = PAYMENT_STATUS_RANK[incomingPag.status] ?? 0;
  if (incomingRank > localRank) {
    return incomingPag;
  }
  if (localRank > incomingRank) {
    return localPag;
  }
  return { ...localPag, ...incomingPag };
}

function mergeIncomingOrder(local: Pedido | undefined, incoming: Pedido): Pedido | null {
  if (isOrderDeleted(incoming.id)) return null;
  const mergedPayment = mergePaymentMetadata(local?.pagamento, incoming.pagamento);
  const incomingWithPayment: Pedido = mergedPayment
    ? { ...incoming, pagamento: mergedPayment }
    : incoming;
  const pending = pendingMutations[incoming.id];
  if (pending) {
    // Se o servidor já está em estado terminal (CANCELADO / ENTREGUE) mais avançado,
    // respeita o estado terminal imediatamente (ex.: cliente cancelou logo após a loja enviar).
    if (
      (incomingWithPayment.status === "CANCELADO" || incomingWithPayment.status === "ENTREGUE") &&
      STATUS_RANK[pending.status] < STATUS_RANK[incomingWithPayment.status]
    ) {
      delete pendingMutations[incoming.id];
      savePendingMutations();
      return incomingWithPayment;
    }
    const ttl = pending.synced ? SYNCED_SHIELD_TTL_MS : PENDING_UNSYNCED_TTL_MS;
    if (Date.now() - pending.at >= ttl) {
      delete pendingMutations[incoming.id];
      savePendingMutations();
      return incomingWithPayment;
    }
    if (!pending.synced || incoming.status !== pending.status) {
      return applyPendingMutationToOrder({
        ...(local ?? incomingWithPayment),
        ...incomingWithPayment,
      });
    }
  }
  return incomingWithPayment;
}

function resendPendingOperations(remote: Pedido[]) {
  const remoteById = new Map(remote.map((o) => [o.id, o]));

  // 1) Reenvia exclusões ainda não confirmadas ou que ainda aparecem no banco
  for (const [id, del] of Object.entries(pendingDeletes)) {
    if (!del.synced || remoteById.has(id)) {
      syncDeleteOrderInSupabase(id);
    }
  }

  // 2) Reenvia mudanças de status ainda não confirmadas no banco (sem regredir estados terminais)
  for (const [id, mut] of Object.entries(pendingMutations)) {
    if (isOrderDeleted(id)) continue;
    const remoteOrder = remoteById.get(id);
    if (
      remoteOrder &&
      (remoteOrder.status === "ENTREGUE" || remoteOrder.status === "CANCELADO") &&
      STATUS_RANK[mut.status] < STATUS_RANK[remoteOrder.status]
    ) {
      // Estado remoto já chegou ao fim — descarta mutação atrasada para evitar regressão
      delete pendingMutations[id];
      savePendingMutations();
      continue;
    }
    if (!mut.synced || (remoteOrder && remoteOrder.status !== mut.status)) {
      const localOrder = memoryState.orders.find((o) => o.id === id);
      syncUpdateOrderInSupabase(
        id,
        {
          status: mut.status,
          ...(mut.distanciaMetros !== undefined ? { distancia_metros: mut.distanciaMetros } : {}),
          ...(mut.notificadoGeofence !== undefined
            ? { notificado_geofence: mut.notificadoGeofence }
            : {}),
        },
        localOrder,
      );
    }
  }
}

let lastReconcileAt = 0;
let ordersReconcileInFlight = false;
let lastOrdersPollTickAt = 0;
let lastOverridesPollTickAt = 0;

const FAST_ORDERS_POLL_MS = 3_000;
const IDLE_OR_HIDDEN_POLL_MS = 15_000;

function hasActiveCustomerOrder(): boolean {
  if (Object.keys(pendingInserts).length > 0) return true;
  return memoryState.orders.some(
    (o) =>
      (o.status !== "ENTREGUE" && o.status !== "CANCELADO") ||
      o.pagamento?.status === "ESTORNO_SOLICITADO",
  );
}

function clearConfirmedPendingInserts(remoteOrders: Pedido[]) {
  for (const r of remoteOrders) {
    if (pendingInserts[r.id]) {
      clearPendingInsert(r.id);
    }
  }
}

function extractRouteQueueStops(rows: Array<{ id?: string; status?: OrderStatus; cliente?: { lat?: number; lng?: number } }>): RouteQueueStop[] {
  const stops: RouteQueueStop[] = [];
  for (const r of rows) {
    if (!r.id || (r.status !== "EM_ROTA" && r.status !== "PROXIMO_500M")) continue;
    const lat = Number(r.cliente?.lat);
    const lng = Number(r.cliente?.lng);
    stops.push({
      id: r.id,
      status: r.status,
      lat: Number.isFinite(lat) ? lat : DEFAULT_DRIVER.lat,
      lng: Number.isFinite(lng) ? lng : DEFAULT_DRIVER.lng,
    });
  }
  return stops;
}

function fetchAndReconcileSupabaseOrders(force = false) {
  if (typeof window === "undefined" || !supabase || activeStoreScope === "catalog") return;
  const now = Date.now();
  if (!force && (ordersReconcileInFlight || now - lastReconcileAt < 1000)) return;
  lastReconcileAt = now;
  ordersReconcileInFlight = true;

  if (shouldUseServerDataApi()) {
    if (activeStoreScope === "customer") {
      const customerUid = getOrCreateCustomerUid();
      const myIds = getMyOrderIds().filter((id) => /^[a-zA-Z0-9_-]{3,80}$/.test(id));
      const params = new URLSearchParams({ scope: "customer", uid: customerUid });
      if (myIds.length > 0) params.set("ids", myIds.join(","));

      void callServerDataApi<{
        orders?: SupabaseOrderRow[];
        routeQueueStops?: RouteQueueStop[];
      }>(`/api/orders/list?${params.toString()}`)
        .then((res) => {
          if (!res.ok || !Array.isArray(res.data.orders)) return;
          const mapped = res.data.orders
            .filter((r) => !isLegacySystemDriverRow(r))
            .map(rowToOrder)
            .filter((o) => isOrderOwnedByCurrentCustomer(o, myIds));
          clearConfirmedPendingInserts(mapped);
          const remoteIds = new Set(mapped.map((o) => o.id));
          const nowMs = Date.now();
          const missingPendingInserts: Pedido[] = [];
          const queueStops = Array.isArray(res.data.routeQueueStops)
            ? res.data.routeQueueStops
            : memoryState.routeQueueStops;

          setState((prev) => {
            const localById = new Map(prev.orders.map((o) => [o.id, o]));
            for (const o of prev.orders) {
              const insertAt = pendingInserts[o.id];
              if (
                !remoteIds.has(o.id) &&
                !isOrderDeleted(o.id) &&
                !DEMO_ORDER_IDS.has(o.id) &&
                isOrderOwnedByCurrentCustomer(o, myIds) &&
                typeof insertAt === "number" &&
                nowMs - insertAt < PENDING_UNSYNCED_TTL_MS
              ) {
                missingPendingInserts.push(o);
              }
            }
            const mergedRemote: Pedido[] = [];
            for (const r of mapped) {
              const merged = mergeIncomingOrder(localById.get(r.id), r);
              if (merged) mergedRemote.push(merged);
            }
            return {
              ...prev,
              orders: [...missingPendingInserts, ...mergedRemote],
              routeQueueStops: queueStops,
            };
          });

          resendPendingOperations(mapped);
          for (const localOrder of missingPendingInserts) {
            void syncInsertOrderToSupabase(localOrder);
          }
        })
        .finally(() => {
          ordersReconcileInFlight = false;
        });
      return;
    }

    void callServerDataApi<{ orders?: SupabaseOrderRow[] }>("/api/orders/list?scope=staff")
      .then((res) => {
        if (!res.ok || !Array.isArray(res.data.orders)) return;
        const mapped = res.data.orders.filter((r) => !isLegacySystemDriverRow(r)).map(rowToOrder);
        clearConfirmedPendingInserts(mapped);
        const remoteIds = new Set(mapped.map((o) => o.id));
        const nowMs = Date.now();
        const missingPendingInserts: Pedido[] = [];
        const queueStops = extractRouteQueueStops(
          mapped.map((o) => ({ id: o.id, status: o.status, cliente: o.cliente })),
        );

        setState((prev) => {
          const localById = new Map(prev.orders.map((o) => [o.id, o]));
          for (const o of prev.orders) {
            const insertAt = pendingInserts[o.id];
            if (
              !remoteIds.has(o.id) &&
              !isOrderDeleted(o.id) &&
              !DEMO_ORDER_IDS.has(o.id) &&
              typeof insertAt === "number" &&
              nowMs - insertAt < PENDING_UNSYNCED_TTL_MS
            ) {
              missingPendingInserts.push(o);
            }
          }
          const mergedRemote: Pedido[] = [];
          for (const r of mapped) {
            const merged = mergeIncomingOrder(localById.get(r.id), r);
            if (merged) mergedRemote.push(merged);
          }
          return {
            ...prev,
            orders: [...missingPendingInserts, ...mergedRemote],
            routeQueueStops: queueStops,
          };
        });

        resendPendingOperations(mapped);
        for (const localOrder of missingPendingInserts) {
          void syncInsertOrderToSupabase(localOrder);
        }
      })
      .finally(() => {
        ordersReconcileInFlight = false;
      });
    return;
  }

  if (activeStoreScope === "customer") {
    const client = supabase;
    const customerUid = getOrCreateCustomerUid();
    const myIds = getMyOrderIds().filter((id) => /^[a-zA-Z0-9_-]{3,80}$/.test(id));

    // 1) Busca apenas os pedidos pertencentes a ESTE cliente único (zero PII de outros clientes!)
    const ownQuery =
      myIds.length > 0
        ? client
          .from("orders")
          .select("*")
          .or(`cliente->>id.eq.${customerUid},id.in.(${myIds.join(",")})`)
          .order("created_at", { ascending: false })
          .limit(40)
        : client
          .from("orders")
          .select("*")
          .eq("cliente->>id", customerUid)
          .order("created_at", { ascending: false })
          .limit(40);

    // 2) Busca apenas metadados anônimos de fila (id, status, lat, lng) para calcular "Entrega X de Y"
    const queueQuery = client
      .from("orders")
      .select("id,status,cliente")
      .in("status", ["EM_ROTA", "PROXIMO_500M"])
      .limit(30);

    void Promise.all([ownQuery, queueQuery])
      .then(([ownRes, queueRes]) => {
        if (ownRes.error || !ownRes.data) return;
        const mapped = (ownRes.data as SupabaseOrderRow[])
          .filter((r) => !isLegacySystemDriverRow(r))
          .map(rowToOrder)
          .filter((o) => isOrderOwnedByCurrentCustomer(o, myIds));
        clearConfirmedPendingInserts(mapped);
        const remoteIds = new Set(mapped.map((o) => o.id));
        const nowMs = Date.now();
        const missingPendingInserts: Pedido[] = [];
        const queueStops =
          !queueRes.error && Array.isArray(queueRes.data)
            ? extractRouteQueueStops(
              queueRes.data as Array<{
                id?: string;
                status?: OrderStatus;
                cliente?: { lat?: number; lng?: number };
              }>,
            )
            : memoryState.routeQueueStops;

        setState((prev) => {
          const localById = new Map(prev.orders.map((o) => [o.id, o]));
          for (const o of prev.orders) {
            const insertAt = pendingInserts[o.id];
            if (
              !remoteIds.has(o.id) &&
              !isOrderDeleted(o.id) &&
              !DEMO_ORDER_IDS.has(o.id) &&
              isOrderOwnedByCurrentCustomer(o, myIds) &&
              typeof insertAt === "number" &&
              nowMs - insertAt < PENDING_UNSYNCED_TTL_MS
            ) {
              missingPendingInserts.push(o);
            }
          }
          const mergedRemote: Pedido[] = [];
          for (const r of mapped) {
            const merged = mergeIncomingOrder(localById.get(r.id), r);
            if (merged) mergedRemote.push(merged);
          }
          return {
            ...prev,
            orders: [...missingPendingInserts, ...mergedRemote],
            routeQueueStops: queueStops,
          };
        });

        resendPendingOperations(mapped);
        for (const localOrder of missingPendingInserts) {
          void syncInsertOrderToSupabase(localOrder);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        ordersReconcileInFlight = false;
      });
    return;
  }

  void supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100)
    .then(
      ({ data, error }) => {
        ordersReconcileInFlight = false;
        if (error || !data) return;
        const rawRows = data as SupabaseOrderRow[];
        if (supabase) {
          for (const r of rawRows) {
            if (isLegacySystemDriverRow(r) && r.id) {
              void Promise.resolve(supabase.from("orders").delete().eq("id", r.id)).catch(
                () => undefined,
              );
            }
          }
        }
        const mapped = rawRows.filter((r) => !isLegacySystemDriverRow(r)).map(rowToOrder);
        clearConfirmedPendingInserts(mapped);
        const remoteIds = new Set(mapped.map((o) => o.id));
        const nowMs = Date.now();
        const missingPendingInserts: Pedido[] = [];
        const queueStops = extractRouteQueueStops(
          mapped.map((o) => ({ id: o.id, status: o.status, cliente: o.cliente })),
        );

        setState((prev) => {
          const localById = new Map(prev.orders.map((o) => [o.id, o]));
          for (const o of prev.orders) {
            const insertAt = pendingInserts[o.id];
            if (
              !remoteIds.has(o.id) &&
              !isOrderDeleted(o.id) &&
              !DEMO_ORDER_IDS.has(o.id) &&
              typeof insertAt === "number" &&
              nowMs - insertAt < PENDING_UNSYNCED_TTL_MS
            ) {
              missingPendingInserts.push(o);
            }
          }
          const mergedRemote: Pedido[] = [];
          for (const r of mapped) {
            const merged = mergeIncomingOrder(localById.get(r.id), r);
            if (merged) mergedRemote.push(merged);
          }
          return {
            ...prev,
            orders: [...missingPendingInserts, ...mergedRemote],
            routeQueueStops: queueStops,
          };
        });

        resendPendingOperations(mapped);

        for (const localOrder of missingPendingInserts) {
          void syncInsertOrderToSupabase(localOrder);
        }
      },
      () => {
        ordersReconcileInFlight = false;
      },
    );
}

function applyQueueStopDelta(
  prevStops: RouteQueueStop[],
  orderId: string,
  status: OrderStatus | "DELETED",
  lat?: number,
  lng?: number,
): RouteQueueStop[] {
  const without = prevStops.filter((s) => s.id !== orderId);
  if (status === "EM_ROTA" || status === "PROXIMO_500M") {
    return [
      ...without,
      {
        id: orderId,
        status,
        lat: typeof lat === "number" && Number.isFinite(lat) ? lat : DEFAULT_DRIVER.lat,
        lng: typeof lng === "number" && Number.isFinite(lng) ? lng : DEFAULT_DRIVER.lng,
      },
    ];
  }
  return without;
}

function teardownSupabaseRealtime() {
  if (realtimeTeardownTimer !== null) {
    clearTimeout(realtimeTeardownTimer);
    realtimeTeardownTimer = null;
  }
  if (realtimePollInterval !== null) {
    clearInterval(realtimePollInterval);
    realtimePollInterval = null;
  }
  if (typeof document !== "undefined" && realtimeVisibilityHandler) {
    document.removeEventListener("visibilitychange", realtimeVisibilityHandler);
  }
  if (typeof window !== "undefined") {
    if (realtimeVisibilityHandler) {
      window.removeEventListener("focus", realtimeVisibilityHandler);
    }
    if (realtimeOnlineHandler) {
      window.removeEventListener("online", realtimeOnlineHandler);
    }
  }
  realtimeVisibilityHandler = null;
  realtimeOnlineHandler = null;
  const channelToRemove = realtimeChannel;
  realtimeChannel = null;
  supabaseInitialized = false;
  if (channelToRemove && supabase && typeof supabase.removeChannel === "function") {
    try {
      void Promise.resolve(supabase.removeChannel(channelToRemove)).catch(() => undefined);
    } catch {
      // ignore cleanup errors
    }
  }
}

function initSupabaseRealtime() {
  if (realtimeTeardownTimer !== null) {
    clearTimeout(realtimeTeardownTimer);
    realtimeTeardownTimer = null;
  }
  if (supabaseInitialized || typeof window === "undefined" || !supabase) return;
  supabaseInitialized = true;
  try {
    window.localStorage.removeItem("adega_motoboys_v1");
    window.localStorage.removeItem("adega_motoboys_v2");
    window.localStorage.removeItem("adega_motoboy_me_v1");
  } catch {
    // ignore storage errors
  }

  const initNow = Date.now();
  lastOrdersPollTickAt = initNow;
  lastOverridesPollTickAt = initNow;
  fetchAndReconcileSupabaseOrders();
  fetchProductOverridesFromSupabase();

  realtimeVisibilityHandler = () => {
    if (document.visibilityState === "visible") {
      const now = Date.now();
      lastOrdersPollTickAt = now;
      lastOverridesPollTickAt = now;
      fetchAndReconcileSupabaseOrders();
      fetchProductOverridesFromSupabase();
    }
  };
  realtimeOnlineHandler = () => {
    const now = Date.now();
    lastOrdersPollTickAt = now;
    lastOverridesPollTickAt = now;
    fetchAndReconcileSupabaseOrders(true);
    fetchProductOverridesFromSupabase();
  };
  document.addEventListener("visibilitychange", realtimeVisibilityHandler);
  window.addEventListener("focus", realtimeVisibilityHandler);
  window.addEventListener("online", realtimeOnlineHandler);

  // Com RLS fechado em public.orders, o browser sincroniza via /api/orders/list:
  // 3s quando visível em /pedidos, /motoboy ou cliente com pedido ativo; 15s quando ocioso/oculto.
  realtimePollInterval = setInterval(() => {
    const now = Date.now();
    const isVisible = document.visibilityState === "visible";
    const needsFastOrders =
      activeStoreScope === "staff" ||
      (activeStoreScope === "customer" && hasActiveCustomerOrder());

    if (activeStoreScope !== "catalog") {
      if (isVisible && needsFastOrders) {
        lastOrdersPollTickAt = now;
        fetchAndReconcileSupabaseOrders();
      } else if (
        ((isVisible && activeStoreScope === "customer") || (!isVisible && needsFastOrders)) &&
        now - lastOrdersPollTickAt >= IDLE_OR_HIDDEN_POLL_MS
      ) {
        lastOrdersPollTickAt = now;
        fetchAndReconcileSupabaseOrders();
      }
    }

    if (isVisible && now - lastOverridesPollTickAt >= IDLE_OR_HIDDEN_POLL_MS) {
      lastOverridesPollTickAt = now;
      fetchProductOverridesFromSupabase();
    }
  }, FAST_ORDERS_POLL_MS);

  const channel = supabase
    .channel("adega-orders-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      (payload) => {
        if (activeStoreScope === "catalog") return;
        if (payload.eventType === "INSERT" && payload.new) {
          if (isLegacySystemDriverRow(payload.new as { id?: string; status?: string })) return;
          const incoming = rowToOrder(payload.new as SupabaseOrderRow);
          if (isOrderDeleted(incoming.id)) return;
          if (activeStoreScope === "customer" && !isOrderOwnedByCurrentCustomer(incoming)) {
            setState((prev) => ({
              ...prev,
              routeQueueStops: applyQueueStopDelta(
                prev.routeQueueStops,
                incoming.id,
                incoming.status,
                incoming.cliente.lat,
                incoming.cliente.lng,
              ),
            }));
            return;
          }
          setState((prev) => {
            const nextQueue = applyQueueStopDelta(
              prev.routeQueueStops,
              incoming.id,
              incoming.status,
              incoming.cliente.lat,
              incoming.cliente.lng,
            );
            if (prev.orders.some((o) => o.id === incoming.id)) {
              const nextOrders: Pedido[] = [];
              for (const o of prev.orders) {
                if (o.id === incoming.id) {
                  const merged = mergeIncomingOrder(o, incoming);
                  if (merged) nextOrders.push(merged);
                } else {
                  nextOrders.push(o);
                }
              }
              return { ...prev, orders: nextOrders, routeQueueStops: nextQueue };
            }
            const merged = mergeIncomingOrder(undefined, incoming);
            return merged
              ? { ...prev, orders: [merged, ...prev.orders], routeQueueStops: nextQueue }
              : { ...prev, routeQueueStops: nextQueue };
          });
        } else if (payload.eventType === "UPDATE" && payload.new) {
          if (isLegacySystemDriverRow(payload.new as { id?: string; status?: string })) return;
          const updated = rowToOrder(payload.new as SupabaseOrderRow);
          if (isOrderDeleted(updated.id)) return;
          if (activeStoreScope === "customer" && !isOrderOwnedByCurrentCustomer(updated)) {
            setState((prev) => ({
              ...prev,
              routeQueueStops: applyQueueStopDelta(
                prev.routeQueueStops,
                updated.id,
                updated.status,
                updated.cliente.lat,
                updated.cliente.lng,
              ),
            }));
            return;
          }
          setState((prev) => {
            const nextQueue = applyQueueStopDelta(
              prev.routeQueueStops,
              updated.id,
              updated.status,
              updated.cliente.lat,
              updated.cliente.lng,
            );
            let found = false;
            const nextOrders: Pedido[] = [];
            for (const o of prev.orders) {
              if (o.id === updated.id) {
                found = true;
                const merged = mergeIncomingOrder(o, updated);
                if (merged) nextOrders.push(merged);
              } else {
                nextOrders.push(o);
              }
            }
            if (!found) {
              const merged = mergeIncomingOrder(undefined, updated);
              if (merged) nextOrders.unshift(merged);
            }
            return { ...prev, orders: nextOrders, routeQueueStops: nextQueue };
          });
        } else if (payload.eventType === "DELETE" && payload.old) {
          const deletedId = (payload.old as { id?: string }).id;
          if (!deletedId) return;
          markPendingDeletes([deletedId]);
          markPendingDeleteSynced(deletedId);
          setState((prev) => ({
            ...prev,
            orders: prev.orders.filter((o) => o.id !== deletedId),
            routeQueueStops: applyQueueStopDelta(prev.routeQueueStops, deletedId, "DELETED"),
          }));
        }
      },
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "product_overrides" },
      () => {
        fetchProductOverridesFromSupabase();
      },
    );

  const subscribed = channel.subscribe((status) => {
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      fetchAndReconcileSupabaseOrders(true);
      fetchProductOverridesFromSupabase();
    }
  });
  realtimeChannel = subscribed ?? channel;
}

const insertsInFlight = new Map<string, Promise<boolean>>();
const ORDER_INSERT_RETRY_DELAYS_MS = [400, 1_200];

function syncInsertOrderToSupabase(order: Pedido): Promise<boolean> {
  if (!supabase || isOrderDeleted(order.id)) return Promise.resolve(false);
  if (shouldUseServerDataApi()) {
    const existingFlight = insertsInFlight.get(order.id);
    if (existingFlight) return existingFlight;
    if (!pendingInserts[order.id]) return Promise.resolve(true);

    let succeeded = false;
    const flight = enqueueOrderWrite(order.id, async () => {
      if (isOrderDeleted(order.id)) return;
      if (!pendingInserts[order.id]) {
        succeeded = true;
        return;
      }

      const maxAttempts = ORDER_INSERT_RETRY_DELAYS_MS.length + 1;
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        if (isOrderDeleted(order.id)) return;
        if (!pendingInserts[order.id]) {
          succeeded = true;
          return;
        }
        const latestSnapshot = memoryState.orders.find((o) => o.id === order.id) ?? order;
        const res = await callServerDataApi<{ codigo?: string }>("/api/orders/create", {
          method: "POST",
          body: orderToRow(latestSnapshot),
        });
        if (res.ok) {
          if (
            typeof res.data.codigo === "string" &&
            res.data.codigo &&
            res.data.codigo !== latestSnapshot.codigo
          ) {
            const nextCodigo = res.data.codigo;
            setState((prev) => ({
              ...prev,
              orders: prev.orders.map((o) => (o.id === order.id ? { ...o, codigo: nextCodigo } : o)),
            }));
          }
          clearPendingInsert(order.id);
          succeeded = true;
          return;
        }

        console.error("Erro ao salvar pedido no servidor:", res.message);
        if (!isTransientServerFailure(res.status)) {
          reportOrderSyncError(order.id, res.message);
          return;
        }
        const delayMs = ORDER_INSERT_RETRY_DELAYS_MS[attempt];
        if (delayMs !== undefined) {
          await sleepMs(delayMs);
        }
      }
    })
      .then(() => succeeded)
      .finally(() => {
        if (insertsInFlight.get(order.id) === flight) {
          insertsInFlight.delete(order.id);
        }
      });

    insertsInFlight.set(order.id, flight);
    return flight;
  }
  const client = supabase;
  let succeeded = false;
  return enqueueOrderWrite(order.id, async () => {
    if (isOrderDeleted(order.id)) return;
    if (!pendingInserts[order.id]) {
      succeeded = true;
      return;
    }

    // Numeração sequencial sincronizada com o banco a partir de #0000:
    // busca os códigos existentes para nunca colidir entre clientes diferentes.
    let orderToSave = order;
    try {
      const { data: existingCodes } = await client
        .from("orders")
        .select("id,codigo")
        .order("created_at", { ascending: false })
        .limit(500);
      if (Array.isArray(existingCodes)) {
        let maxSeq = -1;
        for (const row of existingCodes as Array<{ id?: string; codigo?: string }>) {
          if (!row || row.id === order.id) continue;
          const parsed = parseSequentialOrderCode(row.codigo);
          if (parsed !== null && parsed > maxSeq) {
            maxSeq = parsed;
          }
        }
        const nextCodigo = formatSequentialOrderCode(maxSeq + 1);
        if (nextCodigo !== order.codigo) {
          orderToSave = { ...order, codigo: nextCodigo };
          setState((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === order.id ? { ...o, codigo: nextCodigo } : o)),
          }));
        }
      }
    } catch {
      // Se falhar a leitura prévia, mantém o código sequencial calculado localmente
    }

    if (isOrderDeleted(order.id)) return;
    const { error } = await client
      .from("orders")
      .upsert(orderToRow(orderToSave), { onConflict: "id" });
    if (error) {
      console.error("Erro ao salvar pedido no Supabase:", error.message);
      return;
    }
    clearPendingInsert(order.id);
    succeeded = true;
  }).then(() => succeeded);
}

/**
 * Garante que um pedido recém-criado localmente já foi persistido em `/api/orders/create`
 * antes de fluxos dependentes do banco (ex.: confirmação de pagamento PIX ou cancelamento).
 */
export async function ensureOrderPersistedOnServer(orderId: string): Promise<boolean> {
  if (!orderId || isOrderDeleted(orderId)) return false;
  if (!supabase || !shouldUseServerDataApi()) return true;
  const existingFlight = insertsInFlight.get(orderId);
  if (existingFlight) {
    return existingFlight;
  }
  if (!pendingInserts[orderId]) {
    return true;
  }
  const localOrder = memoryState.orders.find((o) => o.id === orderId);
  if (!localOrder) return false;
  return syncInsertOrderToSupabase(localOrder);
}

function syncUpdateOrderInSupabase(
  orderId: string,
  patch: Partial<
    Pick<
      SupabaseOrderRow,
      "status" | "distancia_metros" | "notificado_geofence" | "entregador" | "cliente"
    >
  >,
  fallbackFullOrder?: Pedido,
): Promise<void> {
  if (!supabase || isOrderDeleted(orderId)) return Promise.resolve();
  if (shouldUseServerDataApi()) {
    return enqueueOrderWrite(orderId, async () => {
      if (isOrderDeleted(orderId)) return;
      const res = await callServerDataApi("/api/orders/update", {
        method: "POST",
        body: {
          orderId,
          mode: "patch",
          patch,
          ...(fallbackFullOrder ? { fallbackFullOrder: orderToRow(fallbackFullOrder) } : {}),
        },
      });
      if (!res.ok) {
        reportOrderSyncError(orderId, res.message);
        return;
      }
      if (fallbackFullOrder) clearPendingInsert(orderId);
      if (patch.status) markPendingMutationSynced(orderId, patch.status);
    });
  }
  const client = supabase;
  return enqueueOrderWrite(orderId, async () => {
    if (isOrderDeleted(orderId)) return;
    try {
      const { data, error } = await client
        .from("orders")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", orderId)
        .select("id");
      if (error) {
        reportOrderSyncError(orderId, error.message);
        return;
      }
      if ((!data || data.length === 0) && fallbackFullOrder) {
        const { error: upsertErr } = await client
          .from("orders")
          .upsert(orderToRow(fallbackFullOrder), { onConflict: "id" });
        if (upsertErr) {
          reportOrderSyncError(orderId, upsertErr.message);
          return;
        }
        clearPendingInsert(orderId);
        if (patch.status) markPendingMutationSynced(orderId, patch.status);
        return;
      }
      if (patch.status) markPendingMutationSynced(orderId, patch.status);
    } catch (err: unknown) {
      reportOrderSyncError(orderId, err instanceof Error ? err.message : String(err));
    }
  });
}

function syncDeleteOrderInSupabase(orderId: string) {
  if (!supabase) return;
  if (shouldUseServerDataApi()) {
    void enqueueOrderWrite(orderId, async () => {
      const res = await callServerDataApi("/api/orders", {
        method: "DELETE",
        body: { orderId },
      });
      if (!res.ok) {
        console.error("Erro ao excluir pedido no servidor:", res.message);
        return;
      }
      markPendingDeleteSynced(orderId);
    });
    return;
  }
  const client = supabase;
  void enqueueOrderWrite(orderId, async () => {
    const { error } = await client.from("orders").delete().eq("id", orderId);
    if (error) {
      console.error("Erro ao excluir pedido no Supabase:", error.message);
      return;
    }
    markPendingDeleteSynced(orderId);
  });
}

function syncClearCancelledInSupabase(orderIds: string[]) {
  if (!supabase) return;
  if (shouldUseServerDataApi()) {
    void callServerDataApi("/api/orders", {
      method: "DELETE",
      body: { clearCancelled: true },
    }).then((res) => {
      if (!res.ok) {
        console.error("Erro ao limpar cancelados no servidor:", res.message);
        return;
      }
      for (const id of orderIds) {
        markPendingDeleteSynced(id);
      }
    });
    return;
  }
  const client = supabase;
  for (const id of orderIds) {
    syncDeleteOrderInSupabase(id);
  }
  void client
    .from("orders")
    .delete()
    .eq("status", "CANCELADO")
    .then(
      ({ error }) => {
        if (error) console.error("Erro ao limpar cancelados no Supabase:", error.message);
      },
      (err: unknown) => {
        console.error("Erro ao limpar cancelados no Supabase:", err);
      },
    );
}

/**
 * Mirrors src/workers/whatsappWorker.ts:
 * Checks Redis cache key (`geofence_notified:${orderId}`), verifies <= 500m radius,
 * sets Redis key with 24h TTL, records a local notification log and updates order status.
 * NOTE: Does NOT send a real WhatsApp message on its own (only log + status).
 */
export function checkGeofenceAndNotify(
  orderId: string,
  distanciaMetros: number,
): WhatsAppNotificationLog | null {
  if (!Number.isFinite(distanciaMetros) || distanciaMetros < 0) {
    return null;
  }
  const safeDistance = Math.round(distanciaMetros);
  const cacheKey = `geofence_notified:${orderId}`;
  if (memoryState.redisCache[cacheKey]) {
    return null;
  }

  if (safeDistance > 500) {
    return null;
  }

  const order = memoryState.orders.find((o) => o.id === orderId);
  if (!order || order.status === "CANCELADO" || order.status === "ENTREGUE") return null;

  const msg = `🍺 Olá, ${order.cliente.nome.split(" ")[0]}! Seu entregador ${order.entregador?.nome ?? DEFAULT_DRIVER.nome
    } está a apenas ${safeDistance}m do seu endereço (${order.cliente.endereco
    }). Prepare-se para receber seu pedido ${order.codigo} trincando! (+18: apresente documento se solicitado).`;

  const logEntry: WhatsAppNotificationLog = {
    id: `wa-${Date.now()}`,
    orderId: order.id,
    cacheKey,
    telefoneMascarado: anonymizePhoneLGPD(order.cliente.telefone),
    telefoneReal: order.cliente.telefone,
    clienteNome: order.cliente.nome,
    distanciaMetros: safeDistance,
    mensagem: msg,
    disparadoEm: new Date().toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  };

  setState((prev) => ({
    ...prev,
    redisCache: {
      ...prev.redisCache,
      [cacheKey]: "true (EX 86400s)",
    },
    whatsappLogs: [logEntry, ...prev.whatsappLogs],
    orders: prev.orders.map((o) =>
      o.id === orderId
        ? {
          ...o,
          notificadoGeofence: true,
          status: safeDistance === 0 ? "ENTREGUE" : "PROXIMO_500M",
        }
        : o,
    ),
  }));

  return logEntry;
}

export function updateOrderDistance(
  orderId: string,
  newDistanceMeters: number,
): WhatsAppNotificationLog | null {
  if (!Number.isFinite(newDistanceMeters) || newDistanceMeters < 0) {
    return null;
  }
  const existing = memoryState.orders.find((o) => o.id === orderId);
  if (!existing || existing.status === "CANCELADO" || existing.status === "ENTREGUE") {
    return null;
  }

  const clamped = Math.max(0, Math.round(newDistanceMeters));
  const nextStatus: OrderStatus =
    clamped === 0 ? "ENTREGUE" : clamped <= 500 ? "PROXIMO_500M" : "EM_ROTA";
  const geofenced = clamped <= 500 && clamped > 0;
  markPendingMutation(orderId, {
    status: nextStatus,
    distanciaMetros: clamped,
    ...(geofenced ? { notificadoGeofence: true } : {}),
  });

  let updatedOrder: Pedido | undefined;
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id !== orderId) return o;
      updatedOrder = {
        ...o,
        distanciaMetros: clamped,
        status: nextStatus,
        ...(geofenced ? { notificadoGeofence: true } : {}),
      };
      return updatedOrder;
    }),
  }));

  syncUpdateOrderInSupabase(
    orderId,
    {
      distancia_metros: clamped,
      status: nextStatus,
      ...(geofenced ? { notificado_geofence: true } : {}),
    },
    updatedOrder,
  );

  if (geofenced) {
    return checkGeofenceAndNotify(orderId, clamped);
  }
  return null;
}

function generateUniqueOrderId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 6)
      : Math.random().toString(36).slice(2, 8);
  return `ped-${Date.now()}-${rand}`;
}

const ORDER_SEQ_EPOCH_ISO = "2026-12-26T00:00:00.000Z";

function parseSequentialOrderCode(codigo?: string): number | null {
  if (!codigo) return null;
  const m = codigo.trim().match(/^#(\d+)$/);
  if (!m) return null;
  const num = Number.parseInt(m[1]!, 10);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function formatSequentialOrderCode(seq: number): string {
  const safe = Math.max(0, Math.floor(seq));
  return `#${String(safe).padStart(4, "0")}`;
}

function computeNextLocalSequentialOrderCode(existingOrders: Pedido[]): string {
  const epochMs = Date.parse(ORDER_SEQ_EPOCH_ISO);
  let maxSeq = -1;
  for (const o of existingOrders) {
    const createdMs = Date.parse(o.criadoEm) || 0;
    // Ignora códigos aleatórios antigos (4 dígitos >= 1000 criados antes do reset sequencial)
    const parsed = parseSequentialOrderCode(o.codigo);
    if (parsed === null) continue;
    if (parsed >= 1000 && createdMs > 0 && createdMs < epochMs) continue;
    if (parsed > maxSeq) maxSeq = parsed;
  }
  return formatSequentialOrderCode(maxSeq + 1);
}

export function createNewOrder(params: {
  id?: string;
  nome: string;
  telefone: string;
  email?: string;
  endereco: string;
  lat: number;
  lng: number;
  metodoPgto: PaymentMethod;
  pagamento?: PaymentMetadata;
  subtotal: number;
  frete: number;
  itens: OrderItem[];
  distanciaKm: number;
  localizacaoPrecisa?: boolean;
  accuracyMetros?: number;
  trocoPara?: number;
}): Pedido {
  const codigo = computeNextLocalSequentialOrderCode(memoryState.orders);
  const id = params.id ?? generateUniqueOrderId();
  const customerUid = getOrCreateCustomerUid();
  const safeLat = isValidLatLng(params.lat, params.lng) ? params.lat : DEFAULT_DRIVER.lat;
  const safeLng = isValidLatLng(params.lat, params.lng) ? params.lng : DEFAULT_DRIVER.lng;
  const safeAccuracy =
    typeof params.accuracyMetros === "number" &&
    Number.isFinite(params.accuracyMetros) &&
    params.accuracyMetros >= 0
      ? Math.round(params.accuracyMetros)
      : undefined;
  const safeTrocoPara =
    typeof params.trocoPara === "number" &&
    Number.isFinite(params.trocoPara) &&
    params.trocoPara >= 0
      ? roundMoneyCents(params.trocoPara)
      : undefined;
  const safeSubtotal = Math.max(0, roundMoneyCents(params.subtotal));
  const safeFrete = Math.max(0, roundMoneyCents(params.frete));
  const safeTotal = roundMoneyCents(safeSubtotal + safeFrete);
  const safeDistanciaMetros =
    Number.isFinite(params.distanciaKm) && params.distanciaKm >= 0
      ? Math.round(params.distanciaKm * 1000)
      : 0;
  const clonedItems: OrderItem[] = Array.isArray(params.itens)
    ? params.itens.map((item) => ({
        ...item,
        price: Math.max(0, roundMoneyCents(item.price)),
        qty: Number.isFinite(item.qty) ? Math.max(0, Math.round(item.qty)) : 0,
      }))
    : [];

  const cliente: Usuario = {
    id: customerUid,
    nome: params.nome.trim() || "Cliente",
    email: params.email?.trim() || getUniqueCustomerEmail(customerUid),
    telefone: params.telefone.replace(/\D/g, ""),
    dataNasc: "",
    endereco: params.endereco,
    lat: safeLat,
    lng: safeLng,
    localizacaoPrecisa: Boolean(params.localizacaoPrecisa),
    ...(safeAccuracy !== undefined ? { accuracyMetros: safeAccuracy } : {}),
    ...(safeTrocoPara !== undefined ? { trocoPara: safeTrocoPara } : {}),
    criadoEm: new Date().toISOString(),
  };

  const newOrder: Pedido = {
    id,
    codigo,
    clienteId: cliente.id,
    cliente,
    entregadorId: DEFAULT_DRIVER.id,
    entregador: { ...DEFAULT_DRIVER },
    status: "PENDENTE",
    subtotal: safeSubtotal,
    frete: safeFrete,
    total: safeTotal,
    metodoPgto: params.metodoPgto,
    pagamento: params.pagamento ?? createInitialPaymentMetadata(params.metodoPgto),
    itens: clonedItems,
    distanciaMetros: safeDistanciaMetros,
    notificadoGeofence: false,
    criadoEm: new Date().toISOString(),
  };

  markPendingInsert(newOrder.id);
  rememberMyOrderId(newOrder.id);
  setState((prev) => ({
    ...prev,
    orders: [newOrder, ...prev.orders],
  }));
  syncInsertOrderToSupabase(newOrder);

  return newOrder;
}

const MY_ORDER_IDS_KEY = "adega_da_vila_my_order_ids_v1";

export function getMyOrderIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MY_ORDER_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function rememberMyOrderId(orderId: string) {
  if (typeof window === "undefined" || !orderId) return;
  try {
    const current = getMyOrderIds();
    const next = [orderId, ...current.filter((id) => id !== orderId)].slice(0, 20);
    window.localStorage.setItem(MY_ORDER_IDS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function removeMyOrderId(orderId: string): string[] {
  const next = getMyOrderIds().filter((id) => id !== orderId);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(MY_ORDER_IDS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function updateOrderClienteCoords(
  orderId: string,
  lat: number,
  lng: number,
  localizacaoPrecisa: boolean,
  accuracyMetros?: number,
  force = false,
) {
  if (!isValidLatLng(lat, lng)) return;
  const safeAccuracy =
    typeof accuracyMetros === "number" && Number.isFinite(accuracyMetros) && accuracyMetros >= 0
      ? Math.round(accuracyMetros)
      : undefined;
  let updatedOrder: Pedido | undefined;
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id !== orderId) return o;
      // Sem force=true, nunca troca uma coordenada de GPS de apoio por uma aproximada
      if (!force && o.cliente.localizacaoPrecisa && !localizacaoPrecisa) return o;
      const baseCliente: Usuario = {
        ...o.cliente,
        lat,
        lng,
        localizacaoPrecisa,
      };
      if (safeAccuracy !== undefined) {
        baseCliente.accuracyMetros = safeAccuracy;
      } else if (!localizacaoPrecisa) {
        delete baseCliente.accuracyMetros;
      }
      updatedOrder = { ...o, cliente: baseCliente };
      return updatedOrder;
    }),
  }));
  const client = supabase;
  if (!updatedOrder || !client || isOrderDeleted(orderId)) return;
  const orderToSave = updatedOrder;
  if (shouldUseServerDataApi()) {
    if (pendingInserts[orderId]) {
      void syncInsertOrderToSupabase(orderToSave);
    }
    enqueueOrderWrite(orderId, async () => {
      if (isOrderDeleted(orderId)) return;
      const res = await callServerDataApi("/api/orders/update", {
        method: "POST",
        body: {
          orderId,
          mode: "customer_coords",
          coords: {
            lat,
            lng,
            localizacaoPrecisa,
            ...(safeAccuracy !== undefined ? { accuracyMetros: safeAccuracy } : {}),
          },
        },
      });
      if (!res.ok) console.error("Erro ao salvar coordenadas do pedido:", res.message);
    });
    return;
  }
  enqueueOrderWrite(orderId, async () => {
    if (isOrderDeleted(orderId)) return;
    const { error } = await client
      .from("orders")
      .update({
        cliente: buildSupabaseClientePayload(orderToSave.cliente, orderToSave.pagamento),
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);
    if (error) console.error("Erro ao salvar coordenadas do pedido:", error.message);
  });
}

export function updateOrderPaymentStatus(
  orderId: string,
  patch: Partial<PaymentMetadata>,
): Pedido | undefined {
  let updatedOrder: Pedido | undefined;
  let didModify = false;
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id !== orderId) return o;
      // Blindagem anti-race: se o pedido já está CANCELADO, um polling atrasado nunca pode
      // sobrescrever ESTORNO_SOLICITADO / ESTORNADO de volta para PAGO ou PENDENTE.
      if (o.status === "CANCELADO" && (patch.status === "PAGO" || patch.status === "PENDENTE")) {
        updatedOrder = o;
        return o;
      }
      const currentStatus = o.pagamento?.status ?? "PENDENTE";
      if (
        patch.status &&
        (PAYMENT_STATUS_RANK[patch.status] ?? 0) < (PAYMENT_STATUS_RANK[currentStatus] ?? 0)
      ) {
        updatedOrder = o;
        return o;
      }
      const mergedPagamento: PaymentMetadata = {
        gateway: o.pagamento?.gateway ?? "MERCADO_PAGO",
        status: currentStatus,
        ...o.pagamento,
        ...patch,
      };
      updatedOrder = { ...o, pagamento: mergedPagamento };
      didModify = true;
      return updatedOrder;
    }),
  }));

  const client = supabase;
  if (!didModify || !updatedOrder || !client || isOrderDeleted(orderId)) return updatedOrder;
  const orderToSave = updatedOrder;
  if (shouldUseServerDataApi()) {
    // Confirmação "PAGO" é gravada autoritativamente pelo servidor (/api/mercadopago/*).
    // Porém, se o pedido ainda estava em pendingInserts (não existia no Supabase quando o PIX
    // confirmou), persistimos o pedido imediatamente e acionamos /api/mercadopago/payment-status
    // para o servidor promover o registro recém-criado para PAGO no banco.
    if (patch.status === "PAGO") {
      if (pendingInserts[orderId] || insertsInFlight.has(orderId)) {
        void ensureOrderPersistedOnServer(orderId).then(async (persisted) => {
          if (!persisted || isOrderDeleted(orderId)) return;
          const latest = memoryState.orders.find((o) => o.id === orderId) ?? orderToSave;
          const paymentId = latest.pagamento?.externalPaymentId?.trim();
          if (paymentId) {
            await callServerDataApi(
              `/api/mercadopago/payment-status?paymentId=${encodeURIComponent(
                paymentId,
              )}&orderId=${encodeURIComponent(orderId)}`,
              { method: "GET" },
            );
          }
          fetchAndReconcileSupabaseOrders(true);
        });
      }
      return updatedOrder;
    }
    if (pendingInserts[orderId]) {
      void syncInsertOrderToSupabase(orderToSave);
    }
    enqueueOrderWrite(orderId, async () => {
      if (isOrderDeleted(orderId)) return;
      const res = await callServerDataApi("/api/orders/update", {
        method: "POST",
        body: {
          orderId,
          mode: "customer_payment_meta",
          paymentMeta: patch,
        },
      });
      if (!res.ok) console.error("Erro ao atualizar pagamento do pedido:", res.message);
    });
    return updatedOrder;
  }
  enqueueOrderWrite(orderId, async () => {
    if (isOrderDeleted(orderId)) return;
    const clientePayload = buildSupabaseClientePayload(orderToSave.cliente, orderToSave.pagamento);
    const { data, error } = await client
      .from("orders")
      .update({ cliente: clientePayload, updated_at: new Date().toISOString() })
      .eq("id", orderId)
      .select("id");
    if (error) {
      console.error("Erro ao atualizar pagamento do pedido:", error.message);
      return;
    }
    if (!data || data.length === 0) {
      const { error: upsertErr } = await client
        .from("orders")
        .upsert(orderToRow(orderToSave), { onConflict: "id" });
      if (upsertErr) console.error("Erro ao salvar pagamento completo no Supabase:", upsertErr.message);
    }
  });
  return updatedOrder;
}

let lastDriverSyncAt = 0;
let lastDriverSyncLat: number | null = null;
let lastDriverSyncLng: number | null = null;

function approxMetersBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111320;
  const dLng = (lng2 - lng1) * 111320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

/**
 * Atualiza em memória o snapshot GPS mais recente do motoboy mesmo antes de aceitar
 * a primeira corrida, garantindo que `acceptOrderForDelivery` já envie a posição real.
 */
export function setDriverLiveSnapshot(
  lat: number,
  lng: number,
  accuracyMetros?: number,
) {
  if (!isValidLatLng(lat, lng)) return;
  const safeAccuracy =
    typeof accuracyMetros === "number" && Number.isFinite(accuracyMetros) && accuracyMetros >= 0
      ? Math.round(accuracyMetros)
      : undefined;
  const nowIso = new Date().toISOString();
  const { gpsAccuracyMetros: _prevAcc, ...driverWithoutAcc } = memoryState.driver;
  memoryState = {
    ...memoryState,
    driver: {
      ...driverWithoutAcc,
      lat,
      lng,
      gpsAtualizadoEm: nowIso,
      ...(safeAccuracy !== undefined ? { gpsAccuracyMetros: safeAccuracy } : {}),
    },
  };
}

/**
 * Limpa a marcação temporal de GPS ao vivo em memória quando o GPS do aparelho falha.
 */
export function clearDriverLiveSnapshot() {
  const { gpsAtualizadoEm: _ts, gpsAccuracyMetros: _acc, ...rest } = memoryState.driver;
  const alreadyCleared =
    !_ts &&
    _acc === undefined &&
    memoryState.driver.lat === DEFAULT_DRIVER.lat &&
    memoryState.driver.lng === DEFAULT_DRIVER.lng;
  if (alreadyCleared) return;
  setState((prev) => {
    const { gpsAtualizadoEm: _prevTs, gpsAccuracyMetros: _prevAcc, ...prevRest } = prev.driver;
    return {
      ...prev,
      driver: {
        ...prevRest,
        lat: DEFAULT_DRIVER.lat,
        lng: DEFAULT_DRIVER.lng,
      },
    };
  });
}

/**
 * Atualiza a posição GPS ao vivo do motoboy nas entregas ativas (EM_ROTA / PROXIMO_500M)
 * para o cliente conseguir acompanhar pelo app em tempo real via Supabase Realtime.
 */
export function updateActiveDeliveriesDriverLocation(
  lat: number,
  lng: number,
  accuracyMetros?: number,
) {
  if (!isValidLatLng(lat, lng)) return;
  const safeAccuracy =
    typeof accuracyMetros === "number" && Number.isFinite(accuracyMetros) && accuracyMetros >= 0
      ? Math.round(accuracyMetros)
      : undefined;
  const now = Date.now();
  const movedMeters =
    lastDriverSyncLat !== null && lastDriverSyncLng !== null
      ? approxMetersBetween(lastDriverSyncLat, lastDriverSyncLng, lat, lng)
      : Number.POSITIVE_INFINITY;

  const hasUnlocatedActiveOrder = memoryState.orders.some(
    (o) =>
      (o.status === "EM_ROTA" || o.status === "PROXIMO_500M") &&
      !o.entregador?.gpsAtualizadoEm,
  );

  // Throttle para evitar spam no banco: envia no máximo a cada 5s ou 15m percorridos
  // (mas envia imediatamente se houver corrida recém-aceita ainda sem GPS ao vivo)
  if (!hasUnlocatedActiveOrder && now - lastDriverSyncAt < 5_000 && movedMeters < 15) {
    return;
  }
  lastDriverSyncAt = now;
  lastDriverSyncLat = lat;
  lastDriverSyncLng = lng;

  const nowIso = new Date(now).toISOString();
  const { gpsAccuracyMetros: _oldAcc, ...driverWithoutAcc } = memoryState.driver;
  const updatedDriver: Entregador = {
    ...driverWithoutAcc,
    lat,
    lng,
    gpsAtualizadoEm: nowIso,
    ...(safeAccuracy !== undefined ? { gpsAccuracyMetros: safeAccuracy } : {}),
  };

  const activeIds: string[] = [];
  setState((prev) => ({
    ...prev,
    driver: updatedDriver,
    orders: prev.orders.map((o) => {
      if (o.status !== "EM_ROTA" && o.status !== "PROXIMO_500M") return o;
      activeIds.push(o.id);
      return { ...o, entregador: updatedDriver };
    }),
  }));

  const client = supabase;
  if (!client || activeIds.length === 0) return;

  for (const orderId of activeIds) {
    if (isOrderDeleted(orderId)) continue;
    enqueueOrderWrite(orderId, async () => {
      if (isOrderDeleted(orderId)) return;
      if (shouldUseServerDataApi()) {
        const res = await callServerDataApi("/api/orders/update", {
          method: "POST",
          body: {
            orderId,
            mode: "active_driver_gps",
            patch: { entregador: updatedDriver },
          },
        });
        if (!res.ok) {
          lastDriverSyncAt = 0;
          console.error("Erro ao atualizar GPS do motoboy:", res.message);
        }
        return;
      }
      const { error } = await client
        .from("orders")
        .update({ entregador: updatedDriver, updated_at: nowIso })
        .eq("id", orderId)
        .in("status", ["EM_ROTA", "PROXIMO_500M"]);
      if (error) {
        lastDriverSyncAt = 0;
        console.error("Erro ao atualizar GPS do motoboy:", error.message);
      }
    });
  }
}

/**
 * Limpa qualquer GPS ao vivo acidental (ex.: abrir o painel do motoboy fora da loja)
 * e retorna o pino inicial dos pedidos em rota para a fachada da Adega da Vila.
 */
export function resetActiveDeliveriesOriginToAdega() {
  lastDriverSyncAt = 0;
  lastDriverSyncLat = null;
  lastDriverSyncLng = null;

  const adegaDriver: Entregador = {
    ...DEFAULT_DRIVER,
    lat: DEFAULT_DRIVER.lat,
    lng: DEFAULT_DRIVER.lng,
  };
  const nowIso = new Date().toISOString();
  const updatedOrders: Pedido[] = [];

  for (const o of memoryState.orders) {
    if (o.status !== "EM_ROTA" && o.status !== "PROXIMO_500M") continue;
    const straightMeters = approxMetersBetween(
      adegaDriver.lat,
      adegaDriver.lng,
      o.cliente.lat,
      o.cliente.lng,
    );
    const fallbackDist = Number.isFinite(o.distanciaMetros) ? Math.round(o.distanciaMetros) : 600;
    const nextDist =
      Number.isFinite(straightMeters) && straightMeters > 100
        ? Math.round(straightMeters * 1.25)
        : Math.max(600, fallbackDist);
    const nextOrder: Pedido = {
      ...o,
      status: "EM_ROTA",
      distanciaMetros: nextDist,
      notificadoGeofence: false,
      entregador: adegaDriver,
    };
    updatedOrders.push(nextOrder);
    if (!isOrderDeleted(o.id)) {
      markPendingMutation(o.id, {
        status: "EM_ROTA",
        distanciaMetros: nextDist,
        notificadoGeofence: false,
      });
    }
  }

  const updatedById = new Map(updatedOrders.map((o) => [o.id, o]));
  setState((prev) => {
    const nextCache = { ...prev.redisCache };
    for (const ord of updatedOrders) {
      delete nextCache[`geofence_notified:${ord.id}`];
    }
    return {
      ...prev,
      driver: adegaDriver,
      redisCache: nextCache,
      orders: prev.orders.map((o) => updatedById.get(o.id) ?? o),
    };
  });

  const client = supabase;
  if (!client || updatedOrders.length === 0) return;

  for (const ord of updatedOrders) {
    if (isOrderDeleted(ord.id)) continue;
    enqueueOrderWrite(ord.id, async () => {
      if (isOrderDeleted(ord.id)) return;
      if (shouldUseServerDataApi()) {
        const res = await callServerDataApi("/api/orders/update", {
          method: "POST",
          body: {
            orderId: ord.id,
            mode: "reset_origin",
            patch: {
              distancia_metros: ord.distanciaMetros,
              entregador: adegaDriver,
            },
          },
        });
        if (!res.ok) {
          console.error("Erro ao resetar saída para a Adega:", res.message);
          return;
        }
        markPendingMutationSynced(ord.id, "EM_ROTA");
        return;
      }
      const { error } = await client
        .from("orders")
        .update({
          status: "EM_ROTA",
          distancia_metros: ord.distanciaMetros,
          notificado_geofence: false,
          entregador: adegaDriver,
          updated_at: nowIso,
        })
        .eq("id", ord.id)
        .in("status", ["EM_ROTA", "PROXIMO_500M"]);
      if (error) {
        console.error("Erro ao resetar saída para a Adega:", error.message);
        return;
      }
      markPendingMutationSynced(ord.id, "EM_ROTA");
    });
  }
}

/**
 * Quando o dono da adega termina de separar os produtos na loja e clica em
 * "Pedido Separado • Liberar para Motoboy", o pedido muda de PENDENTE para PREPARANDO,
 * avisa o cliente na tela de pedido que já foi separado/liberado e aparece no /motoboy.
 */
export function releaseOrderFromStore(orderId: string): boolean {
  const existing = memoryState.orders.find((o) => o.id === orderId);
  if (!existing || existing.status !== "PENDENTE" || isAwaitingOnlinePayment(existing)) return false;
  markPendingMutation(orderId, { status: "PREPARANDO" });
  const updatedOrder: Pedido = { ...existing, status: "PREPARANDO" };
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) =>
      o.id === orderId ? { ...o, status: "PREPARANDO" } : o,
    ),
  }));
  syncUpdateOrderInSupabase(orderId, { status: "PREPARANDO" }, updatedOrder);
  return true;
}

function resolveCurrentDriverSnapshot(): Entregador {
  const current = memoryState.driver;
  const updatedMs = current.gpsAtualizadoEm ? Date.parse(current.gpsAtualizadoEm) : 0;
  const hasFreshLiveGps =
    Number.isFinite(current.lat) &&
    Number.isFinite(current.lng) &&
    updatedMs > 0 &&
    Date.now() - updatedMs <= 2 * 60_000;

  if (hasFreshLiveGps) {
    return { ...current };
  }
  return {
    ...DEFAULT_DRIVER,
    lat: DEFAULT_DRIVER.lat,
    lng: DEFAULT_DRIVER.lng,
  };
}

export function acceptOrderForDelivery(orderId: string): Pedido | undefined {
  const existing = memoryState.orders.find((o) => o.id === orderId);
  if (!existing || existing.status !== "PREPARANDO" || isAwaitingOnlinePayment(existing)) {
    return undefined;
  }
  const freshDriver = resolveCurrentDriverSnapshot();
  markPendingMutation(orderId, { status: "EM_ROTA" });
  const updatedOrder: Pedido = { ...existing, status: "EM_ROTA", entregador: freshDriver };
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) =>
      o.id === orderId ? { ...o, status: "EM_ROTA", entregador: freshDriver } : o,
    ),
  }));
  // Atualiza só o status deste pedido (nunca regrava outros pedidos) e fixa origem no GPS atual
  syncUpdateOrderInSupabase(orderId, { status: "EM_ROTA", entregador: freshDriver }, updatedOrder);
  return updatedOrder;
}

function dispatchAutomaticRefundForCancelledOrder(
  orderId: string,
  orderSnapshot: Pedido,
  syncPromise: Promise<void>,
  options?: RefundRequestOptions,
) {
  const waitForSync = Promise.race([
    syncPromise.catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, 2500)),
  ]);

  void waitForSync
    .then(() => requestAutomaticRefund(orderSnapshot, options))
    .then((res) => {
      const latestOrder = memoryState.orders.find((o) => o.id === orderId) ?? orderSnapshot;
      const { refundError: _prevErr, ...cleanPrevPagamento } = latestOrder.pagamento ?? {
        gateway: res.gateway,
        status: res.status,
      };
      const nextPagamento: PaymentMetadata = {
        ...cleanPrevPagamento,
        gateway: res.gateway,
        status: res.status,
        ...(res.refundId ? { refundId: res.refundId } : {}),
        ...(res.refundedAt ? { refundedAt: res.refundedAt } : {}),
        ...(res.error ? { refundError: res.error } : {}),
        refundMessage: res.message,
      };
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, pagamento: nextPagamento } : o,
        ),
      }));
      const latestCliente = memoryState.orders.find((o) => o.id === orderId)?.cliente ?? latestOrder.cliente;
      void syncUpdateOrderInSupabase(orderId, {
        cliente: buildSupabaseClientePayload(latestCliente, nextPagamento),
      });
    })
    .catch((err: unknown) => {
      console.error("Erro ao processar estorno automático:", err);
    });
}

export function cancelOrderDelivery(orderId: string, options?: RefundRequestOptions) {
  const existing = memoryState.orders.find((o) => o.id === orderId);
  if (!existing || existing.status === "ENTREGUE" || existing.status === "CANCELADO") return;
  const wasPendingMp =
    existing.pagamento?.gateway === "MERCADO_PAGO" &&
    existing.pagamento?.status === "PENDENTE" &&
    Boolean(existing.pagamento?.externalPaymentId);
  const pagamento = prepareCancellationPaymentState(existing, options);
  markPendingMutation(orderId, { status: "CANCELADO" });
  const updatedOrder: Pedido = {
    ...existing,
    status: "CANCELADO",
    pagamento,
  };
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) =>
      o.id === orderId ? { ...o, status: "CANCELADO", pagamento } : o,
    ),
  }));
  const syncPromise = syncUpdateOrderInSupabase(
    orderId,
    {
      status: "CANCELADO",
      cliente: buildSupabaseClientePayload(updatedOrder.cliente, pagamento),
    },
    updatedOrder,
  );

  if (
    updatedOrder.metodoPgto !== "WHATSAPP" &&
    updatedOrder.metodoPgto !== "PAGAR_NA_ENTREGA"
  ) {
    dispatchAutomaticRefundForCancelledOrder(
      orderId,
      updatedOrder,
      syncPromise,
      wasPendingMp ? { ...options, checkPendingGateway: true } : options,
    );
  }
}

export function retryOrderRefund(orderId: string, options?: RefundRequestOptions) {
  const existing = memoryState.orders.find((o) => o.id === orderId);
  if (
    !existing ||
    existing.status !== "CANCELADO" ||
    !existing.pagamento?.externalPaymentId ||
    existing.pagamento.status === "ESTORNADO" ||
    existing.pagamento.status === "ESTORNO_SOLICITADO" ||
    existing.pagamento.status === "NAO_APLICAVEL"
  ) {
    return;
  }
  const { refundError: _oldErr, ...cleanPrev } = existing.pagamento;
  const retryingPagamento: PaymentMetadata = {
    ...cleanPrev,
    status: "ESTORNO_SOLICITADO",
    refundRequestedAt: new Date().toISOString(),
    refundMessage:
      existing.metodoPgto === "PIX"
        ? "Reenviando solicitação de devolução automática do PIX..."
        : "Reenviando solicitação de estorno automático no cartão...",
  };
  const updatedOrder: Pedido = {
    ...existing,
    pagamento: retryingPagamento,
  };
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) =>
      o.id === orderId ? { ...o, pagamento: retryingPagamento } : o,
    ),
  }));
  const syncPromise = syncUpdateOrderInSupabase(
    orderId,
    {
      status: "CANCELADO",
      cliente: buildSupabaseClientePayload(updatedOrder.cliente, retryingPagamento),
    },
    updatedOrder,
  );
  dispatchAutomaticRefundForCancelledOrder(orderId, updatedOrder, syncPromise, options);
}

export function deleteOrder(orderId: string) {
  markPendingDeletes([orderId]);
  setState((prev) => {
    const nextCache = { ...prev.redisCache };
    delete nextCache[`geofence_notified:${orderId}`];
    return {
      ...prev,
      redisCache: nextCache,
      orders: prev.orders.filter((o) => o.id !== orderId),
    };
  });
  syncDeleteOrderInSupabase(orderId);
}

export function clearCancelledOrders() {
  const cancelledIds = memoryState.orders
    .filter((o) => o.status === "CANCELADO")
    .map((o) => o.id);
  markPendingDeletes(cancelledIds);
  setState((prev) => {
    const nextCache = { ...prev.redisCache };
    for (const id of cancelledIds) {
      delete nextCache[`geofence_notified:${id}`];
    }
    return {
      ...prev,
      redisCache: nextCache,
      orders: prev.orders.filter((o) => o.status !== "CANCELADO"),
    };
  });
  syncClearCancelledInSupabase(cancelledIds);
}

let pendingOverrideWrites: Record<number, number> = {};
let productOverridesVersion = 0;
let resetAllOverridesInFlight = 0;

function serializeOverrideMeta(ov: ProductOverride): string | null {
  const meta: Partial<ProductOverride> = {};
  if (ov.cat) meta.cat = ov.cat;
  if (ov.desc) meta.desc = ov.desc;
  if (ov.brand) meta.brand = ov.brand;
  if (ov.isCustom) meta.isCustom = true;
  if (ov.comboPrice !== undefined) meta.comboPrice = ov.comboPrice;
  if (ov.comboLabel) meta.comboLabel = ov.comboLabel;
  if (ov.comboIceCount !== undefined) meta.comboIceCount = ov.comboIceCount;
  if (Array.isArray(ov.ginFlavors)) meta.ginFlavors = ov.ginFlavors;
  if (Array.isArray(ov.comboBalyFlavors)) meta.comboBalyFlavors = ov.comboBalyFlavors;
  if (Array.isArray(ov.comboBalyOptions)) meta.comboBalyOptions = ov.comboBalyOptions;
  if (Array.isArray(ov.comboIceFlavors)) meta.comboIceFlavors = ov.comboIceFlavors;
  if (Array.isArray(ov.comboIceOptions)) meta.comboIceOptions = ov.comboIceOptions;
  return Object.keys(meta).length > 0 ? JSON.stringify(meta) : null;
}

interface RawOverrideMetaShape {
  cat?: unknown;
  desc?: unknown;
  brand?: unknown;
  isCustom?: unknown;
  comboPrice?: unknown;
  comboLabel?: unknown;
  comboIceCount?: unknown;
  ginFlavors?: unknown;
  comboBalyFlavors?: unknown;
  comboBalyOptions?: unknown;
  comboIceFlavors?: unknown;
  comboIceOptions?: unknown;
}

function parseOverrideMeta(raw: unknown): Partial<ProductOverride> {
  if (typeof raw !== "string" || !raw.trim().startsWith("{")) return {};
  try {
    const parsed = JSON.parse(raw) as RawOverrideMetaShape;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Partial<ProductOverride> = {};
    if (typeof parsed.cat === "string" && parsed.cat.trim()) out.cat = parsed.cat.trim();
    if (typeof parsed.desc === "string" && parsed.desc.trim()) out.desc = parsed.desc.trim();
    if (typeof parsed.brand === "string" && parsed.brand.trim()) out.brand = parsed.brand.trim();
    if (parsed.isCustom === true) out.isCustom = true;
    if (parsed.comboPrice === null) {
      out.comboPrice = null;
    } else if (
      typeof parsed.comboPrice === "number" &&
      Number.isFinite(parsed.comboPrice) &&
      parsed.comboPrice > 0
    ) {
      out.comboPrice = Number(parsed.comboPrice);
    }
    if (typeof parsed.comboLabel === "string" && parsed.comboLabel.trim()) {
      out.comboLabel = parsed.comboLabel.trim();
    }
    if (
      typeof parsed.comboIceCount === "number" &&
      parsed.comboIceCount >= 1 &&
      parsed.comboIceCount <= 12
    ) {
      out.comboIceCount = Math.round(parsed.comboIceCount);
    }
    const ginFlavors = sanitizeFlavorOptions(parsed.ginFlavors);
    if (ginFlavors) out.ginFlavors = ginFlavors;
    if (Array.isArray(parsed.comboBalyFlavors)) {
      out.comboBalyFlavors = parsed.comboBalyFlavors
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const comboBalyOptions = sanitizeFlavorOptions(parsed.comboBalyOptions);
    if (comboBalyOptions) out.comboBalyOptions = comboBalyOptions;
    if (Array.isArray(parsed.comboIceFlavors)) {
      out.comboIceFlavors = parsed.comboIceFlavors
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const comboIceOptions = sanitizeFlavorOptions(parsed.comboIceOptions);
    if (comboIceOptions) out.comboIceOptions = comboIceOptions;
    return out;
  } catch {
    return {};
  }
}

export const PRODUCT_SYNC_ERROR_EVENT = "adega:product-sync-error";
export const PRODUCT_SYNC_OK_EVENT = "adega:product-sync-ok";

let lastReportedFetchSyncError: string | null = null;

function formatProductSyncError(message: string, code?: string, status?: number): string {
  const lower = message.toLowerCase();
  if (
    code === "PGRST205" ||
    (lower.includes("product_overrides") &&
      (lower.includes("schema cache") || lower.includes("does not exist")))
  ) {
    return "Tabela 'public.product_overrides' não existe no Supabase. Execute o SQL de supabase/schema.sql no SQL Editor do Supabase para que as alterações do /admin apareçam no site.";
  }
  if (status === 401) {
    return "Sessão administrativa expirada ou não autenticada. Faça login novamente no /admin para salvar as alterações.";
  }
  if (status === 403) {
    if (lower.includes("rls") || lower.includes("supabase_service_role_key")) {
      return message;
    }
    return "Permissão negada ao salvar produto. Faça login novamente como administrador no /admin e tente outra vez.";
  }
  if (status === 413) {
    return "A imagem ou os dados do produto excederam o tamanho máximo permitido. Escolha uma imagem menor e tente novamente.";
  }
  if (status === 0) {
    if (code === "TIMEOUT") return message;
    return "Sem conexão com o servidor ao salvar o produto. Verifique sua internet e tente novamente.";
  }
  return message;
}

function reportProductSyncError(message: string, code?: string, status?: number) {
  const friendly = formatProductSyncError(message, code, status);
  console.error("Erro ao sincronizar produto no Supabase:", friendly);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PRODUCT_SYNC_ERROR_EVENT, { detail: friendly }));
  }
}

function reportProductSyncOk() {
  lastReportedFetchSyncError = null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PRODUCT_SYNC_OK_EVENT));
  }
}

const productOverrideWriteQueues = new Map<number, Promise<void>>();

function enqueueProductOverrideWrite(productId: number, task: () => Promise<void>) {
  const prev = productOverrideWriteQueues.get(productId);
  const run = prev
    ? prev
        .catch(() => undefined)
        .then(task)
    : task();
  const tracked = run
    .catch((err: unknown) => {
      console.error("Erro na fila de sincronização de produto:", err);
    })
    .finally(() => {
      if (productOverrideWriteQueues.get(productId) === tracked) {
        productOverrideWriteQueues.delete(productId);
      }
    });
  productOverrideWriteQueues.set(productId, tracked);
}

function syncProductOverrideToSupabase(productId: number, override: ProductOverride | null) {
  if (!isSupabaseConfigured || !supabase) {
    reportProductSyncError("Supabase não configurado neste ambiente.");
    return;
  }
  if (shouldUseServerDataApi()) {
    enqueueProductOverrideWrite(productId, async () => {
      const execute = () =>
        override
          ? callServerDataApi("/api/catalog/overrides", {
              method: "POST",
              timeoutMs: 30_000,
              body: {
                productId,
                name: override.name ?? null,
                price: override.price ?? null,
                image: override.image ?? null,
                volume: serializeOverrideMeta(override),
                available: typeof override.available === "boolean" ? override.available : true,
              },
            })
          : callServerDataApi("/api/catalog/overrides", {
              method: "DELETE",
              timeoutMs: 15_000,
              body: { productId },
            });

      let res = await execute();
      if (!res.ok && isTransientServerFailure(res.status)) {
        await sleepMs(500);
        res = await execute();
      }
      if (!res.ok) {
        delete pendingOverrideWrites[productId];
        reportProductSyncError(res.message, res.code, res.status);
        return;
      }
      reportProductSyncOk();
    });
    return;
  }
  const table = supabase.from("product_overrides");
  const request = override
    ? table.upsert(
        {
          product_id: productId,
          name: override.name ?? null,
          price: override.price ?? null,
          image: override.image ?? null,
          volume: serializeOverrideMeta(override),
          available: typeof override.available === "boolean" ? override.available : true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "product_id" },
      )
    : table.delete().eq("product_id", productId);
  void request.then(
    ({ error }) => {
      if (error) {
        delete pendingOverrideWrites[productId];
        reportProductSyncError(error.message, error.code);
        return;
      }
      reportProductSyncOk();
    },
    (err: unknown) => {
      delete pendingOverrideWrites[productId];
      reportProductSyncError(err instanceof Error ? err.message : String(err));
    },
  );
}

export function fetchProductOverridesFromSupabase() {
  if (!isSupabaseConfigured || !supabase || resetAllOverridesInFlight > 0) return;
  const fetchVersion = productOverridesVersion;
  const applyRows = (
    data: Array<{
      product_id: number;
      name?: string | null;
      price?: number | string | null;
      image?: string | null;
      volume?: string | null;
      available?: boolean | null;
    }>,
    hasVolumeColumn: boolean,
  ) => {
    if (resetAllOverridesInFlight > 0 || fetchVersion !== productOverridesVersion) {
      return;
    }
    lastReportedFetchSyncError = null;
    const remoteOverrides: Record<number, ProductOverride> = {};
    const baseIds = new Set(PRODUCTS.map((p) => p.id));
    for (const row of data) {
      const safeImg = typeof row.image === "string" ? sanitizeImageUrl(row.image) : null;
      const prevLocal = memoryState.productOverrides[row.product_id];
      const remoteMeta = hasVolumeColumn ? parseOverrideMeta(row.volume) : {};
      const parsedPrice = row.price != null ? Number(row.price) : Number.NaN;
      const isCustom =
        !baseIds.has(row.product_id) ||
        Boolean(remoteMeta.isCustom) ||
        (!hasVolumeColumn && Boolean(prevLocal?.isCustom));
      remoteOverrides[row.product_id] = {
        ...(!hasVolumeColumn && prevLocal?.cat ? { cat: prevLocal.cat } : {}),
        ...(!hasVolumeColumn && prevLocal?.desc ? { desc: prevLocal.desc } : {}),
        ...(!hasVolumeColumn && prevLocal?.brand ? { brand: prevLocal.brand } : {}),
        ...(!hasVolumeColumn && prevLocal?.comboPrice !== undefined
          ? { comboPrice: prevLocal.comboPrice }
          : {}),
        ...(!hasVolumeColumn && prevLocal?.comboLabel ? { comboLabel: prevLocal.comboLabel } : {}),
        ...(!hasVolumeColumn && prevLocal?.comboIceCount !== undefined
          ? { comboIceCount: prevLocal.comboIceCount }
          : {}),
        ...(!hasVolumeColumn && prevLocal?.ginFlavors ? { ginFlavors: prevLocal.ginFlavors } : {}),
        ...(!hasVolumeColumn && prevLocal?.comboBalyFlavors
          ? { comboBalyFlavors: prevLocal.comboBalyFlavors }
          : {}),
        ...(!hasVolumeColumn && prevLocal?.comboBalyOptions
          ? { comboBalyOptions: prevLocal.comboBalyOptions }
          : {}),
        ...(!hasVolumeColumn && prevLocal?.comboIceFlavors
          ? { comboIceFlavors: prevLocal.comboIceFlavors }
          : {}),
        ...(!hasVolumeColumn && prevLocal?.comboIceOptions
          ? { comboIceOptions: prevLocal.comboIceOptions }
          : {}),
        ...remoteMeta,
        ...(isCustom ? { isCustom: true } : {}),
        ...(typeof row.name === "string" && row.name.trim() ? { name: row.name.trim() } : {}),
        ...(Number.isFinite(parsedPrice) && parsedPrice > 0
          ? { price: roundMoneyCents(parsedPrice) }
          : {}),
        ...(safeImg ? { image: safeImg } : {}),
        ...(typeof row.available === "boolean" ? { available: row.available } : {}),
      };
    }
    // Preserva edições feitas no /admin nos últimos 15s (evita race de window.focus antes do upsert terminar)
    const now = Date.now();
    for (const [idStr, writtenAt] of Object.entries(pendingOverrideWrites)) {
      const id = Number(idStr);
      if (now - writtenAt < 15_000) {
        const localOv = memoryState.productOverrides[id];
        if (localOv) {
          remoteOverrides[id] = localOv;
        } else {
          delete remoteOverrides[id];
        }
      } else {
        delete pendingOverrideWrites[id];
      }
    }
    if (JSON.stringify(remoteOverrides) === JSON.stringify(memoryState.productOverrides)) {
      return;
    }
    saveProductOverridesToStorage(remoteOverrides);
    setState((prev) => ({
      ...prev,
      productOverrides: remoteOverrides,
      products: applyProductOverrides(remoteOverrides),
    }));
  };

  void supabase
    .from("product_overrides")
    .select("product_id,name,price,image,volume,available")
    .then(
      ({ data, error }) => {
        if (!error && Array.isArray(data)) {
          applyRows(data, true);
          return;
        }
        if (error?.code === "PGRST205") {
          const msg = formatProductSyncError(error.message, error.code);
          if (lastReportedFetchSyncError !== msg) {
            lastReportedFetchSyncError = msg;
            reportProductSyncError(error.message, error.code);
          }
          return;
        }
        if (!supabase) return;
        void supabase
          .from("product_overrides")
          .select("product_id,name,price,image,available")
          .then(
            (fallback1) => {
              if (!fallback1.error && Array.isArray(fallback1.data)) {
                applyRows(fallback1.data, false);
                return;
              }
              if (!supabase) return;
              void supabase
                .from("product_overrides")
                .select("product_id,name,price,image")
                .then(
                  (fallback2) => {
                    if (!fallback2.error && Array.isArray(fallback2.data)) {
                      applyRows(fallback2.data, false);
                    } else if (fallback2.error) {
                      const msg = formatProductSyncError(fallback2.error.message, fallback2.error.code);
                      if (lastReportedFetchSyncError !== msg) {
                        lastReportedFetchSyncError = msg;
                        reportProductSyncError(fallback2.error.message, fallback2.error.code);
                      }
                    }
                  },
                  () => undefined,
                );
            },
            () => undefined,
          );
      },
      () => undefined,
    );
}

export function updateProductOverride(productId: number, patch: ProductOverride) {
  pendingOverrideWrites[productId] = Date.now();
  const current = memoryState.productOverrides[productId] ?? {};
  const sanitizedGin = sanitizeFlavorOptions(patch.ginFlavors);
  const sanitizedBalyOpts = sanitizeFlavorOptions(patch.comboBalyOptions);
  const sanitizedIceOpts = sanitizeFlavorOptions(patch.comboIceOptions);
  const roundedPrice =
    typeof patch.price === "number" && Number.isFinite(patch.price) && patch.price > 0
      ? roundMoneyCents(patch.price)
      : undefined;
  const roundedComboPrice =
    patch.comboPrice === null
      ? null
      : typeof patch.comboPrice === "number" &&
          Number.isFinite(patch.comboPrice) &&
          patch.comboPrice > 0
        ? roundMoneyCents(patch.comboPrice)
        : undefined;
  const sanitizedPatch: ProductOverride = {
    ...(typeof patch.name === "string" && patch.name.trim() ? { name: patch.name.trim() } : {}),
    ...(typeof patch.desc === "string" && patch.desc.trim() ? { desc: patch.desc.trim() } : {}),
    ...(typeof patch.cat === "string" && patch.cat.trim() ? { cat: patch.cat.trim() } : {}),
    ...(typeof patch.brand === "string" && patch.brand.trim() ? { brand: patch.brand.trim() } : {}),
    ...(roundedPrice !== undefined && roundedPrice > 0 ? { price: roundedPrice } : {}),
    ...(roundedComboPrice === null
      ? { comboPrice: null }
      : roundedComboPrice !== undefined && roundedComboPrice > 0
        ? { comboPrice: roundedComboPrice }
        : {}),
    ...(typeof patch.comboLabel === "string" && patch.comboLabel.trim()
      ? { comboLabel: patch.comboLabel.trim() }
      : {}),
    ...(typeof patch.comboIceCount === "number" &&
      patch.comboIceCount >= 1 &&
      patch.comboIceCount <= 12
      ? { comboIceCount: Math.round(patch.comboIceCount) }
      : {}),
    ...(typeof patch.image === "string"
      ? (() => {
        const safe = sanitizeImageUrl(patch.image);
        return safe ? { image: safe } : {};
      })()
      : {}),
    ...(typeof patch.available === "boolean" ? { available: patch.available } : {}),
    ...(typeof patch.isCustom === "boolean" ? { isCustom: patch.isCustom } : {}),
    ...(sanitizedGin !== undefined ? { ginFlavors: sanitizedGin } : {}),
    ...(Array.isArray(patch.comboBalyFlavors)
      ? { comboBalyFlavors: patch.comboBalyFlavors.map((s) => s.trim()).filter(Boolean) }
      : {}),
    ...(sanitizedBalyOpts !== undefined ? { comboBalyOptions: sanitizedBalyOpts } : {}),
    ...(Array.isArray(patch.comboIceFlavors)
      ? { comboIceFlavors: patch.comboIceFlavors.map((s) => s.trim()).filter(Boolean) }
      : {}),
    ...(sanitizedIceOpts !== undefined ? { comboIceOptions: sanitizedIceOpts } : {}),
  };
  const nextOverride: ProductOverride = {
    ...current,
    ...sanitizedPatch,
  };
  const nextOverrides = {
    ...memoryState.productOverrides,
    [productId]: nextOverride,
  };
  saveProductOverridesToStorage(nextOverrides);
  setState((prev) => ({
    ...prev,
    productOverrides: nextOverrides,
    products: applyProductOverrides(nextOverrides),
  }));
  syncProductOverrideToSupabase(productId, nextOverride);
}

export function addCustomProduct(input: {
  name: string;
  desc?: string;
  price: number;
  image: string;
  cat?: string;
  brand?: string;
  available?: boolean;
  comboPrice?: number | null;
  comboIceCount?: number;
  ginFlavors?: FlavorOption[];
  comboBalyFlavors?: string[];
  comboBalyOptions?: FlavorOption[];
  comboIceFlavors?: string[];
  comboIceOptions?: FlavorOption[];
}): Product {
  const existingIds = [
    ...PRODUCTS.map((p) => p.id),
    ...Object.keys(memoryState.productOverrides).map(Number),
  ].filter((id) => Number.isFinite(id));
  const nextId = Math.max(1000, ...existingIds) + 1;
  const trimmedName = input.name.trim();
  const trimmedDesc = input.desc?.trim() || trimmedName;
  const trimmedCat = input.cat?.trim() || "Cervejas";
  const trimmedBrand = input.brand?.trim() || undefined;
  const safeImg = sanitizeImageUrl(input.image.trim()) || "/logo.png";
  const price = Math.max(0, roundMoneyCents(input.price));
  const available = input.available !== false;
  const roundedCombo =
    typeof input.comboPrice === "number" && Number.isFinite(input.comboPrice) && input.comboPrice > 0
      ? roundMoneyCents(input.comboPrice)
      : undefined;
  const hasCombo = roundedCombo !== undefined && roundedCombo > 0;

  updateProductOverride(nextId, {
    name: trimmedName,
    desc: trimmedDesc,
    price,
    image: safeImg,
    cat: trimmedCat,
    ...(trimmedBrand ? { brand: trimmedBrand } : {}),
    ...(hasCombo ? { comboPrice: roundedCombo } : {}),
    ...(typeof input.comboIceCount === "number" ? { comboIceCount: input.comboIceCount } : {}),
    ...(Array.isArray(input.ginFlavors) ? { ginFlavors: input.ginFlavors } : {}),
    ...(Array.isArray(input.comboBalyFlavors) ? { comboBalyFlavors: input.comboBalyFlavors } : {}),
    ...(Array.isArray(input.comboBalyOptions) ? { comboBalyOptions: input.comboBalyOptions } : {}),
    ...(Array.isArray(input.comboIceFlavors) ? { comboIceFlavors: input.comboIceFlavors } : {}),
    ...(Array.isArray(input.comboIceOptions) ? { comboIceOptions: input.comboIceOptions } : {}),
    available,
    isCustom: true,
  });

  const isRet =
    trimmedCat === "Retornáveis" ||
    /retorn[aá]vel|apenas o l[ií]quido/i.test(`${trimmedName} ${trimmedDesc}`);
  const isZero = isZeroFitProduct({ name: trimmedName, desc: trimmedDesc, cat: trimmedCat });
  const createdSections: ProductSection[] = hasCombo
    ? ["combos", "recomendados"]
    : isRet
      ? ["retornaveis"]
      : isZero
        ? ["zero"]
        : ["recomendados"];

  return {
    id: nextId,
    name: trimmedName,
    cat: trimmedCat,
    ...(trimmedBrand ? { brand: trimmedBrand } : {}),
    sections: createdSections,
    ...(isRet ? { returnable: true } : {}),
    price,
    ...(hasCombo ? { comboPrice: roundedCombo } : {}),
    ...(typeof input.comboIceCount === "number" ? { comboIceCount: input.comboIceCount } : {}),
    ...(Array.isArray(input.ginFlavors) ? { ginFlavors: input.ginFlavors } : {}),
    ...(Array.isArray(input.comboBalyFlavors) ? { comboBalyFlavors: input.comboBalyFlavors } : {}),
    ...(Array.isArray(input.comboBalyOptions) ? { comboBalyOptions: input.comboBalyOptions } : {}),
    ...(Array.isArray(input.comboIceFlavors) ? { comboIceFlavors: input.comboIceFlavors } : {}),
    ...(Array.isArray(input.comboIceOptions) ? { comboIceOptions: input.comboIceOptions } : {}),
    image: safeImg,
    emoji: "🛒",
    desc: trimmedDesc,
    temp: "Gelada",
    available,
  };
}

export function resetProductOverride(productId: number) {
  pendingOverrideWrites[productId] = Date.now();
  const nextOverrides = { ...memoryState.productOverrides };
  delete nextOverrides[productId];
  saveProductOverridesToStorage(nextOverrides);
  setState((prev) => ({
    ...prev,
    productOverrides: nextOverrides,
    products: applyProductOverrides(nextOverrides),
  }));
  syncProductOverrideToSupabase(productId, null);
}

export function resetAllProductOverrides() {
  productOverridesVersion += 1;
  pendingOverrideWrites = {};
  saveProductOverridesToStorage({});
  setState((prev) => ({
    ...prev,
    productOverrides: {},
    products: PRODUCTS,
  }));
  if (isSupabaseConfigured && supabase) {
    resetAllOverridesInFlight += 1;
    if (shouldUseServerDataApi()) {
      void callServerDataApi("/api/catalog/overrides", {
        method: "DELETE",
        timeoutMs: 15_000,
        body: { resetAll: true },
      }).then((res) => {
        resetAllOverridesInFlight = Math.max(0, resetAllOverridesInFlight - 1);
        if (!res.ok) reportProductSyncError(res.message, res.code, res.status);
        else reportProductSyncOk();
      });
      return;
    }
    void supabase
      .from("product_overrides")
      .delete()
      .gte("product_id", 0)
      .then(
        ({ error }) => {
          resetAllOverridesInFlight = Math.max(0, resetAllOverridesInFlight - 1);
          if (error) reportProductSyncError(error.message, error.code);
          else reportProductSyncOk();
        },
        (err: unknown) => {
          resetAllOverridesInFlight = Math.max(0, resetAllOverridesInFlight - 1);
          reportProductSyncError(err instanceof Error ? err.message : String(err));
        },
      );
  }
}

export function resetGeofenceCacheForOrder(orderId: string) {
  const existing = memoryState.orders.find((o) => o.id === orderId);
  // NUNCA permite reabrir pedido CANCELADO (evita entregar pedido já estornado)
  if (!existing || existing.status === "CANCELADO") return;

  const cacheKey = `geofence_notified:${orderId}`;
  markPendingMutation(orderId, {
    status: "EM_ROTA",
    distanciaMetros: 1200,
    notificadoGeofence: false,
  });
  const freshDriver = resolveCurrentDriverSnapshot();
  const updatedOrder: Pedido = {
    ...existing,
    entregador: freshDriver,
    notificadoGeofence: false,
    distanciaMetros: 1200,
    status: "EM_ROTA",
  };
  setState((prev) => {
    const nextCache = { ...prev.redisCache };
    delete nextCache[cacheKey];
    return {
      ...prev,
      redisCache: nextCache,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
            ...o,
            entregador: freshDriver,
            notificadoGeofence: false,
            distanciaMetros: 1200,
            status: "EM_ROTA",
          }
          : o,
      ),
    };
  });
  syncUpdateOrderInSupabase(
    orderId,
    {
      notificado_geofence: false,
      distancia_metros: 1200,
      status: "EM_ROTA",
      entregador: freshDriver,
    },
    updatedOrder,
  );
}

export function resetStoreStateForTests() {
  teardownSupabaseRealtime();
  if (pendingExternalSyncTimer !== null) {
    clearTimeout(pendingExternalSyncTimer);
    pendingExternalSyncTimer = null;
  }
  lastExternalSyncAt = 0;
  orderWriteQueues.clear();
  insertsInFlight.clear();
  productOverrideWriteQueues.clear();
  forceServerDataApiForTests = null;
  ordersReconcileInFlight = false;
  lastOrdersPollTickAt = 0;
  lastOverridesPollTickAt = 0;
  pendingMutations = {};
  pendingDeletes = {};
  pendingInserts = {};
  pendingOverrideWrites = {};
  productOverridesVersion = 0;
  resetAllOverridesInFlight = 0;
  lastReportedFetchSyncError = null;
  lastDriverSyncAt = 0;
  lastDriverSyncLat = null;
  lastDriverSyncLng = null;
  lastReconcileAt = 0;
  inMemoryCustomerUid = null;
  activeStoreScope = "staff";
  memoryState = {
    orders: [],
    routeQueueStops: [],
    driver: DEFAULT_DRIVER,
    whatsappLogs: [],
    redisCache: {},
    productOverrides: {},
    products: PRODUCTS,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(CUSTOMER_STORAGE_KEY);
      window.localStorage.removeItem(CUSTOMER_UID_KEY);
      window.localStorage.removeItem(PRODUCT_OVERRIDES_KEY);
      window.localStorage.removeItem(PENDING_MUTATIONS_KEY);
      window.localStorage.removeItem(PENDING_DELETES_KEY);
      window.localStorage.removeItem(PENDING_INSERTS_KEY);
      window.localStorage.removeItem(MY_ORDER_IDS_KEY);
    } catch {
      // ignore
    }
  }
  listeners.forEach((l) => l());
}

export function useStore(scope: StoreScope = "staff") {
  // Inicializa com estado determinístico idêntico ao SSR para evitar React Hydration Mismatch (#418/#425)
  const [state, setLocalState] = useState<StoreState>(SSR_INITIAL_STATE);

  useEffect(() => {
    const scopeChanged = activeStoreScope !== scope;
    activeStoreScope = scope;
    if (scope === "customer") {
      getOrCreateCustomerUid();
    }
    if (scopeChanged) {
      memoryState = loadInitialState();
    }
    const wasRealtimeInit = supabaseInitialized;
    initSupabaseRealtime();
    if (scopeChanged && wasRealtimeInit) {
      fetchAndReconcileSupabaseOrders(true);
    }
    setLocalState(memoryState);
    const listener = () => setLocalState(memoryState);
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && supabaseInitialized && realtimeTeardownTimer === null) {
        realtimeTeardownTimer = setTimeout(() => {
          realtimeTeardownTimer = null;
          if (listeners.size === 0) {
            teardownSupabaseRealtime();
          }
        }, 500);
      }
    };
  }, [scope]);

  return state;
}
