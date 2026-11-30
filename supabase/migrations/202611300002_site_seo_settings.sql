create table if not exists public.site_seo_settings (
  id boolean primary key default true check (id),
  site_name text not null default 'Snek Bomb',
  home_title text not null default 'Snek Bomb — Baked with love',
  home_description text not null default 'Kue dan roti rumahan Snek Bomb, dibuat segar dalam batch kecil dengan bahan pilihan dan banyak cinta.',
  social_image_path text not null default '/images/logo/logo.jpeg',
  social_image_alt text not null default 'Logo Snek Bomb',
  updated_at timestamptz not null default now(),
  constraint site_seo_name_length check (char_length(site_name) between 1 and 80),
  constraint site_seo_title_length check (char_length(home_title) between 1 and 70),
  constraint site_seo_description_length check (char_length(home_description) between 1 and 170),
  constraint site_seo_image_length check (char_length(social_image_path) <= 500)
);

alter table public.site_seo_settings
  add column if not exists social_image_alt text not null default 'Logo Snek Bomb';

insert into public.site_seo_settings(id) values (true) on conflict (id) do nothing;

alter table public.site_seo_settings enable row level security;
revoke all on public.site_seo_settings from anon, authenticated;
grant select on public.site_seo_settings to anon, authenticated;
grant all on public.site_seo_settings to service_role;

drop policy if exists "public reads site seo" on public.site_seo_settings;
create policy "public reads site seo" on public.site_seo_settings
  for select to anon, authenticated using (id = true);
