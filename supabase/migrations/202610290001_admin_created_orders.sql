alter table public.orders
  add column if not exists order_source text not null default 'customer',
  add column if not exists admin_request_id uuid;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_order_source_check'
  ) then
    alter table public.orders
      add constraint orders_order_source_check check (order_source in ('customer', 'admin'));
  end if;
end $$;

create unique index if not exists orders_admin_request_id_uidx
  on public.orders (admin_request_id)
  where admin_request_id is not null;

create or replace function public.create_admin_order(
  p_request_id uuid,
  p_order_number text,
  p_access_token_hash text,
  p_customer_name text,
  p_whatsapp text,
  p_preorder_date date,
  p_order_notes text,
  p_items jsonb
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
begin
  if p_request_id is null then raise exception 'Request pesanan tidak valid'; end if;

  -- Repeated submissions from the same form request return the first order.
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select * into v_order
    from public.orders
    where admin_request_id = p_request_id;
  if found then return v_order; end if;

  select * into v_order from public.create_guest_order(
    p_order_number,
    p_access_token_hash,
    p_customer_name,
    p_whatsapp,
    null,
    '',
    p_order_notes,
    p_preorder_date,
    p_items
  );

  update public.orders
    set order_source = 'admin', admin_request_id = p_request_id
    where id = v_order.id
    returning * into v_order;
  return v_order;
end;
$$;

revoke all on function public.create_admin_order(uuid, text, text, text, text, date, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_admin_order(uuid, text, text, text, text, date, text, jsonb) to service_role;
