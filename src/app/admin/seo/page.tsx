import { AdminSeoManager } from "@/components/admin-seo-manager";
import { AdminShell } from "@/components/admin-shell";
import { requireAdminPage } from "@/lib/require-admin-page";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { defaultSiteSeo } from "@/lib/site-seo";

export const dynamic = "force-dynamic";

export default async function AdminSeoPage() {
  const { user } = await requireAdminPage();
  let settings = defaultSiteSeo;
  let readError = false;
  try {
    const { data, error } = await createSupabaseAdmin().from("site_seo_settings").select("site_name,home_title,home_description,social_image_path,social_image_alt").eq("id", true).maybeSingle();
    if (error) throw error;
    if (data) settings = { ...defaultSiteSeo, ...data };
  } catch {
    readError = true;
  }
  return <AdminShell active="seo" email={user.email}><section className="mx-auto mt-7 max-w-5xl rounded-2xl bg-white p-5 shadow-soft sm:p-7"><p className="text-xs font-bold uppercase tracking-widest text-jam">Optimasi pencarian</p><h2 className="display mt-1 text-2xl font-bold">SEO situs</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-cocoa/65">Atur metadata beranda dan tampilan saat situs dibagikan. Setiap produk memiliki judul dan deskripsi SEO sendiri di menu Produk.</p>{readError && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">Tabel SEO belum tersedia. Jalankan migration <code>202611300002_site_seo_settings.sql</code> di Supabase sebelum menyimpan.</p>}<AdminSeoManager initialSettings={settings}/></section></AdminShell>;
}
