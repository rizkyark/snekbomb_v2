alter table public.orders
  add column if not exists shipping_fee_idr bigint not null default 0,
  add column if not exists additional_fee_idr bigint not null default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.orders'::regclass and conname = 'orders_shipping_fee_nonnegative') then
    alter table public.orders add constraint orders_shipping_fee_nonnegative check (shipping_fee_idr >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.orders'::regclass and conname = 'orders_additional_fee_nonnegative') then
    alter table public.orders add constraint orders_additional_fee_nonnegative check (additional_fee_idr >= 0);
  end if;
end $$;

drop function if exists public.create_admin_order(uuid, text, text, text, text, date, text, jsonb);

create or replace function public.create_admin_order(
  p_request_id uuid,
  p_order_number text,
  p_access_token_hash text,
  p_customer_name text,
  p_whatsapp text,
  p_preorder_date date,
  p_order_notes text,
  p_items jsonb,
  p_shipping_fee_idr bigint,
  p_additional_fee_idr bigint
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_item jsonb;
  v_variant public.product_variants;
  v_product public.products;
  v_total bigint := 0;
  v_deadline_hours int;
  v_mode text;
begin
  if p_request_id is null then raise exception 'Request pesanan tidak valid'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select * into v_order from public.orders where admin_request_id = p_request_id;
  if found then return v_order; end if;

  if length(trim(p_customer_name)) not between 2 and 100 or length(p_whatsapp) not between 8 and 20 then raise exception 'Data pemesan tidak valid'; end if;
  if p_preorder_date < (now() at time zone 'Asia/Jakarta')::date + 7 then raise exception 'Tanggal pesanan khusus minimal 7 hari dari hari ini'; end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'Daftar produk tidak valid'; end if;
  if p_shipping_fee_idr is null or p_shipping_fee_idr < 0 or p_additional_fee_idr is null or p_additional_fee_idr < 0 then raise exception 'Ongkir dan biaya tambahan harus nol atau lebih'; end if;

  select payment_deadline_hours, operating_mode into v_deadline_hours, v_mode from public.store_settings where id = true;
  if not found then raise exception 'Pengaturan toko belum tersedia'; end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce((v_item->>'quantity')::int, 0) not between 1 and 50 then raise exception 'Jumlah produk tidak valid'; end if;
    select pv.* into v_variant from public.product_variants pv join public.products pr on pr.id = pv.product_id
      where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    v_total := v_total + v_variant.price_idr * (v_item->>'quantity')::int;
  end loop;
  v_total := v_total + p_shipping_fee_idr + p_additional_fee_idr;

  insert into public.orders(
    order_number, access_token_hash, customer_name, whatsapp, fulfillment, delivery_address,
    order_notes, preorder_date, subtotal_idr, payment_deadline, operating_mode, order_source,
    admin_request_id, shipping_fee_idr, additional_fee_idr
  ) values (
    p_order_number, p_access_token_hash, trim(p_customer_name), p_whatsapp, null, null,
    left(coalesce(p_order_notes, ''), 1000), p_preorder_date, v_total,
    now() + make_interval(hours => coalesce(v_deadline_hours, 24)), coalesce(v_mode, 'dev'), 'admin',
    p_request_id, p_shipping_fee_idr, p_additional_fee_idr
  ) returning * into v_order;

  for v_item in select value from jsonb_array_elements(p_items) loop
    select pv.* into v_variant from public.product_variants pv join public.products pr on pr.id = pv.product_id
      where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    select pr.* into v_product from public.products pr where pr.id = v_variant.product_id and pr.active;
    insert into public.order_items(order_id, variant_id, product_name, variant_name, quantity, unit_price_idr)
      values(v_order.id, v_variant.id, v_product.name, v_variant.name, (v_item->>'quantity')::int, v_variant.price_idr);
  end loop;
  return v_order;
end;
$$;

revoke all on function public.create_admin_order(uuid, text, text, text, text, date, text, jsonb, bigint, bigint) from public, anon, authenticated;
grant execute on function public.create_admin_order(uuid, text, text, text, text, date, text, jsonb, bigint, bigint) to service_role;

drop function if exists public.update_admin_order(uuid, text, text, date, text, jsonb);

create or replace function public.update_admin_order(
  p_order_id uuid,
  p_customer_name text,
  p_whatsapp text,
  p_preorder_date date,
  p_order_notes text,
  p_items jsonb,
  p_shipping_fee_idr bigint,
  p_additional_fee_idr bigint
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_item jsonb;
  v_variant public.product_variants;
  v_product public.products;
  v_total bigint := 0;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.order_source <> 'admin' then raise exception 'Pesanan khusus tidak ditemukan'; end if;
  if v_order.payment_status <> 'unpaid' or exists (select 1 from public.payment_proofs where order_id = p_order_id) then
    raise exception 'Pesanan tidak dapat diedit setelah bukti pembayaran dikirim';
  end if;
  if length(trim(p_customer_name)) not between 2 and 100 or length(p_whatsapp) not between 8 and 20 then raise exception 'Data pemesan tidak valid'; end if;
  if p_preorder_date < (now() at time zone 'Asia/Jakarta')::date + 7 then raise exception 'Tanggal pesanan khusus minimal 7 hari dari hari ini'; end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'Daftar produk tidak valid'; end if;
  if p_shipping_fee_idr is null or p_shipping_fee_idr < 0 or p_additional_fee_idr is null or p_additional_fee_idr < 0 then raise exception 'Ongkir dan biaya tambahan harus nol atau lebih'; end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce((v_item->>'quantity')::int, 0) not between 1 and 50 then raise exception 'Jumlah produk tidak valid'; end if;
    select pv.* into v_variant from public.product_variants pv join public.products pr on pr.id = pv.product_id
      where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    v_total := v_total + v_variant.price_idr * (v_item->>'quantity')::int;
  end loop;
  v_total := v_total + p_shipping_fee_idr + p_additional_fee_idr;

  delete from public.order_items where order_id = p_order_id;
  update public.orders set customer_name = trim(p_customer_name), whatsapp = p_whatsapp,
    preorder_date = p_preorder_date, order_notes = left(coalesce(p_order_notes, ''), 1000),
    subtotal_idr = v_total, shipping_fee_idr = p_shipping_fee_idr, additional_fee_idr = p_additional_fee_idr
    where id = p_order_id returning * into v_order;
  for v_item in select value from jsonb_array_elements(p_items) loop
    select pv.* into v_variant from public.product_variants pv join public.products pr on pr.id = pv.product_id
      where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    select pr.* into v_product from public.products pr where pr.id = v_variant.product_id and pr.active;
    insert into public.order_items(order_id, variant_id, product_name, variant_name, quantity, unit_price_idr)
      values(p_order_id, v_variant.id, v_product.name, v_variant.name, (v_item->>'quantity')::int, v_variant.price_idr);
  end loop;
  return v_order;
end;
$$;

revoke all on function public.update_admin_order(uuid, text, text, date, text, jsonb, bigint, bigint) from public, anon, authenticated;
grant execute on function public.update_admin_order(uuid, text, text, date, text, jsonb, bigint, bigint) to service_role;
