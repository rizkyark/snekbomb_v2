alter table public.product_variants
  add column if not exists image_path text;

insert into public.categories(name, slug, sort_order, active)
values ('Bread', 'bread', 3, true)
on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order, active = true;

insert into public.products(category_id, name, slug, description, active, sort_order)
select c.id, 'Salt Bread', 'salt-bread', 'Salt bread dengan tiga pilihan rasa.', true, 4
from public.categories c where c.slug = 'bread'
on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name,
  description = excluded.description, active = true, sort_order = excluded.sort_order, updated_at = now();

insert into public.product_variants(product_id, name, sku, price_idr, unit_label, active, sort_order, image_path)
select p.id, v.name, v.sku, v.price_idr, 'pcs', true, v.sort_order, v.image_path
from (values
  ('Original', 'SB-ORIGINAL', 18000::bigint, 1, '/images/products/sb-ori.jpeg'),
  ('Choco Pistachio Kunafa', 'SB-CHOCO-PISTACHIO-KUNAFA', 30000::bigint, 2, '/images/products/sb-choco.jpeg'),
  ('Beef Cheese Mentai', 'SB-BEEF-CHEESE-MENTAI', 28000::bigint, 3, '/images/products/sb-mentai.jpeg')
) as v(name, sku, price_idr, sort_order, image_path)
join public.products p on p.slug = 'salt-bread'
on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name,
  price_idr = excluded.price_idr, unit_label = excluded.unit_label, active = true,
  sort_order = excluded.sort_order, image_path = excluded.image_path;
