import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import hero from "@/assets/hero-bebidas.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gelada Já — Delivery de bebidas" },
      { name: "description", content: "Cervejas, refrigerantes, destilados e gelo entregues geladinhos na sua porta." },
      { property: "og:title", content: "Gelada Já — Delivery de bebidas" },
      { property: "og:description", content: "Bebida gelada na sua porta em minutos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Product = { id: number; name: string; cat: string; price: number; emoji: string; desc: string };

const PRODUCTS: Product[] = [
  { id: 1, name: "Cerveja Pilsen 350ml", cat: "Cervejas", price: 4.5, emoji: "🍺", desc: "Lata gelada" },
  { id: 2, name: "Pack 12 Cervejas", cat: "Cervejas", price: 49.9, emoji: "🍻", desc: "12 latas 350ml" },
  { id: 3, name: "Cerveja IPA 500ml", cat: "Cervejas", price: 14.9, emoji: "🍺", desc: "Artesanal" },
  { id: 4, name: "Refrigerante 2L", cat: "Sem álcool", price: 10.9, emoji: "🥤", desc: "Cola ou guaraná" },
  { id: 5, name: "Água com gás 500ml", cat: "Sem álcool", price: 3.5, emoji: "💧", desc: "Bem gelada" },
  { id: 6, name: "Energético 473ml", cat: "Sem álcool", price: 11.9, emoji: "⚡", desc: "Lata" },
  { id: 7, name: "Vodka 1L", cat: "Destilados", price: 39.9, emoji: "🍸", desc: "Nacional" },
  { id: 8, name: "Whisky 1L", cat: "Destilados", price: 129.9, emoji: "🥃", desc: "12 anos" },
  { id: 9, name: "Cachaça 700ml", cat: "Destilados", price: 29.9, emoji: "🌾", desc: "Envelhecida" },
  { id: 10, name: "Vinho Tinto 750ml", cat: "Vinhos", price: 44.9, emoji: "🍷", desc: "Cabernet" },
  { id: 11, name: "Gelo 5kg", cat: "Extras", price: 12, emoji: "🧊", desc: "Saco" },
  { id: 12, name: "Carvão 4kg", cat: "Extras", price: 19.9, emoji: "🔥", desc: "Pro churrasco" },
];
const CATS = ["Todas", ...Array.from(new Set(PRODUCTS.map((p) => p.cat)))];
const FEE = 6.9;
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Index() {
  const [cat, setCat] = useState("Todas");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");

  const list = cat === "Todas" ? PRODUCTS : PRODUCTS.filter((p) => p.cat === cat);
  const items = useMemo(
    () => PRODUCTS.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] ?? 0 })),
    [cart],
  );
  const count = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);

  const change = (id: number, d: number) =>
    setCart((c) => {
      const q = Math.max(0, (c[id] ?? 0) + d);
      const n = { ...c, [id]: q };
      if (!q) delete n[id];
      return n;
    });

  const checkout = () => {
    const lines = items.map((i) => `${i.qty}x ${i.name} — ${brl(i.qty * i.price)}`).join("\n");
    const msg = `Olá! Quero fazer um pedido:\n${lines}\nEntrega: ${brl(FEE)}\nTotal: ${brl(subtotal + FEE)}\nEndereço: ${address}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return (
    <div className="min-h-screen pb-28">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <span className="font-display text-2xl font-extrabold">
            Gelada<span className="text-primary">Já</span>
          </span>
          <button onClick={() => setOpen(true)} className="rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">
            Carrinho · {count}
          </button>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <img src={hero} alt="Bebidas geladas no gelo" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
        <div className="relative mx-auto max-w-6xl px-5 py-24 md:py-36">
          <p className="mb-4 inline-block rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">Entrega em até 30 min</p>
          <h1 className="max-w-2xl text-5xl font-extrabold leading-none md:text-7xl">
            Bebida gelada na sua porta.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">Cervejas, destilados, refris e gelo. Peça agora e receba trincando.</p>
          <a href="#cardapio" className="mt-8 inline-block rounded-full bg-primary px-7 py-3 font-bold text-primary-foreground shadow-glow">
            Ver bebidas
          </a>
        </div>
      </section>

      <main id="cardapio" className="mx-auto max-w-6xl px-5 pt-10">
        <div className="mb-8 flex flex-wrap gap-2">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition ${cat === c ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => (
            <div key={p.id} className="flex flex-col rounded-2xl border bg-card p-4 transition hover:border-primary">
              <div className="mb-3 grid aspect-square place-items-center rounded-xl bg-muted text-6xl">{p.emoji}</div>
              <h3 className="font-semibold leading-tight">{p.name}</h3>
              <p className="text-sm text-muted-foreground">{p.desc}</p>
              <div className="mt-auto flex items-center justify-between pt-4">
                <span className="font-bold text-primary">{brl(p.price)}</span>
                {cart[p.id] ? (
                  <div className="flex items-center gap-2">
                    <button aria-label="Remover" onClick={() => change(p.id, -1)} className="h-8 w-8 rounded-full bg-secondary font-bold">−</button>
                    <span className="w-4 text-center font-bold">{cart[p.id]}</span>
                    <button aria-label="Adicionar" onClick={() => change(p.id, 1)} className="h-8 w-8 rounded-full bg-primary font-bold text-primary-foreground">+</button>
                  </div>
                ) : (
                  <button onClick={() => change(p.id, 1)} className="rounded-full bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground">
                    Adicionar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>

      {count > 0 && !open && (
        <button onClick={() => setOpen(true)} className="fixed inset-x-5 bottom-5 z-20 mx-auto flex max-w-md justify-between rounded-full bg-primary px-6 py-4 font-bold text-primary-foreground shadow-glow">
          <span>Ver carrinho ({count})</span>
          <span>{brl(subtotal)}</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-30 flex justify-end bg-background/70" onClick={() => setOpen(false)}>
          <aside className="flex h-full w-full max-w-md flex-col border-l bg-card p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-extrabold">Seu pedido</h2>
              <button onClick={() => setOpen(false)} className="text-muted-foreground">Fechar</button>
            </div>
            {items.length === 0 ? (
              <p className="text-muted-foreground">Carrinho vazio.</p>
            ) : (
              <>
                <ul className="flex-1 space-y-3 overflow-auto">
                  {items.map((i) => (
                    <li key={i.id} className="flex items-center gap-3">
                      <span className="text-2xl">{i.emoji}</span>
                      <div className="flex-1">
                        <p className="font-medium">{i.name}</p>
                        <p className="text-sm text-muted-foreground">{brl(i.price * i.qty)}</p>
                      </div>
                      <button onClick={() => change(i.id, -1)} className="h-7 w-7 rounded-full bg-secondary">−</button>
                      <span className="w-4 text-center">{i.qty}</span>
                      <button onClick={() => change(i.id, 1)} className="h-7 w-7 rounded-full bg-primary text-primary-foreground">+</button>
                    </li>
                  ))}
                </ul>
                <div className="space-y-2 border-t pt-4">
                  <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{brl(subtotal)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>Entrega</span><span>{brl(FEE)}</span></div>
                  <div className="flex justify-between text-lg font-bold"><span>Total</span><span>{brl(subtotal + FEE)}</span></div>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Endereço de entrega"
                    className="mt-3 w-full rounded-xl border bg-background px-4 py-3 outline-none focus:border-primary"
                  />
                  <button
                    disabled={!address.trim()}
                    onClick={checkout}
                    className="w-full rounded-full bg-accent py-3 font-bold text-accent-foreground disabled:opacity-40"
                  >
                    Pedir pelo WhatsApp
                  </button>
                  <p className="text-center text-xs text-muted-foreground">Venda proibida para menores de 18 anos.</p>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
