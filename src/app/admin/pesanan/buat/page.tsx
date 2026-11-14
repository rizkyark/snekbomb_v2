import { requireAdminPage } from "@/lib/require-admin-page";
import { AdminShell } from "@/components/admin-shell";
import { AdminCreateOrderForm } from "@/components/admin-create-order-form";
import { getMinimumAdminOrderDate } from "@/lib/preorder-schedule";

export const dynamic = "force-dynamic";

export default async function CreateAdminOrderPage() {
  const { db, user } = await requireAdminPage();
  const [{ data: settings }, { data: catalog }] = await Promise.all([
    db.from("store_settings").select("operating_mode").eq("id", true).single(),
    db.from("products").select("id,name,variants:product_variants(id,name,price_idr,active)").eq("active", true).eq("variants.active", true).order("sort_order"),
  ]);
  const products = (catalog ?? []).map((product: any) => ({ id: product.id, name: product.name, variants: (product.variants ?? []).map((variant: any) => ({ id: variant.id, name: variant.name, price_idr: Number(variant.price_idr) })) })).filter((product: any) => product.variants.length > 0);
  const mode = settings?.operating_mode === "production" ? "production" : "dev";
  return <AdminShell active="create" email={user.email}><section className="mx-auto mt-7 max-w-6xl rounded-2xl bg-white p-5 shadow-soft"><p className="text-xs font-bold uppercase tracking-widest text-jam">Pesanan khusus · {mode === "dev" ? "Development" : "Production"}</p><h2 className="mt-1 text-xl font-extrabold">Buat pesanan untuk customer</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-cocoa/60">Masukkan rincian pesanan teman atau kolega. Setelah dibuat, bagikan pesan WhatsApp berisi detail order dan link privat agar customer dapat mengunggah bukti transfer.</p><AdminCreateOrderForm products={products} mode={mode} minimumDate={getMinimumAdminOrderDate()}/></section></AdminShell>;
}
