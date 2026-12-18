-- Adega da Vila • Tabela de pedidos em tempo real (Supabase + Vercel)
-- Cole e execute este script no SQL Editor do seu projeto Supabase.

create table if not exists public.orders (
  id text primary key,
  codigo text not null,
  status text not null,
  metodo_pgto text not null,
  subtotal numeric not null default 0,
  frete numeric not null default 0,
  total numeric not null default 0,
  distancia_metros integer not null default 1200,
  notificado_geofence boolean not null default false,
  criado_em text not null,
  cliente jsonb not null,
  itens jsonb not null,
  entregador jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índices de alta performance (database-architect) para ordenação e filtros em tempo real
create index if not exists idx_orders_status_created_at
  on public.orders (status, created_at desc);

create index if not exists idx_orders_created_at_desc
  on public.orders (created_at desc);

create index if not exists idx_orders_cliente_pagamento_gin
  on public.orders using gin (cliente jsonb_path_ops);

alter table public.orders enable row level security;

-- Política aberta para o fluxo de pedidos cliente <-> motoboy (MVP)
drop policy if exists "Allow public read orders" on public.orders;
create policy "Allow public read orders"
  on public.orders for select
  using (true);

drop policy if exists "Allow public insert orders" on public.orders;
create policy "Allow public insert orders"
  on public.orders for insert
  with check (true);

drop policy if exists "Allow public update orders" on public.orders;
create policy "Allow public update orders"
  on public.orders for update
  using (true);

drop policy if exists "Allow public delete orders" on public.orders;
create policy "Allow public delete orders"
  on public.orders for delete
  using (true);

-- Ativa sincronização em tempo real (Realtime) para a tabela orders
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;

-- Edições de catálogo feitas pelo painel /admin (foto, título, preço, volume)
create table if not exists public.product_overrides (
  product_id integer primary key,
  name text,
  price numeric,
  image text,
  volume text,
  updated_at timestamptz not null default now()
);

alter table public.product_overrides enable row level security;

drop policy if exists "Allow public read product_overrides" on public.product_overrides;
create policy "Allow public read product_overrides"
  on public.product_overrides for select
  using (true);

drop policy if exists "Allow public write product_overrides" on public.product_overrides;
create policy "Allow public write product_overrides"
  on public.product_overrides for all
  using (true)
  with check (true);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'product_overrides'
  ) then
    alter publication supabase_realtime add table public.product_overrides;
  end if;
end $$;


-- Motoboys (cadastro feito em /pedidos; online/posicao via /motoboy)
create table if not exists public.drivers (
  id text primary key,
  nome text not null,
  ativo boolean not null default true,
  last_seen timestamptz,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);
alter table public.drivers enable row level security;
drop policy if exists "Allow public all drivers" on public.drivers;
create policy "Allow public all drivers" on public.drivers for all using (true) with check (true);

