import { useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export type OrderStatus =
  | "PENDENTE"
  | "PREPARANDO"
  | "EM_ROTA"
  | "PROXIMO_500M"
  | "ENTREGUE"
  | "CANCELADO";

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
  /** true = coordenada do GPS do celular do cliente (porta da casa) */
  localizacaoPrecisa?: boolean;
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
  banner?: string;
}

export const BRANDS: Brand[] = [
  { id: "Spaten", name: "Spaten", image: "/brands/spaten.svg", banner: "/brands/spaten-banner.svg" },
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
  { id: "Todas", label: "Tudo", images: ["/products/brahma-300.jpg", "/products/corona-330.jpg"] },
  { id: "Ofertas", label: "Ofertas", images: ["/products/corona-350.jpg", "/products/chivas-12.jpg"], badge: "%" },
  { id: "Cervejas", label: "Cerveja Gelada", images: ["/products/brahma-300.jpg", "/products/spaten-350.jpg"] },
  { id: "Combos", label: "Brindar & Combos", images: ["/products/red-label-1l.jpg", "/products/absolut-1l.jpg", "/products/beefeater-750.jpg"], badge: "COMBO" },
  { id: "Conveniência", label: "Conveniência", images: ["/products/gelo.jpg", "/products/carvao.jpg", "/products/lacta-caixa.jpg"] },
  { id: "Drinks Prontos", label: "Drinks Prontos", images: ["/products/beats-pink-269.jpg", "/products/beats-senses-ln.jpg", "/products/beats-red-269.jpg"] },
  { id: "Vinhos", label: "Vinhos", images: ["/products/vinho-chardonnay.jpg", "/products/espumante-salton.jpg"] },
  { id: "Salgadinhos", label: "Salgadinhos", images: ["/products/doritos-75g.jpg"] },
  { id: "Refri e Energ", label: "Refri e Energ", images: ["/products/guarana-2l.jpg", "/products/redbull-250.jpg", "/products/pepsi-black-350.jpg"] },
  { id: "Zero e Fit", label: "Zero e Fit", images: ["/products/skol-zero-350.jpg", "/products/corona-cero-330.jpg"] },
  { id: "Churrasco", label: "Churrasco", images: ["/products/carvao.jpg", "/products/pack-brahma-12.jpg"] },
  { id: "Packs", label: "Packs", images: ["/products/pack-brahma-12.jpg", "/products/pack-skol-15.jpg"] },
  { id: "Águas e Gelo", label: "Águas e Gelo", images: ["/products/agua-gas.jpg", "/products/gelo.jpg"] },
  { id: "Destilados", label: "Destilados", images: ["/products/chivas-12.jpg", "/products/absolut-1l.jpg", "/products/tanqueray-750.jpg"] },
  { id: "Chocolates", label: "Chocolates", images: ["/products/lacta-caixa.jpg", "/products/bis-aoleite.jpg"] },
];

export const HOME_SECTIONS: { id: ProductSection; title: string; catId: string }[] = [
  { id: "recomendados", title: "Recomendados para Você", catId: "Cervejas" },
  { id: "ofertas", title: "Ofertas & Black Friday", catId: "Ofertas" },
  { id: "cervejas", title: "Cervejas para Você", catId: "Cervejas" },
  { id: "retornaveis", title: "Retornáveis no Precinho", catId: "Cervejas" },
  { id: "zero", title: "Zero e Fit para Você", catId: "Zero e Fit" },
  { id: "packs", title: "Pack Econômico", catId: "Packs" },
  { id: "combos", title: "Brindar com os Amigos • Garrafas & Combos", catId: "Combos" },
  { id: "destilados", title: "Destilados Selecionados", catId: "Destilados" },
  { id: "vinhos", title: "Festival de Vinhos", catId: "Vinhos" },
  { id: "drinks", title: "Drinks Prontos pro seu Rolê", catId: "Drinks Prontos" },
  { id: "energeticos", title: "Energético para Você", catId: "Refri e Energ" },
  { id: "refris", title: "Refris e Sucos para Você", catId: "Refri e Energ" },
  { id: "snacks", title: "Snacks e Chocolates", catId: "Chocolates" },
  { id: "conveniencia", title: "Águas, Gelo e Churrasco", catId: "Águas e Gelo" },
];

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
    image: "/products/brahma-300.jpg",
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
    image: "/products/skol-300.jpg",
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
    image: "/products/antarctica-300.jpg",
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
    image: "/products/original-300.jpg",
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
    image: "/products/budweiser-350.jpg",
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
    image: "/products/budweiser-300.jpg",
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
    image: "/products/michelob-350.jpg",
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
    image: "/products/original-350.jpg",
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
    image: "/products/brahma-350.jpg",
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
    image: "/products/spaten-350.jpg",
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
    image: "/products/spaten-330.jpg",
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
    image: "/products/spaten-600.jpg",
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
    image: "/products/spaten-600.jpg",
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
    image: "/products/brahma-duplo-300.jpg",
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
    image: "/products/original-600.jpg",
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
    image: "/products/corona-350.jpg",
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
    image: "/products/corona-330.jpg",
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
    image: "/products/coronita-210.jpg",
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
    image: "/products/stella-gold-350.jpg",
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
    image: "/products/stella-330.jpg",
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
    image: "/products/stella-gold-330.jpg",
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
    image: "/products/bohemia-350.jpg",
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
    image: "/products/becks-330.jpg",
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
    image: "/products/skol-zero-330.jpg",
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
    image: "/products/skol-zero-350.jpg",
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
    image: "/products/corona-cero-330.jpg",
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
    image: "/products/corona-cero-350.jpg",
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
    image: "/products/bud-zero-350.jpg",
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
    image: "/products/bud-zero-330.jpg",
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
    image: "/products/brahma-zero-350.jpg",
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
    image: "/products/pack-brahma-12.jpg",
    emoji: "🍻",
    desc: "Caixa com 12 latas de 350ml",
    temp: "-3°C",
  },
  {
    id: 46,
    name: "Brahma 350ml - Pack Econômico (18 unidades)",
    cat: "Packs",
    brand: "Brahma",
    sections: ["packs"],
    price: 64.69,
    image: "/products/pack-brahma-18.jpg",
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
    image: "/products/pack-skol-15.jpg",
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
    image: "/products/pack-skol-12.jpg",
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
    image: "/products/pack-skol-18.jpg",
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
    image: "/products/pack-original-15.jpg",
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
    image: "/products/pack-original-12.jpg",
    emoji: "🍻",
    desc: "Caixa com 12 latas de 350ml",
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
    image: "/products/chivas-12.jpg",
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
    image: "/products/absolut-1l.jpg",
    emoji: "🍸",
    desc: "Vodka sueca premium 1L",
    temp: "-4°C",
  },
  {
    id: 54,
    name: "Gin Beefeater London Dry 750ml",
    cat: "Destilados",
    sections: ["combos", "destilados", "ofertas"],
    price: 100.0,
    comboPrice: 139.99,
    comboLabel: "Combo",
    image: "/products/beefeater-750.jpg",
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
    image: "/products/aperol-750.jpg",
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
    image: "/products/red-label-1l.jpg",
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
    image: "/products/tanqueray-750.jpg",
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
    image: "/products/smirnoff-998.jpg",
    emoji: "🍸",
    desc: "Vodka clássica 998ml",
    temp: "-4°C",
  },
  {
    id: 94,
    name: "Gin Gordon's London Dry 750ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 80.0,
    comboPrice: 119.99,
    comboLabel: "Combo",
    image: "/products/gordons-750.jpg",
    emoji: "🍸",
    desc: "Gin inglês tradicional 750ml",
    temp: "Ambiente",
  },
  {
    id: 95,
    name: "Gin Rocks 1L",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 40.0,
    comboPrice: 60.0,
    comboLabel: "Combo de Rocks",
    image: "/products/rocks-1l.jpg",
    emoji: "🍸",
    desc: "Gin nacional clássico 1L",
    temp: "Ambiente",
  },
  {
    id: 96,
    name: "Gin Dobber 900ml",
    cat: "Destilados",
    sections: ["combos", "destilados"],
    price: 30.0,
    comboPrice: 60.0,
    comboLabel: "Combo",
    image: "/products/dobber-900.jpg",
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
    image: "/products/eternit-900.jpg",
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
    image: "/products/old-parr-1l.jpg",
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
    image: "/products/jack-daniels-1l.jpg",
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
    image: "/products/white-horse-1l.jpg",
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
    image: "/products/ballantines-1l.jpg",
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
    image: "/products/passport-1l.jpg",
    emoji: "🥃",
    desc: "Garrafa 1L no precinho",
    temp: "Ambiente",
  },

  // FESTIVAL DE VINHOS
  {
    id: 59,
    name: "Vinho Branco Chardonnay Casillero Del Diablo 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 59.9,
    originalPrice: 63.1,
    image: "/products/vinho-chardonnay.jpg",
    emoji: "🍷",
    desc: "Chileno branco refrescante",
    temp: "10°C",
  },
  {
    id: 60,
    name: "Vinho Tinto Cabernet Sauvignon Reservado 750ml",
    cat: "Vinhos",
    sections: ["vinhos", "ofertas"],
    discountPct: 5,
    price: 39.9,
    originalPrice: 42.0,
    image: "/products/vinho-cabernet-res.jpg",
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
    image: "/products/vinho-cabernet-seco.jpg",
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
    image: "/products/espumante-salton.jpg",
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
    image: "/products/vinho-carmenere.jpg",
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
    image: "/products/vinho-rose.jpg",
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
    image: "/products/vinho-novecento.jpg",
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
    image: "/products/beats-pink-269.jpg",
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
    image: "/products/beats-pink-ln.jpg",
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
    image: "/products/beats-red-269.jpg",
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
    image: "/products/beats-red-ln.jpg",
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
    image: "/products/beats-senses-269.jpg",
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
    image: "/products/beats-senses-ln.jpg",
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
    image: "/products/beats-tropical-269.jpg",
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
    image: "/products/beats-green-269.jpg",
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
    image: "/products/beats-green-ln.jpg",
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
    image: "/products/flying-fish-330.jpg",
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
    image: "/products/flying-fish-350.jpg",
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
    image: "/products/brutal-fruit-275.jpg",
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
    image: "/products/redbull-250.jpg",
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
    image: "/products/redbull-sugarfree-250.jpg",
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
    image: "/products/redbull-melancia-250.jpg",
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
    image: "/products/redbull-maracuja-250.jpg",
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
    image: "/products/redbull-cereja-250.jpg",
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
    image: "/products/redbull-amora-250.jpg",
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
    image: "/products/baly-2l.jpg",
    emoji: "⚡",
    desc: "Garrafa 2 litros para o combo",
    temp: "2°C",
  },
  {
    id: 28,
    name: "Energético Baly Tradicional Sem Açúcar 473ml",
    cat: "Refri e Energ",
    sections: ["energeticos"],
    price: 8.89,
    image: "/products/baly-473.jpg",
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
    image: "/products/guarana-zero-350.jpg",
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
    image: "/products/pepsi-black-350.jpg",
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
    image: "/products/guarana-zero-2l.jpg",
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
    image: "/products/guarana-2l.jpg",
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
    image: "/products/guarana-350.jpg",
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
    image: "/products/pepsi-black-2l.jpg",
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
    image: "/products/pepsi-2l.jpg",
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
    image: "/products/guarana-300.jpg",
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
    image: "/products/tonica-antarctica-350.jpg",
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
    image: "/products/doritos-75g.jpg",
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
    image: "/products/lacta-caixa.jpg",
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
    image: "/products/lacta-aoleite.jpg",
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
    image: "/products/lacta-shot.jpg",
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
    image: "/products/lacta-diamante.jpg",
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
    image: "/products/lacta-amaro.jpg",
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
    image: "/products/bis-aoleite.jpg",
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
    image: "/products/agua-gas.jpg",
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
    image: "/products/gelo.jpg",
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
  telefone: "5519995518980",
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

const DEMO_ORDER_IDS = new Set(INITIAL_ORDERS.map((o) => o.id));

function loadInitialState(): StoreState {
  if (typeof window === "undefined") {
    return {
      orders: isSupabaseConfigured ? [] : INITIAL_ORDERS,
      driver: DEFAULT_DRIVER,
      whatsappLogs: [],
      redisCache: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreState;
      if (isSupabaseConfigured && Array.isArray(parsed.orders)) {
        // Nunca exibe pedidos demo quando o Supabase é a fonte oficial
        parsed.orders = parsed.orders.filter((o) => !DEMO_ORDER_IDS.has(o.id));
      }
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {
    orders: isSupabaseConfigured ? [] : INITIAL_ORDERS,
    driver: DEFAULT_DRIVER,
    whatsappLogs: [],
    redisCache: {},
  };
}

let memoryState: StoreState = loadInitialState();
const listeners = new Set<() => void>();
const syncChannel =
  typeof window !== "undefined" && "BroadcastChannel" in window
    ? new window.BroadcastChannel("adega_da_vila_sync")
    : null;

if (typeof window !== "undefined") {
  const handleExternalSync = () => {
    memoryState = loadInitialState();
    listeners.forEach((l) => l());
  };

  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      handleExternalSync();
    }
  });

  syncChannel?.addEventListener("message", () => {
    handleExternalSync();
  });
}

function setState(updater: (prev: StoreState) => StoreState) {
  memoryState = updater(memoryState);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
      syncChannel?.postMessage({ updatedAt: Date.now() });
    } catch {
      // ignore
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
  cliente: Usuario;
  itens: OrderItem[];
  entregador?: Entregador | null;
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
    cliente: order.cliente,
    itens: order.itens,
    entregador: order.entregador ?? DEFAULT_DRIVER,
  };
}

function rowToOrder(row: SupabaseOrderRow): Pedido {
  return {
    id: row.id,
    codigo: row.codigo,
    clienteId: row.cliente?.id ?? `usr-${row.id}`,
    cliente: row.cliente,
    entregadorId: row.entregador?.id ?? DEFAULT_DRIVER.id,
    entregador: row.entregador ?? DEFAULT_DRIVER,
    status: row.status,
    subtotal: Number(row.subtotal),
    frete: Number(row.frete),
    total: Number(row.total),
    metodoPgto: row.metodo_pgto,
    itens: row.itens ?? [],
    distanciaMetros: Number(row.distancia_metros ?? 1200),
    notificadoGeofence: Boolean(row.notificado_geofence),
    criadoEm: row.criado_em,
  };
}

let supabaseInitialized = false;

// Ações do motoboy pendentes de confirmação no Supabase. Persistidas no
// localStorage para sobreviver a um F5 feito antes da requisição terminar.
const PENDING_MUTATIONS_KEY = "adega_da_vila_pending_mutations_v1";
const PENDING_MUTATION_TTL_MS = 10 * 60_000;

interface PendingMutation {
  status: OrderStatus;
  at: number;
}

function loadPendingMutations(): Record<string, PendingMutation> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PENDING_MUTATIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PendingMutation>;
    const now = Date.now();
    const result: Record<string, PendingMutation> = {};
    for (const [id, m] of Object.entries(parsed)) {
      if (m && typeof m.at === "number" && now - m.at < PENDING_MUTATION_TTL_MS) {
        result[id] = m;
      }
    }
    return result;
  } catch {
    return {};
  }
}

const pendingMutations: Record<string, PendingMutation> = loadPendingMutations();

function savePendingMutations() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_MUTATIONS_KEY, JSON.stringify(pendingMutations));
  } catch {
    // ignore
  }
}

function markPendingMutation(orderId: string, status: OrderStatus) {
  pendingMutations[orderId] = { status, at: Date.now() };
  savePendingMutations();
}

function clearPendingMutation(orderId: string, confirmedStatus: OrderStatus) {
  const pending = pendingMutations[orderId];
  if (pending && pending.status === confirmedStatus) {
    delete pendingMutations[orderId];
    savePendingMutations();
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

function mergeIncomingOrder(local: Pedido | undefined, incoming: Pedido): Pedido {
  const pending = pendingMutations[incoming.id];
  if (pending) {
    if (Date.now() - pending.at >= PENDING_MUTATION_TTL_MS) {
      delete pendingMutations[incoming.id];
      savePendingMutations();
    } else if (STATUS_RANK[incoming.status] < STATUS_RANK[pending.status]) {
      // Banco ainda não recebeu a ação do motoboy: mantém o status local
      return { ...(local ?? incoming), status: pending.status };
    } else {
      clearPendingMutation(incoming.id, pending.status);
    }
  }
  return incoming;
}

function resendPendingMutations(remote: Pedido[]) {
  for (const order of remote) {
    const pending = pendingMutations[order.id];
    if (pending && STATUS_RANK[order.status] < STATUS_RANK[pending.status]) {
      syncUpdateOrderInSupabase(order.id, { status: pending.status });
    }
  }
}

function initSupabaseRealtime() {
  if (supabaseInitialized || typeof window === "undefined" || !supabase) return;
  supabaseInitialized = true;

  void supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .then(({ data, error }) => {
      if (error || !data) return;
      const mapped = (data as SupabaseOrderRow[]).map(rowToOrder);
      const remoteIds = new Set(mapped.map((o) => o.id));
      const now = Date.now();
      const missingRecentLocal: Pedido[] = [];

      setState((prev) => {
        const localById = new Map(prev.orders.map((o) => [o.id, o]));
        for (const o of prev.orders) {
          if (!remoteIds.has(o.id) && !DEMO_ORDER_IDS.has(o.id)) {
            const createdMs = Date.parse(o.criadoEm);
            if (Number.isFinite(createdMs) && now - createdMs < 60_000) {
              missingRecentLocal.push(o);
            }
          }
        }
        const mergedRemote = mapped.map((r) => mergeIncomingOrder(localById.get(r.id), r));
        return { ...prev, orders: [...missingRecentLocal, ...mergedRemote] };
      });

      resendPendingMutations(mapped);

      for (const localOrder of missingRecentLocal) {
        syncInsertOrderToSupabase(localOrder);
      }
    });

  supabase
    .channel("adega-orders-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      (payload) => {
        if (payload.eventType === "INSERT" && payload.new) {
          const incoming = rowToOrder(payload.new as SupabaseOrderRow);
          setState((prev) => {
            if (prev.orders.some((o) => o.id === incoming.id)) {
              return {
                ...prev,
                orders: prev.orders.map((o) =>
                  o.id === incoming.id ? mergeIncomingOrder(o, incoming) : o,
                ),
              };
            }
            return { ...prev, orders: [mergeIncomingOrder(undefined, incoming), ...prev.orders] };
          });
        } else if (payload.eventType === "UPDATE" && payload.new) {
          const updated = rowToOrder(payload.new as SupabaseOrderRow);
          setState((prev) => ({
            ...prev,
            orders: prev.orders.map((o) =>
              o.id === updated.id ? mergeIncomingOrder(o, updated) : o,
            ),
          }));
        } else if (payload.eventType === "DELETE" && payload.old) {
          const deletedId = (payload.old as { id?: string }).id;
          if (!deletedId) return;
          setState((prev) => ({
            ...prev,
            orders: prev.orders.filter((o) => o.id !== deletedId),
          }));
        }
      },
    )
    .subscribe();
}

function syncInsertOrderToSupabase(order: Pedido) {
  if (!supabase) return;
  void supabase
    .from("orders")
    .upsert(orderToRow(order), { onConflict: "id" })
    .then(({ error }) => {
      if (error) console.error("Erro ao salvar pedido no Supabase:", error.message);
    });
}

function syncUpdateOrderInSupabase(
  orderId: string,
  patch: Partial<Pick<SupabaseOrderRow, "status" | "distancia_metros" | "notificado_geofence">>,
  fallbackFullOrder?: Pedido,
) {
  if (!supabase) return;
  void supabase
    .from("orders")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .select("id")
    .then(({ data, error }) => {
      if (error) {
        console.error("Erro ao atualizar pedido no Supabase:", error.message);
        return;
      }
      if ((!data || data.length === 0) && fallbackFullOrder) {
        // Pedido ainda não existia no banco (inserção em trânsito): grava completo
        syncInsertOrderToSupabase(fallbackFullOrder);
        return;
      }
      if (patch.status) clearPendingMutation(orderId, patch.status);
    });
}

function syncDeleteOrderInSupabase(orderId: string) {
  if (!supabase) return;
  void supabase.from("orders").delete().eq("id", orderId);
}

function syncClearCancelledInSupabase() {
  if (!supabase) return;
  void supabase.from("orders").delete().eq("status", "CANCELADO");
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
  const nextStatus: OrderStatus =
    clamped === 0 ? "ENTREGUE" : clamped <= 500 ? "PROXIMO_500M" : "EM_ROTA";
  markPendingMutation(orderId, nextStatus);

  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id !== orderId) return o;
      return {
        ...o,
        distanciaMetros: clamped,
        status: nextStatus,
      };
    }),
  }));

  syncUpdateOrderInSupabase(orderId, {
    distancia_metros: clamped,
    status: nextStatus,
    ...(clamped <= 500 && clamped > 0 ? { notificado_geofence: true } : {}),
  });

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
  localizacaoPrecisa?: boolean;
}): Pedido {
  const codigo = `#${Math.floor(1000 + Math.random() * 9000)}`;
  const id = `ped-${Date.now()}`;
  const cliente: Usuario = {
    id: `usr-${Date.now()}`,
    nome: params.nome.trim() || "Cliente Adega",
    email: params.email?.trim() || "cliente@adegadavila.com.br",
    telefone: params.telefone.replace(/\D/g, "") || "5519995518980",
    dataNasc: "1996-01-01",
    endereco: params.endereco,
    lat: params.lat,
    lng: params.lng,
    localizacaoPrecisa: Boolean(params.localizacaoPrecisa),
    criadoEm: new Date().toISOString(),
  };

  const newOrder: Pedido = {
    id,
    codigo,
    clienteId: cliente.id,
    cliente,
    entregadorId: DEFAULT_DRIVER.id,
    entregador: DEFAULT_DRIVER,
    status: "PENDENTE",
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
  syncInsertOrderToSupabase(newOrder);

  return newOrder;
}

export function updateOrderClienteCoords(
  orderId: string,
  lat: number,
  lng: number,
  localizacaoPrecisa: boolean,
) {
  let updatedCliente: Usuario | undefined;
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id !== orderId) return o;
      // Nunca troca uma coordenada de GPS do cliente por uma aproximada
      if (o.cliente.localizacaoPrecisa && !localizacaoPrecisa) return o;
      updatedCliente = { ...o.cliente, lat, lng, localizacaoPrecisa };
      return { ...o, cliente: updatedCliente };
    }),
  }));
  if (!updatedCliente || !supabase) return;
  void supabase
    .from("orders")
    .update({ cliente: updatedCliente, updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .then(({ error }) => {
      if (error) console.error("Erro ao salvar coordenadas do pedido:", error.message);
    });
}

export function acceptOrderForDelivery(orderId: string) {
  let updatedOrder: Pedido | undefined;
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id === orderId && (o.status === "PENDENTE" || o.status === "PREPARANDO")) {
        updatedOrder = { ...o, status: "EM_ROTA" };
        return updatedOrder;
      }
      return o;
    }),
  }));
  if (!updatedOrder) return;
  markPendingMutation(orderId, "EM_ROTA");
  // Atualiza só o status deste pedido (nunca regrava outros pedidos)
  syncUpdateOrderInSupabase(orderId, { status: "EM_ROTA" }, updatedOrder);
}

export function cancelOrderDelivery(orderId: string) {
  let updatedOrder: Pedido | undefined;
  setState((prev) => ({
    ...prev,
    orders: prev.orders.map((o) => {
      if (o.id === orderId) {
        updatedOrder = { ...o, status: "CANCELADO" };
        return updatedOrder;
      }
      return o;
    }),
  }));
  markPendingMutation(orderId, "CANCELADO");
  syncUpdateOrderInSupabase(orderId, { status: "CANCELADO" }, updatedOrder);
}

export function deleteOrder(orderId: string) {
  setState((prev) => ({
    ...prev,
    orders: prev.orders.filter((o) => o.id !== orderId),
  }));
  syncDeleteOrderInSupabase(orderId);
}

export function clearCancelledOrders() {
  setState((prev) => ({
    ...prev,
    orders: prev.orders.filter((o) => o.status !== "CANCELADO"),
  }));
  syncClearCancelledInSupabase();
}

export function resetGeofenceCacheForOrder(orderId: string) {
  const cacheKey = `geofence_notified:${orderId}`;
  markPendingMutation(orderId, "EM_ROTA");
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
  syncUpdateOrderInSupabase(orderId, {
    notificado_geofence: false,
    distancia_metros: 1200,
    status: "EM_ROTA",
  });
}

export function useStore() {
  const [state, setLocalState] = useState<StoreState>(memoryState);

  useEffect(() => {
    initSupabaseRealtime();
    setLocalState(memoryState);
    const listener = () => setLocalState(memoryState);
    listeners.add(listener);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          memoryState = JSON.parse(e.newValue) as StoreState;
          listeners.forEach((l) => l());
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return state;
}
