import { requireAdminPage } from "@/lib/require-admin-page";
import { AdminShell } from "@/components/admin-shell";
import { AdminCreateOrderForm } from "@/components/admin-create-order-form";
import { getJakartaToday } from "@/lib/preorder-schedule";

export const dynamic = "force-dynamic";

export default async function CreateAdminOrderPage() {
  const { db, user } = await requireAdminPage();
  const [{ data: settings }, { data: catalog }, { data: voucherRows }] = await Promise.all([
    db.from("store_settings").select("operating_mode").eq("id", true).single(),
    db.from("products").select("id,name,variants:product_variants(id,name,price_idr,active)").eq("active", true).eq("variants.active", true).order("sort_order"),
    db.from("vouchers").select("code,discount_type,expires_at").is("redeemed_at", null).order("created_at", { ascending: false }).limit(100),
  ]);
  const products = (catalog ?? []).map((product: any) => ({ id: product.id, name: product.name, variants: (product.variants ?? []).map((variant: any) => ({ id: variant.id, name: variant.name, price_idr: Number(variant.price_idr) })) })).filter((product: any) => product.variants.length > 0);
  const mode = settings?.operating_mode === "production" ? "production" : "dev";
  const vouchers = (voucherRows ?? []).filter((voucher: any) => !voucher.expires_at || new Date(voucher.expires_at).getTime() > Date.now()).map((voucher: any) => ({ code: voucher.code, discount_type: voucher.discount_type }));
  return <AdminShell active="create" email={user.email}><section className="mx-auto mt-7 max-w-6xl rounded-2xl bg-white p-5 shadow-soft"><p className="text-xs font-bold uppercase tracking-widest text-jam">Pesanan khusus · {mode === "dev" ? "Development" : "Production"}</p><h2 className="mt-1 text-xl font-extrabold">Buat pesanan untuk customer</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-cocoa/60">Masukkan rincian pesanan teman atau kolega. Setelah dibuat, bagikan pesan WhatsApp berisi detail order dan link privat agar customer dapat mengunggah bukti transfer.</p><AdminCreateOrderForm products={products} vouchers={vouchers} mode={mode} todayDate={getJakartaToday()}/></section></AdminShell>;
}
