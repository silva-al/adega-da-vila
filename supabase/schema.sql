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

