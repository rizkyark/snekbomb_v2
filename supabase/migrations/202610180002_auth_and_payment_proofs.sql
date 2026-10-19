-- Customer signup always creates a customer profile. Admin privileges are granted by an existing admin.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, role) values (new.id, case when lower(new.email) = 'rizkyark99@gmail.com' then 'admin' else 'customer' end)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Promote the known owner account if it has already been created in Supabase Auth.
insert into public.profiles(id, role)
select id, 'admin' from auth.users where lower(email) = 'rizkyark99@gmail.com'
on conflict (id) do update set role = 'admin';

drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create or replace function public.admin_set_user_role(p_email text, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_user_id uuid;
begin
  if not public.is_admin() then raise exception 'Tidak diizinkan'; end if;
  if p_role not in ('customer', 'admin') then raise exception 'Role tidak valid'; end if;
  select id into v_user_id from auth.users where lower(email) = lower(trim(p_email));
  if v_user_id is null then raise exception 'Akun belum terdaftar'; end if;
  insert into public.profiles(id, role) values (v_user_id, p_role)
    on conflict (id) do update set role = excluded.role;
end;
$$;
revoke all on function public.admin_set_user_role(text,text) from public, anon;
grant execute on function public.admin_set_user_role(text,text) to authenticated;

create or replace function public.record_payment_proof(p_order_id uuid, p_token_hash text, p_storage_path text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_proof_id uuid;
begin
  if not exists (
    select 1 from public.orders o
    where o.id = p_order_id and o.access_token_hash = p_token_hash
      and o.payment_status in ('unpaid', 'rejected') and o.payment_deadline > now()
  ) then raise exception 'Pesanan tidak menerima bukti pembayaran'; end if;
  insert into public.payment_proofs(order_id, storage_path)
    values (p_order_id, p_storage_path) returning id into v_proof_id;
  update public.orders set payment_status = 'proof_submitted' where id = p_order_id;
  return v_proof_id;
end;
$$;
revoke all on function public.record_payment_proof(uuid,text,text) from public, anon, authenticated;
grant execute on function public.record_payment_proof(uuid,text,text) to service_role;

-- Only an authenticated admin can view private proof objects. Guest uploads are proxied by the server.
drop policy if exists "admins read payment proof objects" on storage.objects;
create policy "admins read payment proof objects" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin());
