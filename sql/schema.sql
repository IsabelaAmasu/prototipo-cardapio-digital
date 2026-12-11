-- =========================================================
-- CARDÁPIO DIGITAL — SCHEMA SUPABASE
-- Execute este arquivo inteiro no SQL Editor do Supabase
-- (Project > SQL Editor > New query > colar tudo > Run)
-- =========================================================

-- Extensão para gerar UUIDs
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------
-- 1. TABELA: establishment_info
-- Guarda os dados do estabelecimento (linha única)
-- ---------------------------------------------------------
create table if not exists public.establishment_info (
  id int primary key default 1,
  name text not null default 'NOME DO ESTABELECIMENTO',
  subtitle text,
  logo_url text,
  banner_url text,
  instagram_url text,
  address text,
  phone text,
  updated_at timestamptz not null default now(),
  constraint single_row check (id = 1)
);

-- Migração segura: garante a coluna "subtitle" mesmo em bancos que já
-- existiam antes dela ser criada (rodar este arquivo de novo não quebra
-- nada — "add column if not exists" é seguro para reexecutar).
alter table public.establishment_info add column if not exists subtitle text;

-- Garante que sempre existe a linha única (id = 1)
insert into public.establishment_info (id, name)
values (1, 'NOME DO ESTABELECIMENTO')
on conflict (id) do nothing;

-- ---------------------------------------------------------
-- 2. TABELA: categories
-- ---------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- 3. TABELA: products
-- ---------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) not null default 0,
  image_url text,
  category_id uuid references public.categories(id) on delete set null,
  available boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_id_idx on public.products(category_id);

-- ---------------------------------------------------------
-- 4. FUNÇÃO: atualizar updated_at automaticamente
-- ---------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists trg_establishment_updated_at on public.establishment_info;
create trigger trg_establishment_updated_at
  before update on public.establishment_info
  for each row execute function public.set_updated_at();

-- =========================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- Regra geral:
--   - Leitura (SELECT): pública (qualquer pessoa, mesmo sem login)
--   - Escrita (INSERT/UPDATE/DELETE): somente usuários autenticados
--     (o painel /admin exige login; não há cadastro público de conta,
--     então qualquer usuário autenticado é, por definição, o admin)
-- =========================================================

alter table public.establishment_info enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;

-- GRANTs explícitos nas tabelas. Normalmente o Supabase já concede isso
-- automaticamente para as roles anon/authenticated, mas declarar aqui
-- elimina qualquer dúvida: sem este GRANT, mesmo com uma política RLS
-- permissiva, o Postgres bloqueia o acesso com "permission denied".
grant usage on schema public to anon, authenticated;

grant select on public.establishment_info to anon, authenticated;
grant insert, update, delete on public.establishment_info to authenticated;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

-- --- establishment_info ---
drop policy if exists "public_read_establishment" on public.establishment_info;
create policy "public_read_establishment"
  on public.establishment_info for select
  to anon, authenticated
  using (true);

drop policy if exists "admin_write_establishment" on public.establishment_info;
create policy "admin_write_establishment"
  on public.establishment_info for all
  to authenticated
  using (true)
  with check (true);

-- --- categories ---
drop policy if exists "public_read_categories" on public.categories;
create policy "public_read_categories"
  on public.categories for select
  to anon, authenticated
  using (true);

drop policy if exists "admin_write_categories" on public.categories;
create policy "admin_write_categories"
  on public.categories for all
  to authenticated
  using (true)
  with check (true);

-- --- products ---
drop policy if exists "public_read_products" on public.products;
create policy "public_read_products"
  on public.products for select
  to anon, authenticated
  using (true);
  -- Observação: a leitura pública traz TODOS os produtos (disponíveis ou não).
  -- O cardápio público (public/js/menu.js) filtra no código apenas
  -- os produtos com available = true. Isso mantém a regra simples
  -- e permite que o admin veja tudo com a mesma política.

drop policy if exists "admin_write_products" on public.products;
create policy "admin_write_products"
  on public.products for all
  to authenticated
  using (true)
  with check (true);

-- =========================================================
-- 6. STORAGE (buckets para imagens)
-- =========================================================

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('establishment-images', 'establishment-images', true)
on conflict (id) do nothing;

-- Leitura pública dos arquivos (necessário para as imagens aparecerem no cardápio)
drop policy if exists "public_read_product_images" on storage.objects;
create policy "public_read_product_images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "public_read_establishment_images" on storage.objects;
create policy "public_read_establishment_images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'establishment-images');

-- Upload/edição/exclusão somente para autenticados
drop policy if exists "admin_write_product_images" on storage.objects;
create policy "admin_write_product_images"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'product-images')
  with check (bucket_id = 'product-images');

drop policy if exists "admin_write_establishment_images" on storage.objects;
create policy "admin_write_establishment_images"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'establishment-images')
  with check (bucket_id = 'establishment-images');

-- =========================================================
-- 7. DADOS DE DEMONSTRAÇÃO (genéricos, conforme solicitado)
-- =========================================================

do $$
declare
  cat_porcoes uuid;
  cat_bebidas uuid;
  cat_combos uuid;
  cat_outros uuid;
begin
  -- Evita duplicar se o script rodar mais de uma vez
  if (select count(*) from public.categories) = 0 then
    insert into public.categories (name, display_order) values ('PORÇÕES', 1) returning id into cat_porcoes;
    insert into public.categories (name, display_order) values ('BEBIDAS', 2) returning id into cat_bebidas;
    insert into public.categories (name, display_order) values ('COMBOS', 3) returning id into cat_combos;
    insert into public.categories (name, display_order) values ('OUTROS', 4) returning id into cat_outros;

    insert into public.products (name, description, price, category_id, display_order) values
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_porcoes, 1),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_porcoes, 2),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_porcoes, 3),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_bebidas, 1),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_bebidas, 2),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_bebidas, 3),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_combos, 1),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_combos, 2),
      ('NOME DO PRODUTO', 'DESCRIÇÃO DO PRODUTO', 0.00, cat_outros, 1);
  end if;
end $$;

-- =========================================================
-- FIM DO SCRIPT
-- =========================================================
