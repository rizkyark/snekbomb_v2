-- Allow customers to place orders before fulfillment methods and daily capacity are configured.
-- Fulfillment is intentionally NULL until the admin confirms it with the customer.
alter table public.orders alter column fulfillment drop not null;
alter table public.orders drop constraint if exists orders_check;
alter table public.orders drop constraint if exists orders_fulfillment_address_check;
alter table public.orders add constraint orders_fulfillment_address_check check (
  fulfillment is null
  or (fulfillment = 'delivery' and delivery_address is not null and length(trim(delivery_address)) > 0)
  or fulfillment = 'pickup'
);

create or replace function public.create_guest_order(
  p_order_number text, p_access_token_hash text, p_customer_name text, p_whatsapp text,
  p_fulfillment public.fulfillment_method, p_delivery_address text, p_order_notes text,
  p_preorder_date date, p_items jsonb
) returns public.orders language plpgsql security definer set search_path = '' as $$
declare v_order public.orders; v_item jsonb; v_variant public.product_variants; v_product public.products;
  v_total bigint := 0; v_min_lead int; v_deadline_hours int;
begin
  if length(trim(p_customer_name)) not between 2 and 100 or length(p_whatsapp) not between 8 and 20 then raise exception 'Data pemesan tidak valid'; end if;
  if p_fulfillment = 'delivery' and coalesce(length(trim(p_delivery_address)), 0) < 8 then raise exception 'Alamat pengiriman wajib diisi'; end if;
  if coalesce(jsonb_typeof(p_items),'') <> 'array' then raise exception 'Daftar produk tidak valid'; end if;
  if jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then raise exception 'Daftar produk tidak valid'; end if;
  select min_lead_days, payment_deadline_hours into v_min_lead, v_deadline_hours
    from public.store_settings where id = true;
  if p_preorder_date < (now() at time zone 'Asia/Jakarta')::date + v_min_lead then raise exception 'Tanggal pre-order terlalu dekat'; end if;
  for v_item in select value from jsonb_array_elements(p_items) loop
    if (v_item->>'quantity')::int not between 1 and 50 then raise exception 'Jumlah produk tidak valid'; end if;
    select pv.* into v_variant from public.product_variants pv
      join public.products pr on pr.id = pv.product_id
      where pv.id = (v_item->>'variant_id')::uuid and pv.active and pr.active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    v_total := v_total + v_variant.price_idr * (v_item->>'quantity')::int;
  end loop;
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
