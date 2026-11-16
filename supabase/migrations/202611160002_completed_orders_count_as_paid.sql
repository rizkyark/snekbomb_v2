-- Business rule: once admin marks an order completed, it is treated as paid
-- for CRM and sales reporting, including orders whose transfer proof arrived
-- through WhatsApp.
update public.orders
set payment_status = 'paid',
    payment_recorded = true
where fulfillment_status = 'completed'
  and (payment_status is distinct from 'paid'::public.payment_status or not payment_recorded);

create or replace function public.sync_completed_order_as_paid()
returns trigger
language plpgsql
set search_path = '' as $$
begin
  if new.fulfillment_status = 'completed' then
    new.payment_status := 'paid';
    new.payment_recorded := true;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_completed_order_as_paid() from public, anon, authenticated;
drop trigger if exists orders_completed_as_paid on public.orders;
create trigger orders_completed_as_paid
before insert or update of fulfillment_status, payment_status, payment_recorded on public.orders
for each row execute function public.sync_completed_order_as_paid();

comment on function public.sync_completed_order_as_paid() is
  'Treat completed orders as paid in the admin workflow and sales reporting.';
