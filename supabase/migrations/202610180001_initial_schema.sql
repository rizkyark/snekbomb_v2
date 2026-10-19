-- Snek Bomb initial schema. Apply with `supabase db push` after linking a project.
create extension if not exists pgcrypto;

do $$ begin create type public.payment_status as enum ('unpaid', 'proof_submitted', 'paid', 'rejected', 'expired');
exception when duplicate_object then null; end $$;
do $$ begin create type public.fulfillment_status as enum ('received', 'in_production', 'ready', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;
do $$ begin create type public.fulfillment_method as enum ('pickup', 'delivery');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  sort_order int not null default 0, active boolean not null default true
);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(), category_id uuid references public.categories(id),
  name text not null, slug text not null unique, description text not null default '',
  active boolean not null default false, sort_order int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  name text not null, sku text unique, price_idr bigint not null check (price_idr >= 0),
  unit_label text not null, active boolean not null default true, sort_order int not null default 0
);
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null, alt_text text not null default '', sort_order int not null default 0
);
create table if not exists public.store_settings (
  id boolean primary key default true check (id), min_lead_days int not null default 2 check (min_lead_days >= 0),
  payment_deadline_hours int not null default 24 check (payment_deadline_hours > 0),
  fulfillment_configured boolean not null default false,
  fulfillment_methods public.fulfillment_method[] not null default '{}',
  bank_name text not null default 'BELUM DIATUR', bank_account_name text not null default 'BELUM DIATUR',
  bank_account_number text not null default 'BELUM DIATUR', whatsapp_number text not null default '628xxxxxxxxxx',
  updated_at timestamptz not null default now()
);
insert into public.store_settings(id) values (true) on conflict do nothing;
create table if not exists public.production_days (
  date date primary key, capacity_units int not null check (capacity_units >= 0),
  closed boolean not null default false, note text
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), order_number text not null unique,
  access_token_hash text not null unique, customer_name text not null, whatsapp text not null,
  fulfillment public.fulfillment_method not null, delivery_address text,
  order_notes text not null default '', preorder_date date not null,
  subtotal_idr bigint not null check (subtotal_idr >= 0),
  payment_status public.payment_status not null default 'unpaid',
  fulfillment_status public.fulfillment_status not null default 'received',
  payment_deadline timestamptz not null, created_at timestamptz not null default now(),
  check ((fulfillment = 'delivery' and delivery_address is not null and length(trim(delivery_address)) > 0) or fulfillment = 'pickup')
);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id), product_name text not null,
  variant_name text not null, quantity int not null check (quantity > 0), unit_price_idr bigint not null check (unit_price_idr >= 0),
  line_total_idr bigint generated always as (quantity * unit_price_idr) stored
);
create table if not exists public.payment_proofs (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  storage_path text not null unique, submitted_at timestamptz not null default now(),
  reviewed_at timestamptz, reviewer_id uuid references auth.users(id), review_note text
);
create index if not exists orders_created_at_idx on public.orders(created_at desc);
create index if not exists orders_preorder_date_idx on public.orders(preorder_date);
create index if not exists order_items_order_id_idx on public.order_items(order_id);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

-- RPC only callable by the server's service role. Prices and capacity are read in PostgreSQL.
create or replace function public.create_guest_order(
  p_order_number text, p_access_token_hash text, p_customer_name text, p_whatsapp text,
  p_fulfillment public.fulfillment_method, p_delivery_address text, p_order_notes text,
  p_preorder_date date, p_items jsonb
) returns public.orders language plpgsql security definer set search_path = '' as $$
declare v_order public.orders; v_item jsonb; v_variant public.product_variants; v_product public.products;
  v_total bigint := 0; v_units int := 0; v_min_lead int; v_deadline_hours int;
  v_fulfillment_configured boolean; v_fulfillment_methods public.fulfillment_method[];
begin
  if length(trim(p_customer_name)) not between 2 and 100 or length(p_whatsapp) not between 8 and 20 then raise exception 'Data pemesan tidak valid'; end if;
  if p_fulfillment = 'delivery' and coalesce(length(trim(p_delivery_address)), 0) < 8 then raise exception 'Alamat pengiriman wajib diisi'; end if;
  if coalesce(jsonb_typeof(p_items),'') <> 'array' then raise exception 'Daftar produk tidak valid'; end if;
  if jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then raise exception 'Daftar produk tidak valid'; end if;
  select min_lead_days, payment_deadline_hours, fulfillment_configured, fulfillment_methods
    into v_min_lead, v_deadline_hours, v_fulfillment_configured, v_fulfillment_methods
    from public.store_settings where id = true;
  if not coalesce(v_fulfillment_configured, false) or not (p_fulfillment = any(coalesce(v_fulfillment_methods,'{}'))) then raise exception 'Metode pemenuhan pesanan belum dikonfigurasi'; end if;
  if p_preorder_date < (now() at time zone 'Asia/Jakarta')::date + v_min_lead then raise exception 'Tanggal pre-order terlalu dekat'; end if;
  perform pg_advisory_xact_lock(hashtext(p_preorder_date::text));
  for v_item in select value from jsonb_array_elements(p_items) loop
    if (v_item->>'quantity')::int not between 1 and 50 then raise exception 'Jumlah produk tidak valid'; end if;
    select pv.* into v_variant from public.product_variants pv
      join public.products pr on pr.id = pv.product_id
      where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    v_total := v_total + v_variant.price_idr * (v_item->>'quantity')::int;
    v_units := v_units + (v_item->>'quantity')::int;
  end loop;
  if not exists (select 1 from public.production_days d where d.date = p_preorder_date and not d.closed
    and d.capacity_units - coalesce((select sum(oi.quantity) from public.order_items oi join public.orders o on o.id=oi.order_id where o.preorder_date=p_preorder_date and o.fulfillment_status <> 'cancelled'),0) >= v_units) then
    raise exception 'Kapasitas tanggal tersebut tidak mencukupi';
  end if;
  insert into public.orders(order_number, access_token_hash, customer_name, whatsapp, fulfillment, delivery_address, order_notes, preorder_date, subtotal_idr, payment_deadline)
    values (p_order_number, p_access_token_hash, trim(p_customer_name), p_whatsapp, p_fulfillment, nullif(trim(p_delivery_address),''), left(p_order_notes,1000), p_preorder_date, v_total, now() + make_interval(hours => v_deadline_hours)) returning * into v_order;
  for v_item in select value from jsonb_array_elements(p_items) loop
    select pv.* into v_variant from public.product_variants pv
      join public.products pr on pr.id = pv.product_id
      where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    select pr.* into v_product from public.products pr where pr.id = v_variant.product_id and pr.active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    insert into public.order_items(order_id,variant_id,product_name,variant_name,quantity,unit_price_idr)
      values(v_order.id,v_variant.id,v_product.name,v_variant.name,(v_item->>'quantity')::int,v_variant.price_idr);
  end loop;
  return v_order;
end; $$;
revoke all on function public.create_guest_order(text,text,text,text,public.fulfillment_method,text,text,date,jsonb) from public, anon, authenticated;
grant execute on function public.create_guest_order(text,text,text,text,public.fulfillment_method,text,text,date,jsonb) to service_role;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.store_settings enable row level security;
alter table public.production_days enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_proofs enable row level security;

drop policy if exists "admins manage profiles" on public.profiles;
drop policy if exists "public reads active categories" on public.categories;
drop policy if exists "admins manage categories" on public.categories;
drop policy if exists "public reads active products" on public.products;
drop policy if exists "admins manage products" on public.products;
drop policy if exists "public reads active variants" on public.product_variants;
drop policy if exists "admins manage variants" on public.product_variants;
drop policy if exists "public reads product images" on public.product_images;
drop policy if exists "admins manage product images" on public.product_images;
drop policy if exists "admins manage settings" on public.store_settings;
drop policy if exists "public reads open dates" on public.production_days;
drop policy if exists "admins manage production days" on public.production_days;
drop policy if exists "admins manage orders" on public.orders;
drop policy if exists "admins manage order items" on public.order_items;
drop policy if exists "admins manage payment proofs" on public.payment_proofs;
create policy "admins manage profiles" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public reads active categories" on public.categories for select to anon, authenticated using (active or public.is_admin());
create policy "admins manage categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public reads active products" on public.products for select to anon, authenticated using (active or public.is_admin());
create policy "admins manage products" on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public reads active variants" on public.product_variants for select to anon, authenticated using ((active and exists(select 1 from public.products p where p.id=product_id and p.active)) or public.is_admin());
create policy "admins manage variants" on public.product_variants for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public reads product images" on public.product_images for select to anon, authenticated using (exists(select 1 from public.products p where p.id=product_id and p.active) or public.is_admin());
create policy "admins manage product images" on public.product_images for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- Settings include private bank details; public reads must go through a server endpoint that
-- returns only the fields needed for the current order.
create policy "admins manage settings" on public.store_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public reads open dates" on public.production_days for select to anon, authenticated using (not closed or public.is_admin());
create policy "admins manage production days" on public.production_days for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins manage orders" on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins manage order items" on public.order_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins manage payment proofs" on public.payment_proofs for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Private proof bucket. Browser clients receive no storage policy; server signs short-lived upload/view URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('payment-proofs','payment-proofs',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'];

-- Browser-safe catalog access. Order, customer, payment and bank data stay server/admin only.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.categories, public.products, public.product_variants to anon, authenticated;
grant select on public.product_images, public.production_days to anon, authenticated;
grant all on public.profiles, public.categories, public.products, public.product_variants,
  public.product_images, public.store_settings, public.production_days, public.orders,
  public.order_items, public.payment_proofs to authenticated, service_role;

-- Store details provided by the owner. No production days are inserted until capacity is confirmed.
insert into public.store_settings(id,min_lead_days,payment_deadline_hours,fulfillment_configured,fulfillment_methods,bank_name,bank_account_name,bank_account_number,whatsapp_number)
values (true,7,24,false,'{}','BCA','Rizky Arkanditya','7310565088','6285171605505')
on conflict (id) do update set min_lead_days=excluded.min_lead_days,
  payment_deadline_hours=excluded.payment_deadline_hours, fulfillment_configured=false, fulfillment_methods='{}',
  bank_name=excluded.bank_name, bank_account_name=excluded.bank_account_name,
  bank_account_number=excluded.bank_account_number, whatsapp_number=excluded.whatsapp_number,
  updated_at=now();

insert into public.categories(name,slug,sort_order,active) values
  ('Cake','cake',1,true),('Cookies','cookies',2,true)
on conflict (slug) do update set name=excluded.name,sort_order=excluded.sort_order,active=true;

insert into public.products(category_id,name,slug,description,active,sort_order)
select c.id,p.name,p.slug,p.description,true,p.sort_order from (values
  ('cake','Banana Cake Original','banana-cake-original','Banana Cake Original.',1),
  ('cake','Banana Cake Filling Keju','banana-cake-filling-keju','Banana Cake Filling Keju.',2),
  ('cookies','Signature Cookies','signature-cookies','Signature Cookies.',3)
) as p(category_slug,name,slug,description,sort_order)
join public.categories c on c.slug=p.category_slug
on conflict (slug) do update set category_id=excluded.category_id,name=excluded.name,
  description=excluded.description,active=true,sort_order=excluded.sort_order,updated_at=now();

insert into public.product_variants(product_id,name,sku,price_idr,unit_label,active,sort_order)
select p.id,v.name,v.sku,v.price_idr,v.unit_label,true,v.sort_order from (values
  ('banana-cake-original','Personal size','BCO-PERSONAL',35000::bigint,'Personal size',1),
  ('banana-cake-original','Full size','BCO-FULL',85000::bigint,'Full size',2),
  ('banana-cake-filling-keju','Personal size','BCK-PERSONAL',45000::bigint,'Personal size',1),
  ('banana-cake-filling-keju','Full size','BCK-FULL',105000::bigint,'Full size',2),
  ('signature-cookies','Box of 2','SC-BOX-2',27000::bigint,'Box of 2',1)
) as v(product_slug,name,sku,price_idr,unit_label,sort_order)
join public.products p on p.slug=v.product_slug
on conflict (sku) do update set product_id=excluded.product_id,name=excluded.name,
  price_idr=excluded.price_idr,unit_label=excluded.unit_label,active=true,sort_order=excluded.sort_order;

-- After creating the owner account in Supabase Auth, run this once to grant dashboard access:
-- insert into public.profiles(id,role)
-- select id,'admin' from auth.users where lower(email)='rizkyark99@gmail.com'
-- on conflict (id) do update set role='admin';
