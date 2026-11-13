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

export interface Product {
  id: number;
  name: string;
  cat: string;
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
  {
    id: 1,
    name: "Cerveja IPA Artesanal 500ml",
    cat: "Cervejas",
    price: 14.9,
    originalPrice: 17.9,
    badge: "Mais pedida",
    image: "/products/ipa.jpg",
    emoji: "🍺",
    desc: "Lupulada, encorpada e trincando",
    temp: "-2°C",
    featured: true,
  },
  {
    id: 2,
    name: "Cerveja Pilsen 350ml",
    cat: "Cervejas",
    price: 4.5,
    image: "/products/pilsen.svg",
    emoji: "🍺",
    desc: "Lata super gelada",
    temp: "-3°C",
  },
  {
    id: 3,
    name: "Pack 12 Cervejas 350ml",
    cat: "Cervejas",
    price: 49.9,
    originalPrice: 58.0,
    badge: "Oferta",
    image: "/products/pack-cerveja.svg",
    emoji: "🍻",
    desc: "12 latas prontas para o rolê",
    temp: "-3°C",
    featured: true,
  },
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
    id: 9,
    name: "Energético 473ml",
    cat: "Sem álcool",
    price: 11.9,
    badge: "Combo",
    image: "/products/energetico.jpg",
    emoji: "⚡",
    desc: "Lata grande trincando",
    temp: "1°C",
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
