-- Limit admin sales metrics and charts to the most recent 30 Jakarta dates.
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
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'revenue', coalesce(x.revenue, 0), 'orders', coalesce(x.orders, 0)) order by d.day)
      from (
        select (v_today - 29 + seq.n)::date as day
        from generate_series(0, 29) as seq(n)
      ) d
      left join lateral (
        select
          sum(o2.subtotal_idr) filter (where o2.payment_status = 'paid') as revenue,
          count(*) filter (where o2.payment_status = 'paid') as orders
        from public.orders o2
        where o2.operating_mode = p_mode
          and (o2.created_at at time zone 'Asia/Jakarta')::date = d.day
      ) x on true
    ), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(jsonb_build_object('product_name', p.product_name, 'variant_name', p.variant_name, 'quantity', p.quantity, 'revenue', p.revenue) order by p.quantity desc)
      from (
        select oi.product_name, oi.variant_name, sum(oi.quantity)::bigint as quantity, sum(oi.line_total_idr)::bigint as revenue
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
