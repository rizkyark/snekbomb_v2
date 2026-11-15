-- Store internal unit costs and snapshot them on order items for stable historical margins.
alter table public.product_variants
  add column if not exists cost_idr bigint not null default 0;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.product_variants'::regclass
      and conname = 'product_variants_cost_nonnegative'
  ) then
    alter table public.product_variants
      add constraint product_variants_cost_nonnegative check (cost_idr >= 0);
  end if;
end $$;

update public.product_variants
set cost_idr = case sku
  when 'BCO-PERSONAL' then 20755
  when 'BCO-FULL' then 53063
  when 'BCK-PERSONAL' then 45000
  when 'BCK-FULL' then 105000
  when 'SC-BOX-2' then 16223
  when 'SB-ORIGINAL' then 12383
  when 'SB-CHOCO-PISTACHIO-KUNAFA' then 18891
  when 'SB-BEEF-CHEESE-MENTAI' then 16435
  else cost_idr
end
where sku in (
  'BCO-PERSONAL', 'BCO-FULL', 'BCK-PERSONAL', 'BCK-FULL', 'SC-BOX-2',
  'SB-ORIGINAL', 'SB-CHOCO-PISTACHIO-KUNAFA', 'SB-BEEF-CHEESE-MENTAI'
);

alter table public.order_items
  add column if not exists unit_cost_idr bigint not null default 0;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.order_items'::regclass
      and conname = 'order_items_unit_cost_nonnegative'
  ) then
    alter table public.order_items
      add constraint order_items_unit_cost_nonnegative check (unit_cost_idr >= 0);
  end if;
end $$;

-- Existing order items use the supplied modal schedule as their initial historical snapshot.
update public.order_items oi
set unit_cost_idr = pv.cost_idr
from public.product_variants pv
where pv.id = oi.variant_id;

create or replace function public.snapshot_order_item_cost()
returns trigger
language plpgsql security definer
set search_path = '' as $$
begin
  select pv.cost_idr into new.unit_cost_idr
  from public.product_variants pv
  where pv.id = new.variant_id;
  if not found then raise exception 'Varian produk tidak ditemukan'; end if;
  return new;
end;
$$;

revoke all on function public.snapshot_order_item_cost() from public, anon, authenticated;
drop trigger if exists order_items_snapshot_cost on public.order_items;
create trigger order_items_snapshot_cost
before insert or update of variant_id on public.order_items
for each row execute function public.snapshot_order_item_cost();

-- The catalog can read selling prices but never internal modal costs.
revoke select on public.product_variants from anon, authenticated;
grant select (id, product_id, name, sku, price_idr, unit_label, active, sort_order, image_path)
  on public.product_variants to anon, authenticated;

create or replace function public.admin_sales_summary(p_mode text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_result jsonb;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.is_admin() then raise exception 'Akses admin diperlukan'; end if;
  if p_mode is null or p_mode not in ('dev','production') then raise exception 'Mode tidak valid'; end if;

  select jsonb_build_object(
    'mode', p_mode,
    'orders_total', count(*),
    'orders_paid', count(*) filter (where o.payment_status = 'paid'),
    'orders_unpaid', count(*) filter (where o.payment_status = 'unpaid'),
    'proofs_to_review', count(*) filter (where o.payment_status = 'proof_submitted'),
    'revenue_paid', coalesce(sum(o.subtotal_idr) filter (where o.payment_status = 'paid'), 0),
    'product_cost_paid', coalesce((
      select sum(oi.quantity * oi.unit_cost_idr)
      from public.order_items oi join public.orders op on op.id = oi.order_id
      where op.operating_mode = p_mode and op.payment_status = 'paid'
        and (op.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
    ), 0),
    'net_revenue_paid', coalesce((
      select sum(oi.line_total_idr - oi.quantity * oi.unit_cost_idr)
      from public.order_items oi join public.orders op on op.id = oi.order_id
      where op.operating_mode = p_mode and op.payment_status = 'paid'
        and (op.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
    ), 0),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', d.day,
        'revenue', coalesce(x.revenue, 0),
        'net_revenue', coalesce(x.net_revenue, 0),
        'orders', coalesce(x.orders, 0)
      ) order by d.day)
      from (
        select (v_today - 29 + seq.n)::date as day
        from generate_series(0, 29) as seq(n)
      ) d
      left join lateral (
        select
          sum(o2.subtotal_idr) filter (where o2.payment_status = 'paid') as revenue,
          sum(items.net_revenue) filter (where o2.payment_status = 'paid') as net_revenue,
          count(*) filter (where o2.payment_status = 'paid') as orders
        from public.orders o2
        left join lateral (
          select sum(oi.line_total_idr - oi.quantity * oi.unit_cost_idr) as net_revenue
          from public.order_items oi where oi.order_id = o2.id
        ) items on true
        where o2.operating_mode = p_mode
          and (o2.created_at at time zone 'Asia/Jakarta')::date = d.day
      ) x on true
    ), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_name', p.product_name,
        'variant_name', p.variant_name,
        'quantity', p.quantity,
        'revenue', p.revenue,
        'cost', p.cost,
        'net_revenue', p.net_revenue
      ) order by p.quantity desc)
      from (
        select oi.product_name, oi.variant_name,
          sum(oi.quantity)::bigint as quantity,
          sum(oi.line_total_idr)::bigint as revenue,
          sum(oi.quantity * oi.unit_cost_idr)::bigint as cost,
          sum(oi.line_total_idr - oi.quantity * oi.unit_cost_idr)::bigint as net_revenue
        from public.order_items oi
        join public.orders op on op.id = oi.order_id
        where op.operating_mode = p_mode
          and op.payment_status = 'paid'
          and (op.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
        group by oi.product_name, oi.variant_name
        order by quantity desc
        limit 5
      ) p
    ), '[]'::jsonb)
  ) into v_result
  from public.orders o
  where o.operating_mode = p_mode
    and (o.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today;

  return v_result;
end;
$$;

revoke all on function public.admin_sales_summary(text) from public, anon;
grant execute on function public.admin_sales_summary(text) to authenticated;
