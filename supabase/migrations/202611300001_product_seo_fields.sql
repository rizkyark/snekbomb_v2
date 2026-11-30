alter table public.products
  add column if not exists meta_title text not null default '',
  add column if not exists meta_description text not null default '';

do $$ begin
  alter table public.products
    add constraint products_meta_title_length check (char_length(meta_title) <= 70);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.products
    add constraint products_meta_description_length check (char_length(meta_description) <= 170);
exception when duplicate_object then null; end $$;
