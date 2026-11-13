import { useEffect, useState } from "react";

export type OrderStatus = "PENDENTE" | "PREPARANDO" | "EM_ROTA" | "PROXIMO_500M" | "ENTREGUE";

export type PaymentMethod = "PIX" | "CARTAO_CREDITO" | "WHATSAPP";

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  dataNasc: string;
  endereco: string;
  lat: number;
  lng: number;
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
  itens: OrderItem[];
  distanciaMetros: number;
  notificadoGeofence: boolean;
  criadoEm: string;
}

export interface Brand {
  id: string;
  name: string;
  image: string;
}

export const BRANDS: Brand[] = [
  { id: "Spaten", name: "Spaten", image: "/brands/spaten.svg" },
  { id: "Corona", name: "Corona", image: "/brands/corona.svg" },
  { id: "Brahma", name: "Brahma", image: "/brands/brahma.svg" },
  { id: "Skol", name: "Skol", image: "/brands/skol.svg" },
  { id: "Original", name: "Original", image: "/brands/original.svg" },
  { id: "Antarctica", name: "Antarctica", image: "/brands/antarctica.svg" },
  { id: "Bohemia", name: "Bohemia", image: "/brands/bohemia.svg" },
  { id: "Budweiser", name: "Budweiser", image: "/brands/budweiser.svg" },
  { id: "Beck's", name: "Beck's", image: "/brands/becks.svg" },
];

export type ProductSection = "recomendados" | "leveza" | "energia" | "curtir";

export interface Product {
  id: number;
  name: string;
  cat: string;
  brand?: string;
  section?: ProductSection;
  returnable?: boolean;
  discountPct?: number;
  price: number;
  originalPrice?: number;
  badge?: string;
  image: string;
  emoji: string;
  desc: string;
  temp: string;
  featured?: boolean;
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

export const DEFAULT_DELIVERY_ZONE: DeliveryZone = {
  id: "parque-sao-miguel",
  label: "Rua Agnaldo Roberto Zanre, 550 - Parque São Miguel",
  bairro: "Parque São Miguel, Hortolândia",
  distanciaKm: 1.2,
  frete: 5.0,
  tempoMin: "15-22 min",
  lat: -22.8742,
  lng: -47.2138,
};

export const DELIVERY_ZONES: DeliveryZone[] = [
  DEFAULT_DELIVERY_ZONE,
  {
    id: "jardim-amanda",
    label: "Av. Santana, 800 - Jardim Amanda",
    bairro: "Jardim Amanda, Hortolândia",
    distanciaKm: 2.8,
    frete: 7.0,
    tempoMin: "20-28 min",
    lat: -22.8851,
    lng: -47.2245,
  },
  {
    id: "centro-hortolandia",
    label: "Rua Luiz Camilo de Camargo, 350 - Centro",
    bairro: "Centro, Hortolândia",
    distanciaKm: 3.1,
    frete: 7.9,
    tempoMin: "22-30 min",
    lat: -22.8583,
    lng: -47.2202,
  },
  {
    id: "jardim-rosolen",
    label: "Av. da Emancipação, 1500 - Jardim Rosolen",
    bairro: "Jardim Rosolen, Hortolândia",
    distanciaKm: 3.9,
    frete: 8.9,
    tempoMin: "25-35 min",
    lat: -22.8667,
    lng: -47.1984,
  },
];

export const PRODUCTS: Product[] = [
  // RECOMENDADOS PRA VOCÊ
  {
    id: 1,
    name: "Brahma 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Brahma",
    section: "recomendados",
    returnable: true,
    discountPct: 3,
    price: 2.59,
    originalPrice: 2.69,
    image: "/products/brahma-300.svg",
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
    section: "recomendados",
    returnable: true,
    discountPct: 3,
    price: 2.59,
    originalPrice: 2.69,
    image: "/products/skol-300.svg",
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
    section: "recomendados",
    returnable: true,
    discountPct: 26,
    price: 1.99,
    originalPrice: 2.69,
    image: "/products/antarctica-300.svg",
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
    section: "recomendados",
    returnable: true,
    price: 3.39,
    image: "/products/original-300.svg",
    emoji: "🍺",
    desc: "Antarctica Original retornável",
    temp: "-2°C",
  },
  {
    id: 14,
    name: "Budweiser 350ml",
    cat: "Cervejas",
    brand: "Budweiser",
    section: "recomendados",
    price: 4.39,
    image: "/products/budweiser-350.svg",
    emoji: "🍺",
    desc: "Lata 350ml super gelada",
    temp: "-3°C",
  },
  {
    id: 15,
    name: "Budweiser 300ml | Apenas o Líquido",
    cat: "Cervejas",
    brand: "Budweiser",
    section: "recomendados",
    returnable: true,
    price: 3.19,
    image: "/products/budweiser-300.svg",
    emoji: "🍺",
    desc: "Litrinho retornável American Lager",
    temp: "-2°C",
  },
  {
    id: 16,
    name: "Michelob Ultra Lager 350ml",
    cat: "Cervejas",
    section: "recomendados",
    price: 5.49,
    image: "/products/michelob-350.svg",
    emoji: "🍺",
    desc: "Leve, baixa caloria e refrescante",
    temp: "-2°C",
  },
  {
    id: 17,
    name: "Original 350ml",
    cat: "Cervejas",
    brand: "Original",
    section: "recomendados",
    discountPct: 4,
    price: 4.69,
    originalPrice: 4.89,
    image: "/products/original-350.svg",
    emoji: "🍺",
    desc: "Lata 350ml trincando",
    temp: "-3°C",
  },
  {
    id: 18,
    name: "Brahma 350ml",
    cat: "Cervejas",
    brand: "Brahma",
    section: "recomendados",
    price: 3.79,
    image: "/products/brahma-350.svg",
    emoji: "🍺",
    desc: "Brahma Chopp lata 350ml",
    temp: "-3°C",
  },
  {
    id: 19,
    name: "Spaten 350ml",
    cat: "Cervejas",
    brand: "Spaten",
    section: "recomendados",
    discountPct: 4,
    price: 4.69,
    originalPrice: 4.89,
    image: "/products/spaten-350.svg",
    emoji: "🍺",
    desc: "Puro Malte estilo Munich Helles",
    temp: "-2°C",
    featured: true,
  },

  // OUTRAS GRANDES MARCAS
  {
    id: 20,
    name: "Corona Extra Long Neck 330ml",
    cat: "Cervejas",
    brand: "Corona",
    price: 7.49,
    image: "/products/corona-330.svg",
    emoji: "🍺",
    desc: "Cerveja mexicana leve e refrescante",
    temp: "-2°C",
  },
  {
    id: 21,
    name: "Bohemia Puro Malte 350ml",
    cat: "Cervejas",
    brand: "Bohemia",
    price: 4.19,
    image: "/products/bohemia-350.svg",
    emoji: "🍺",
    desc: "A primeira cerveja do Brasil, puro malte",
    temp: "-3°C",
  },
  {
    id: 22,
    name: "Beck's Long Neck 330ml",
    cat: "Cervejas",
    brand: "Beck's",
    price: 6.99,
    image: "/products/becks-330.svg",
    emoji: "🍺",
    desc: "German Pils puro malte marcante",
    temp: "-2°C",
  },

  // BRINDAR COM LEVEZA
  {
    id: 23,
    name: "Skol Zero Zero 330ml",
    cat: "Brindar com Leveza",
    brand: "Skol",
    section: "leveza",
    price: 4.99,
    image: "/products/skol-zero-330.svg",
    emoji: "🌿",
    desc: "0,0% álcool, leve e refrescante",
    temp: "-2°C",
  },
  {
    id: 24,
    name: "Skol Zero Zero 350ml",
    cat: "Brindar com Leveza",
    brand: "Skol",
    section: "leveza",
    price: 3.99,
    image: "/products/skol-zero-350.svg",
    emoji: "🌿",
    desc: "Lata 350ml sem álcool",
    temp: "-2°C",
  },
  {
    id: 25,
    name: "Corona Cero Sunbrew 330ml",
    cat: "Brindar com Leveza",
    brand: "Corona",
    section: "leveza",
    price: 7.99,
    image: "/products/corona-cero-330.svg",
    emoji: "☀️",
    desc: "Sem álcool com vitamina D",
    temp: "-2°C",
  },
  {
    id: 26,
    name: "Corona Cero Sunbrew 350ml",
    cat: "Brindar com Leveza",
    brand: "Corona",
    section: "leveza",
    price: 6.29,
    image: "/products/corona-cero-350.svg",
    emoji: "☀️",
    desc: "Lata 350ml sem álcool",
    temp: "-2°C",
  },
  {
    id: 27,
    name: "Tônica Antarctica Intense 350ml",
    cat: "Brindar com Leveza",
    brand: "Antarctica",
    section: "leveza",
    price: 3.79,
    image: "/products/tonica-antarctica-350.svg",
    emoji: "🥤",
    desc: "Ideal para drinks ou puro com gelo",
    temp: "2°C",
  },

  // MOVIMENTO E ENERGIA
  {
    id: 28,
    name: "Energético Baly Tradicional Sem Açúcar 473ml",
    cat: "Movimento e Energia",
    section: "energia",
    price: 8.89,
    image: "/products/baly-473.svg",
    emoji: "⚡",
    desc: "Lata 473ml zero açúcar bem gelada",
    temp: "1°C",
  },
  {
    id: 29,
    name: "Energético Red Bull Zero 250ml",
    cat: "Movimento e Energia",
    section: "energia",
    discountPct: 5,
    price: 10.44,
    originalPrice: 10.99,
    image: "/products/redbull-zero-250.svg",
    emoji: "⚡",
    desc: "Asas sem açúcar, lata 250ml",
    temp: "1°C",
  },

  // CURTIR COM OS AMIGOS
  {
    id: 30,
    name: "Flying Fish 330ml",
    cat: "Curtir com os Amigos",
    section: "curtir",
    discountPct: 2,
    price: 5.84,
    originalPrice: 5.99,
    image: "/products/flying-fish-330.svg",
    emoji: "🍹",
    desc: "Cerveja sabor limão refrescante",
    temp: "-2°C",
  },
  {
    id: 31,
    name: "Flying Fish 350ml",
    cat: "Curtir com os Amigos",
    section: "curtir",
    price: 4.89,
    image: "/products/flying-fish-350.svg",
    emoji: "🍹",
    desc: "Lata 350ml sabor limão",
    temp: "-2°C",
  },
  {
    id: 32,
    name: "Brutal Fruit Spritzer 275ml",
    cat: "Curtir com os Amigos",
    section: "curtir",
    price: 10.99,
    image: "/products/brutal-fruit-275.svg",
    emoji: "🍓",
    desc: "Drink frutado suave e borbulhante",
    temp: "2°C",
  },
  {
    id: 33,
    name: "Beats Green Mix 269ml",
    cat: "Curtir com os Amigos",
    section: "curtir",
    discountPct: 10,
    price: 5.73,
    originalPrice: 6.39,
    image: "/products/beats-green-269.svg",
    emoji: "🍏",
    desc: "Drink pronto maçã verde lata 269ml",
    temp: "-2°C",
  },
  {
    id: 34,
    name: "Beats Green Mix 269ml Long Neck",
    cat: "Curtir com os Amigos",
    section: "curtir",
    discountPct: 4,
    price: 7.79,
    originalPrice: 8.19,
    image: "/products/beats-green-ln.svg",
    emoji: "🍏",
    desc: "Garrafa long neck maçã verde",
    temp: "-2°C",
  },

  // DESTILADOS, VINHOS, SEM ÁLCOOL & CONVENIÊNCIA
  {
    id: 4,
    name: "Whisky 12 Anos 1L",
    cat: "Destilados",
    price: 149.9,
    badge: "Premium",
    image: "/products/whisky.jpg",
    emoji: "🥃",
    desc: "Escocês legítimo 12 anos",
    temp: "Ambiente",
    featured: true,
  },
  {
    id: 5,
    name: "Vodka Premium 1L",
    cat: "Destilados",
    price: 39.9,
    image: "/products/vodka.jpg",
    emoji: "🍸",
    desc: "Destilada 5x, ideal para drinks",
    temp: "-4°C",
  },
  {
    id: 6,
    name: "Cachaça Envelhecida 700ml",
    cat: "Destilados",
    price: 29.9,
    image: "/products/cachaca.jpg",
    emoji: "🌾",
    desc: "Envelhecida em carvalho",
    temp: "Ambiente",
  },
  {
    id: 7,
    name: "Vinho Tinto Cabernet 750ml",
    cat: "Vinhos",
    price: 59.9,
    originalPrice: 69.9,
    discountPct: 14,
    image: "/products/vinho.jpg",
    emoji: "🍷",
    desc: "Cabernet Sauvignon Reserva",
    temp: "16°C",
    featured: true,
  },
  {
    id: 8,
    name: "Refrigerante 2L",
    cat: "Sem álcool",
    price: 10.9,
    image: "/products/refrigerante.jpg",
    emoji: "🥤",
    desc: "Cola ou Guaraná gelado",
    temp: "2°C",
  },
  {
    id: 10,
    name: "Água com Gás 500ml",
    cat: "Sem álcool",
    price: 3.5,
    image: "/products/agua-gas.jpg",
    emoji: "💧",
    desc: "Cristalina e bem gelada",
    temp: "2°C",
  },
  {
    id: 11,
    name: "Saco de Gelo 5kg",
    cat: "Conveniência",
    price: 12.0,
    badge: "Essencial",
    image: "/products/gelo.svg",
    emoji: "🧊",
    desc: "Cubos cristalinos filtrados",
    temp: "-10°C",
    featured: true,
  },
  {
    id: 12,
    name: "Carvão Vegetal 4kg",
    cat: "Conveniência",
    price: 19.9,
    image: "/products/carvao.jpg",
    emoji: "🔥",
    desc: "Eucalipto selecionado pro churrasco",
    temp: "Seco",
  },
];

export const DEFAULT_DRIVER: Entregador = {
  id: "ent-01",
  nome: "Marcos Oliveira",
  cnh: "049281746-SP",
  veiculo: "Honda CG 160 Titan",
  placa: "BRA2E19",
  disponivel: true,
  lat: -23.561,
  lng: -46.655,
  backgroundGeoAtivo: true,
  antiGpsFakeOk: true,
};

const INITIAL_CLIENT: Usuario = {
  id: "usr-01",
  nome: "Carlos Eduardo Mendes",
  email: "carlos.mendes@email.com",
  telefone: "5511998765432",
  dataNasc: "1995-04-12",
  endereco: "Av. Paulista, 1000 - Bela Vista",
  lat: -23.5649,
  lng: -46.652,
  criadoEm: new Date().toISOString(),
};

const INITIAL_ORDERS: Pedido[] = [
  {
    id: "ped-9841",
    codigo: "#9841",
    clienteId: INITIAL_CLIENT.id,
    cliente: INITIAL_CLIENT,
    entregadorId: DEFAULT_DRIVER.id,
    entregador: DEFAULT_DRIVER,
    status: "EM_ROTA",
    subtotal: 86.8,
    frete: 5.9,
    total: 92.7,
    metodoPgto: "PIX",
    distanciaMetros: 850,
    notificadoGeofence: false,
    criadoEm: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    itens: [
      {
        productId: 1,
        name: "Cerveja IPA Artesanal 500ml",
        price: 14.9,
        qty: 2,
        emoji: "🍺",
      },
      {
        productId: 3,
        name: "Pack 12 Cervejas 350ml",
        price: 49.9,
        qty: 1,
        emoji: "🍻",
      },
      {
        productId: 11,
        name: "Saco de Gelo 5kg",
        price: 12.0,
        qty: 1,
        emoji: "🧊",
      },
    ],
  },
];

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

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
  const last4 = digits.slice(-4);
  const ddd = digits.length >= 10 ? digits.slice(-11, -9) : "11";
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
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

interface StoreState {
  orders: Pedido[];
  driver: Entregador;
  whatsappLogs: WhatsAppNotificationLog[];
  redisCache: Record<string, string>;
}

const STORAGE_KEY = "adega_da_vila_state_v1";

function loadInitialState(): StoreState {
  if (typeof window === "undefined") {
    return {
      orders: INITIAL_ORDERS,
      driver: DEFAULT_DRIVER,
      whatsappLogs: [],
      redisCache: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as StoreState;
    }
  } catch {
    // ignore storage errors
  }
  return {
    orders: INITIAL_ORDERS,
    driver: DEFAULT_DRIVER,
    whatsappLogs: [],
    redisCache: {},
  };
}

let memoryState: StoreState = loadInitialState();
const listeners = new Set<() => void>();

function setState(updater: (prev: StoreState) => StoreState) {
  memoryState = updater(memoryState);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
    } catch {
      // ignore
    }
  }
  listeners.forEach((l) => l());
}

/**
 * Mirrors src/workers/whatsappWorker.ts:
 * Checks Redis cache key (`geofence_notified:${orderId}`), verifies <= 500m radius,
 * sets Redis key with 24h TTL, and dispatches WhatsApp notification.
 */
export function checkGeofenceAndNotify(
  orderId: string,
  distanciaMetros: number,
): WhatsAppNotificationLog | null {
  const cacheKey = `geofence_notified:${orderId}`;
  if (memoryState.redisCache[cacheKey]) {
    return null;
  }

  if (distanciaMetros > 500) {
    return null;
  }

  const order = memoryState.orders.find((o) => o.id === orderId);
  if (!order) return null;

  const msg = `🍺 Olá, ${order.cliente.nome.split(" ")[0]}! Seu entregador ${
    order.entregador?.nome ?? DEFAULT_DRIVER.nome
  } está a apenas ${distanciaMetros}m do seu endereço (${
    order.cliente.endereco
  }). Prepare-se para receber seu pedido ${order.codigo} trincando! (+18: apresente documento se solicitado).`;

  const logEntry: WhatsAppNotificationLog = {
    id: `wa-${Date.now()}`,
    orderId: order.id,
    cacheKey,
    telefoneMascarado: anonymizePhoneLGPD(order.cliente.telefone),
    telefoneReal: order.cliente.telefone,
    clienteNome: order.cliente.nome,
    distanciaMetros,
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
            status: distanciaMetros === 0 ? "ENTREGUE" : "PROXIMO_500M",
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
  const clamped = Math.max(0, newDistanceMeters);

  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id !== orderId) return o;
      let nextStatus: OrderStatus = o.status;
      if (clamped === 0) {
        nextStatus = "ENTREGUE";
      } else if (clamped <= 500) {
        nextStatus = "PROXIMO_500M";
      } else {
        nextStatus = "EM_ROTA";
      }
      return {
        ...o,
        distanciaMetros: clamped,
        status: nextStatus,
      };
    }),
  }));

  if (clamped <= 500 && clamped > 0) {
    return checkGeofenceAndNotify(orderId, clamped);
  }
  return null;
}

export function createNewOrder(params: {
  nome: string;
  telefone: string;
  email?: string;
  endereco: string;
  lat: number;
  lng: number;
  metodoPgto: PaymentMethod;
  subtotal: number;
  frete: number;
  itens: OrderItem[];
  distanciaKm: number;
}): Pedido {
  const codigo = `#${Math.floor(1000 + Math.random() * 9000)}`;
  const id = `ped-${Date.now()}`;
  const cliente: Usuario = {
    id: `usr-${Date.now()}`,
    nome: params.nome.trim() || "Cliente Adega",
    email: params.email?.trim() || "cliente@adegadavila.com.br",
    telefone: params.telefone.replace(/\D/g, "") || "5511999999999",
    dataNasc: "1996-01-01",
    endereco: params.endereco,
    lat: params.lat,
    lng: params.lng,
    criadoEm: new Date().toISOString(),
  };

  const newOrder: Pedido = {
    id,
    codigo,
    clienteId: cliente.id,
    cliente,
    entregadorId: DEFAULT_DRIVER.id,
    entregador: DEFAULT_DRIVER,
    status: "EM_ROTA",
    subtotal: params.subtotal,
    frete: params.frete,
    total: params.subtotal + params.frete,
    metodoPgto: params.metodoPgto,
    itens: params.itens,
    distanciaMetros: Math.round(params.distanciaKm * 1000),
    notificadoGeofence: false,
    criadoEm: new Date().toISOString(),
  };

  setState((prev) => ({
    ...prev,
    orders: [newOrder, ...prev.orders],
  }));

  return newOrder;
}

export function resetGeofenceCacheForOrder(orderId: string) {
  const cacheKey = `geofence_notified:${orderId}`;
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
              notificadoGeofence: false,
              distanciaMetros: 1200,
              status: "EM_ROTA",
            }
          : o,
      ),
    };
  });
}

export function useStore() {
  const [state, setLocalState] = useState<StoreState>(memoryState);

  useEffect(() => {
    setLocalState(memoryState);
    const listener = () => setLocalState(memoryState);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return state;
}
