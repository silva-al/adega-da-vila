-- Adega da Vila • Schema blindado (Supabase + Vercel)
-- IMPORTANTE: antes de executar este SQL no Supabase, confirme que a variável
-- SUPABASE_SERVICE_ROLE_KEY está configurada nas Environment Variables da Vercel
-- e que o deploy com as rotas /api/catalog/* e /api/orders/* já está no ar.
-- Cole e execute este script completo no SQL Editor do seu projeto Supabase (é idempotente).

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

-- Constraints financeiras e de status (idempotentes)
do $$
begin
  alter table public.orders
    add constraint orders_status_check
    check (status in ('PENDENTE', 'PREPARANDO', 'EM_ROTA', 'PROXIMO_500M', 'ENTREGUE', 'CANCELADO'));
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.orders
    add constraint orders_amounts_non_negative_check
    check (subtotal >= 0 and frete >= 0 and total >= 0);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.orders
    add constraint orders_metodo_pgto_check
    check (metodo_pgto in ('PIX', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'PAGAR_NA_ENTREGA', 'WHATSAPP'));
exception when duplicate_object then null;
end $$;

-- Índices de alta performance para painéis, cliente e webhook Mercado Pago
create index if not exists idx_orders_status_created_at
  on public.orders (status, created_at desc);

create index if not exists idx_orders_created_at_desc
  on public.orders (created_at desc);

create index if not exists idx_orders_cliente_pagamento_gin
  on public.orders using gin (cliente jsonb_path_ops);

create index if not exists idx_orders_cliente_id_expr
  on public.orders ((cliente->>'id'));

create index if not exists idx_orders_cliente_id_created_at
  on public.orders ((cliente->>'id'), created_at desc);

create index if not exists idx_orders_active_route_partial
  on public.orders (created_at desc)
  where status in ('EM_ROTA', 'PROXIMO_500M');

create index if not exists idx_orders_external_payment_id_expr
  on public.orders ((cliente->'pagamento'->>'externalPaymentId'));

-- Trigger automático de updated_at (search_path fixado para segurança)
create or replace function public.set_updated_at_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row
  execute function public.set_updated_at_timestamp();

-- RLS FECHADO em public.orders:
-- Todo acesso (SELECT/INSERT/UPDATE/DELETE) ocorre exclusivamente pelo servidor Vercel
-- via /api/orders/* e /api/mercadopago/* usando SUPABASE_SERVICE_ROLE_KEY.
-- Nenhuma chave pública (anon) pode ler PII de clientes, forjar pagamento ou apagar pedidos.
alter table public.orders enable row level security;

drop policy if exists "Allow public read orders" on public.orders;
drop policy if exists "Allow public insert orders" on public.orders;
drop policy if exists "Allow public update orders" on public.orders;
drop policy if exists "Allow public delete orders" on public.orders;

-- Edições de catálogo feitas pelo painel /admin (foto, título, preço, volume)
create table if not exists public.product_overrides (
  product_id integer primary key,
  name text,
  price numeric,
  image text,
  volume text,
  available boolean not null default true,
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.product_overrides
    add constraint product_overrides_price_positive_check
    check (price is null or price > 0);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.product_overrides
    add constraint product_overrides_id_non_negative_check
    check (product_id >= 0);
exception when duplicate_object then null;
end $$;

drop trigger if exists trg_product_overrides_updated_at on public.product_overrides;
create trigger trg_product_overrides_updated_at
  before update on public.product_overrides
  for each row
  execute function public.set_updated_at_timestamp();

-- RLS em public.product_overrides:
-- Leitura (SELECT) pública para a loja carregar preços e fotos;
-- Escrita (INSERT/UPDATE/DELETE) bloqueada para anon — permitida apenas via /api/catalog/overrides
-- com sessão /admin autenticada e SUPABASE_SERVICE_ROLE_KEY no servidor Vercel.
alter table public.product_overrides enable row level security;

drop policy if exists "Allow public read product_overrides" on public.product_overrides;
create policy "Allow public read product_overrides"
  on public.product_overrides for select
  using (true);

drop policy if exists "Allow public write product_overrides" on public.product_overrides;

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
