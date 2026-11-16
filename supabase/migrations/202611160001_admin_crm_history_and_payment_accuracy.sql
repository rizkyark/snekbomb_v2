-- Distinguish verified money from the fulfillment-completed shortcut.
alter table public.orders
  add column if not exists payment_recorded boolean not null default false;

-- Preserve historical paid orders except completed orders with no reviewed proof,
-- which may have been auto-marked paid by fulfillment completion.
update public.orders o
set payment_recorded = (
  o.payment_status = 'paid'
  and not (
    o.fulfillment_status = 'completed'
    and not exists (
      select 1 from public.payment_proofs pp
      where pp.order_id = o.id and pp.reviewed_at is not null
    )
  )
);

comment on column public.orders.payment_recorded is
  'True only when an admin records/validates received payment; fulfillment completion alone does not count as revenue.';

create table if not exists public.order_activity (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_key text not null check (event_key in ('created', 'payment_status_changed', 'fulfillment_status_changed', 'delivery_date_changed', 'order_edited')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists order_activity_order_created_idx
  on public.order_activity(order_id, created_at desc);
create index if not exists orders_mode_phone_created_idx
  on public.orders(operating_mode, whatsapp, created_at desc);

alter table public.order_activity enable row level security;
drop policy if exists "admins read order activity" on public.order_activity;
create policy "admins read order activity" on public.order_activity
  for select to authenticated using (public.is_admin());
revoke all on public.order_activity from public, anon, authenticated;
grant select on public.order_activity to authenticated;
grant all on public.order_activity to service_role;

create or replace function public.capture_order_activity()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    insert into public.order_activity(order_id, actor_user_id, event_key, details)
    values (new.id, v_actor, 'created', jsonb_build_object('preorder_date', new.preorder_date));
    return new;
  end if;

  if old.payment_status is distinct from new.payment_status then
    insert into public.order_activity(order_id, actor_user_id, event_key, details)
    values (new.id, v_actor, 'payment_status_changed', jsonb_build_object('from', old.payment_status, 'to', new.payment_status, 'payment_recorded', new.payment_recorded));
  end if;
  if old.fulfillment_status is distinct from new.fulfillment_status then
    insert into public.order_activity(order_id, actor_user_id, event_key, details)
    values (new.id, v_actor, 'fulfillment_status_changed', jsonb_build_object('from', old.fulfillment_status, 'to', new.fulfillment_status));
  end if;
  if old.preorder_date is distinct from new.preorder_date then
    insert into public.order_activity(order_id, actor_user_id, event_key, details)
    values (new.id, v_actor, 'delivery_date_changed', jsonb_build_object('from', old.preorder_date, 'to', new.preorder_date));
  end if;
  if old.customer_name is distinct from new.customer_name
    or old.whatsapp is distinct from new.whatsapp
    or old.order_notes is distinct from new.order_notes
    or old.subtotal_idr is distinct from new.subtotal_idr
    or old.shipping_fee_idr is distinct from new.shipping_fee_idr
    or old.additional_fee_idr is distinct from new.additional_fee_idr then
    insert into public.order_activity(order_id, actor_user_id, event_key, details)
    values (new.id, v_actor, 'order_edited', jsonb_build_object('total_idr', new.subtotal_idr));
  end if;
  return new;
end;
$$;

revoke all on function public.capture_order_activity() from public, anon, authenticated;
drop trigger if exists orders_capture_activity on public.orders;
create trigger orders_capture_activity
after insert or update on public.orders
for each row execute function public.capture_order_activity();

create or replace function public.admin_customer_summary(
  p_mode text,
  p_search text default '',
  p_limit int default 25,
  p_offset int default 0
)
returns table (
  customer_name text,
  whatsapp text,
  last_order_at timestamptz,
  total_orders bigint,
  recorded_paid_orders bigint,
  recorded_revenue bigint,
  last_order_number text,
  last_payment_status public.payment_status,
  last_fulfillment_status public.fulfillment_status
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Akses admin diperlukan'; end if;
  if p_mode is null or p_mode not in ('dev','production') then raise exception 'Mode tidak valid'; end if;
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then raise exception 'Batas hasil tidak valid'; end if;

  return query
  select
    (array_agg(o.customer_name order by o.created_at desc))[1],
    o.whatsapp,
    max(o.created_at),
    count(*)::bigint,
    count(*) filter (where o.payment_recorded)::bigint,
    coalesce(sum(o.subtotal_idr) filter (where o.payment_recorded), 0)::bigint,
    (array_agg(o.order_number order by o.created_at desc))[1],
    (array_agg(o.payment_status order by o.created_at desc))[1],
    (array_agg(o.fulfillment_status order by o.created_at desc))[1]
  from public.orders o
  where o.operating_mode = p_mode
    and (
      coalesce(trim(p_search), '') = ''
      or o.customer_name ilike '%' || trim(p_search) || '%'
      or o.whatsapp ilike '%' || trim(p_search) || '%'
    )
  group by o.whatsapp
  order by max(o.created_at) desc
  limit p_limit offset p_offset;
end;
$$;
revoke all on function public.admin_customer_summary(text, text, int, int) from public, anon;
grant execute on function public.admin_customer_summary(text, text, int, int) to authenticated;

-- Sales include only recorded payments, not orders auto-marked paid when completed.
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
    'orders_paid', count(*) filter (where o.payment_status = 'paid' and o.payment_recorded),
    'orders_unpaid', count(*) filter (where o.payment_status in ('unpaid', 'rejected', 'expired')),
    'orders_paid_unrecorded', count(*) filter (where o.payment_status = 'paid' and not o.payment_recorded),
    'proofs_to_review', count(*) filter (where o.payment_status = 'proof_submitted'),
    'revenue_paid', coalesce(sum(o.subtotal_idr) filter (where o.payment_status = 'paid' and o.payment_recorded), 0),
    'product_cost_paid', coalesce((
      select sum(oi.quantity * oi.unit_cost_idr)
      from public.order_items oi join public.orders op on op.id = oi.order_id
      where op.operating_mode = p_mode and op.payment_status = 'paid' and op.payment_recorded
        and (op.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
    ), 0),
    'net_revenue_paid', coalesce((
      select sum(oi.line_total_idr - oi.quantity * oi.unit_cost_idr)
      from public.order_items oi join public.orders op on op.id = oi.order_id
      where op.operating_mode = p_mode and op.payment_status = 'paid' and op.payment_recorded
        and (op.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
    ), 0),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', d.day,
        'revenue', coalesce(x.revenue, 0),
        'net_revenue', coalesce(x.net_revenue, 0),
        'orders', coalesce(x.orders, 0)
      ) order by d.day)
      from (select (v_today - 29 + seq.n)::date as day from generate_series(0, 29) as seq(n)) d
      left join lateral (
        select
          sum(o2.subtotal_idr) filter (where o2.payment_status = 'paid' and o2.payment_recorded) as revenue,
          sum(items.net_revenue) filter (where o2.payment_status = 'paid' and o2.payment_recorded) as net_revenue,
          count(*) filter (where o2.payment_status = 'paid' and o2.payment_recorded) as orders
        from public.orders o2
        left join lateral (
          select sum(oi.line_total_idr - oi.quantity * oi.unit_cost_idr) as net_revenue
          from public.order_items oi where oi.order_id = o2.id
        ) items on true
        where o2.operating_mode = p_mode and (o2.created_at at time zone 'Asia/Jakarta')::date = d.day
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
        from public.order_items oi join public.orders op on op.id = oi.order_id
        where op.operating_mode = p_mode and op.payment_status = 'paid' and op.payment_recorded
          and (op.created_at at time zone 'Asia/Jakarta')::date between v_today - 29 and v_today
        group by oi.product_name, oi.variant_name
        order by quantity desc limit 5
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
