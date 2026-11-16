alter table public.orders
  add column if not exists discount_idr bigint not null default 0,
  add column if not exists voucher_code text;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.orders'::regclass and conname = 'orders_discount_nonnegative') then
    alter table public.orders add constraint orders_discount_nonnegative check (discount_idr >= 0);
  end if;
end $$;

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and length(code) between 8 and 32),
  discount_type text not null check (discount_type in ('percent_15', 'percent_20', 'cheapest_free')),
  expires_at timestamptz,
  redeemed_at timestamptz,
  redeemed_order_id uuid references public.orders(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists vouchers_available_idx on public.vouchers(expires_at, created_at desc) where redeemed_at is null;
alter table public.vouchers enable row level security;
drop policy if exists "admins read vouchers" on public.vouchers;
create policy "admins read vouchers" on public.vouchers for select to authenticated using (public.is_admin());
revoke all on public.vouchers from public, anon, authenticated;
grant select on public.vouchers to authenticated;
grant all on public.vouchers to service_role;

create or replace function public.calculate_voucher_discount(
  p_voucher_code text,
  p_items jsonb,
  p_order_id uuid default null,
  p_lock_voucher boolean default true
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(coalesce(p_voucher_code, '')));
  v_voucher public.vouchers;
  v_item jsonb;
  v_price bigint;
  v_product_subtotal bigint := 0;
  v_units int := 0;
  v_lowest_price bigint;
  v_discount bigint := 0;
begin
  if coalesce(jsonb_typeof(p_items), '') <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'Daftar produk tidak valid';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce((v_item->>'quantity')::int, 0) not between 1 and 50 then raise exception 'Jumlah produk tidak valid'; end if;
    select pv.price_idr into v_price
    from public.product_variants pv join public.products pr on pr.id = pv.product_id
    where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    v_product_subtotal := v_product_subtotal + v_price * (v_item->>'quantity')::int;
    v_units := v_units + (v_item->>'quantity')::int;
    v_lowest_price := least(coalesce(v_lowest_price, v_price), v_price);
  end loop;

  if v_code = '' then
    return jsonb_build_object('code', null, 'discount_type', null, 'discount_idr', 0, 'product_subtotal_idr', v_product_subtotal);
  end if;

  if p_lock_voucher then
    select * into v_voucher from public.vouchers where code = v_code for update;
  else
    select * into v_voucher from public.vouchers where code = v_code;
  end if;
  if not found then raise exception 'Kode voucher tidak ditemukan'; end if;
  if v_voucher.redeemed_at is not null and v_voucher.redeemed_order_id is distinct from p_order_id then
    raise exception 'Kode voucher sudah digunakan';
  end if;
  if v_voucher.expires_at is not null and v_voucher.expires_at <= now()
    and v_voucher.redeemed_order_id is distinct from p_order_id then
    raise exception 'Kode voucher sudah kedaluwarsa';
  end if;

  case v_voucher.discount_type
    when 'percent_15' then v_discount := round(v_product_subtotal * 0.15)::bigint;
    when 'percent_20' then v_discount := round(v_product_subtotal * 0.20)::bigint;
    when 'cheapest_free' then
      if v_units < 2 then raise exception 'Voucher gratis item berlaku untuk pembelian minimal 2 item'; end if;
      v_discount := coalesce(v_lowest_price, 0);
  end case;

  return jsonb_build_object('id', v_voucher.id, 'code', v_voucher.code, 'discount_type', v_voucher.discount_type,
    'discount_idr', v_discount, 'product_subtotal_idr', v_product_subtotal);
end;
$$;
revoke all on function public.calculate_voucher_discount(text, jsonb, uuid, boolean) from public, anon, authenticated;
grant execute on function public.calculate_voucher_discount(text, jsonb, uuid, boolean) to service_role;

create or replace function public.preview_voucher(p_voucher_code text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  return public.calculate_voucher_discount(p_voucher_code, p_items, null, false);
end;
$$;
revoke all on function public.preview_voucher(text, jsonb) from public, anon, authenticated;
grant execute on function public.preview_voucher(text, jsonb) to service_role;

create or replace function public.create_guest_order_with_voucher(
  p_order_number text, p_access_token_hash text, p_customer_name text, p_whatsapp text,
  p_fulfillment public.fulfillment_method, p_delivery_address text, p_order_notes text,
  p_preorder_date date, p_items jsonb, p_voucher_code text
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_voucher jsonb;
  v_discount bigint;
  v_code text;
begin
  v_voucher := public.calculate_voucher_discount(p_voucher_code, p_items, null, true);
  v_discount := coalesce((v_voucher->>'discount_idr')::bigint, 0);
  v_code := nullif(v_voucher->>'code', '');
  select * into v_order from public.create_guest_order(p_order_number, p_access_token_hash, p_customer_name, p_whatsapp,
    p_fulfillment, p_delivery_address, p_order_notes, p_preorder_date, p_items);
  update public.orders set subtotal_idr = subtotal_idr - v_discount, discount_idr = v_discount, voucher_code = v_code
    where id = v_order.id returning * into v_order;
  if v_code is not null then
    update public.vouchers set redeemed_at = now(), redeemed_order_id = v_order.id where id = (v_voucher->>'id')::uuid;
  end if;
  return v_order;
end;
$$;
revoke all on function public.create_guest_order_with_voucher(text, text, text, text, public.fulfillment_method, text, text, date, jsonb, text) from public, anon, authenticated;
grant execute on function public.create_guest_order_with_voucher(text, text, text, text, public.fulfillment_method, text, text, date, jsonb, text) to service_role;

create or replace function public.create_admin_order_with_voucher(
  p_request_id uuid, p_order_number text, p_access_token_hash text, p_customer_name text, p_whatsapp text,
  p_preorder_date date, p_order_notes text, p_items jsonb, p_shipping_fee_idr bigint,
  p_additional_fee_idr bigint, p_voucher_code text
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_voucher jsonb;
  v_discount bigint;
  v_code text;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select * into v_order from public.orders where admin_request_id = p_request_id;
  if found then return v_order; end if;

  v_voucher := public.calculate_voucher_discount(p_voucher_code, p_items, null, true);
  v_discount := coalesce((v_voucher->>'discount_idr')::bigint, 0);
  v_code := nullif(v_voucher->>'code', '');
  select * into v_order from public.create_admin_order(p_request_id, p_order_number, p_access_token_hash, p_customer_name,
    p_whatsapp, p_preorder_date, p_order_notes, p_items, p_shipping_fee_idr, p_additional_fee_idr);
  update public.orders set subtotal_idr = subtotal_idr - v_discount, discount_idr = v_discount, voucher_code = v_code
    where id = v_order.id returning * into v_order;
  if v_code is not null then
    update public.vouchers set redeemed_at = now(), redeemed_order_id = v_order.id where id = (v_voucher->>'id')::uuid;
  end if;
  return v_order;
end;
$$;
revoke all on function public.create_admin_order_with_voucher(uuid, text, text, text, text, date, text, jsonb, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.create_admin_order_with_voucher(uuid, text, text, text, text, date, text, jsonb, bigint, bigint, text) to service_role;

create or replace function public.update_admin_order_with_voucher(
  p_order_id uuid, p_customer_name text, p_whatsapp text, p_preorder_date date, p_order_notes text,
  p_items jsonb, p_shipping_fee_idr bigint, p_additional_fee_idr bigint
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.orders;
  v_order public.orders;
  v_voucher jsonb;
  v_discount bigint;
begin
  select * into v_old from public.orders where id = p_order_id for update;
  if not found or v_old.order_source <> 'admin' then raise exception 'Pesanan khusus tidak ditemukan'; end if;
  v_voucher := public.calculate_voucher_discount(v_old.voucher_code, p_items, p_order_id, true);
  v_discount := coalesce((v_voucher->>'discount_idr')::bigint, 0);
  select * into v_order from public.update_admin_order(p_order_id, p_customer_name, p_whatsapp, p_preorder_date,
    p_order_notes, p_items, p_shipping_fee_idr, p_additional_fee_idr);
  update public.orders set subtotal_idr = subtotal_idr - v_discount, discount_idr = v_discount
    where id = v_order.id returning * into v_order;
  return v_order;
end;
$$;
revoke all on function public.update_admin_order_with_voucher(uuid, text, text, date, text, jsonb, bigint, bigint) from public, anon, authenticated;
grant execute on function public.update_admin_order_with_voucher(uuid, text, text, date, text, jsonb, bigint, bigint) to service_role;

-- Keep the existing sales aggregation and subtract vouchers from net sales.
alter function public.admin_sales_summary(text) rename to admin_sales_summary_before_vouchers;
revoke all on function public.admin_sales_summary_before_vouchers(text) from public, anon, authenticated;

create or replace function public.admin_sales_summary(p_mode text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_summary jsonb;
  v_daily jsonb;
  v_products jsonb := '[]'::jsonb;
  v_product jsonb;
  v_product_discount bigint;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.is_admin() then raise exception 'Akses admin diperlukan'; end if;
  if p_mode is null or p_mode not in ('dev','production') then raise exception 'Mode tidak valid'; end if;
  v_summary := public.admin_sales_summary_before_vouchers(p_mode);
  v_summary := jsonb_set(v_summary, '{net_revenue_paid}', to_jsonb(
    coalesce((v_summary->>'net_revenue_paid')::numeric, 0) - coalesce((
      select sum(o.discount_idr) from public.orders o
      where o.operating_mode = p_mode and o.payment_status = 'paid' and o.payment_recorded
        and (o.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
    ), 0)
  ));

  select coalesce(jsonb_agg(
    jsonb_set(day.value, '{net_revenue}', to_jsonb(
      coalesce((day.value->>'net_revenue')::numeric, 0) - coalesce(discounts.amount, 0)
    )) order by day.value->>'date'
  ), '[]'::jsonb)
  into v_daily
  from jsonb_array_elements(coalesce(v_summary->'daily', '[]'::jsonb)) as day(value)
  left join lateral (
    select sum(o.discount_idr) as amount from public.orders o
    where o.operating_mode = p_mode and o.payment_status = 'paid' and o.payment_recorded
      and (o.created_at at time zone 'Asia/Jakarta')::date = (day.value->>'date')::date
  ) discounts on true;
  v_summary := jsonb_set(v_summary, '{daily}', v_daily);

  for v_product in select value from jsonb_array_elements(coalesce(v_summary->'top_products', '[]'::jsonb)) loop
    select coalesce(sum(round(o.discount_idr::numeric * oi.line_total_idr / nullif(item_totals.amount, 0))), 0)::bigint
      into v_product_discount
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    cross join lateral (select sum(oi2.line_total_idr) as amount from public.order_items oi2 where oi2.order_id = oi.order_id) item_totals
    where o.operating_mode = p_mode and o.payment_status = 'paid' and o.payment_recorded
      and (o.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
      and oi.product_name = v_product->>'product_name'
      and oi.variant_name = v_product->>'variant_name';
    v_products := v_products || jsonb_build_array(jsonb_set(v_product, '{net_revenue}', to_jsonb(
      coalesce((v_product->>'net_revenue')::numeric, 0) - v_product_discount
    )));
  end loop;
  return jsonb_set(v_summary, '{top_products}', v_products);
end;
$$;
revoke all on function public.admin_sales_summary(text) from public, anon;
grant execute on function public.admin_sales_summary(text) to authenticated;
