import { AdminShell } from "@/components/admin-shell";
import { AdminProductManager } from "@/components/admin-product-manager";
import { requireAdminPage } from "@/lib/require-admin-page";
import { createSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const { user } = await requireAdminPage();
  let productRows: any[] = [];
  let categoryRows: any[] = [];
  let loadError = false;
  try {
    // HPP is intentionally not selectable through the ordinary authenticated client.
    const adminDb = createSupabaseAdmin();
    const [productsResult, categoriesResult] = await Promise.all([
      adminDb.from("products").select("id,name,slug,description,meta_title,meta_description,category_id,category:categories(name),active,sort_order,variants:product_variants(id,name,sku,price_idr,cost_idr,unit_label,image_path,active,sort_order)").order("sort_order"),
      adminDb.from("categories").select("id,name").eq("active", true).order("sort_order"),
    ]);
    if (productsResult.error || categoriesResult.error) throw new Error("Catalog query failed");
    productRows = productsResult.data ?? [];
    categoryRows = categoriesResult.data ?? [];
  } catch {
    loadError = true;
  }
  const products = (productRows ?? []).map((product: any) => ({
    ...product,
    category_name: product.category?.name ?? "Snek Bomb",
    variants: (product.variants ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order),
  }));
  return <AdminShell active="products" email={user.email}><section className="mx-auto mt-7 max-w-6xl rounded-2xl bg-white p-4 shadow-soft sm:p-6"><p className="text-xs font-bold uppercase tracking-widest text-jam">Katalog toko</p><h2 className="display mt-1 text-2xl font-bold">Kelola produk</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-cocoa/65">Atur informasi, varian, harga jual, HPP, foto, dan metadata SEO. HPP dipakai untuk menghitung omzet bersih. Produk atau varian nonaktif tidak tampil di toko dan tidak bisa dipesan.</p>{loadError ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">Katalog belum berhasil dimuat. Pastikan migration <code>202611300001_product_seo_fields.sql</code> sudah dijalankan di Supabase dan service role key tersedia di environment server.</p> : <AdminProductManager initialProducts={products} categories={categoryRows}/>}</section></AdminShell>;
}
