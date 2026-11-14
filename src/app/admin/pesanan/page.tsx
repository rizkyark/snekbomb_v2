import { requireAdminPage } from "@/lib/require-admin-page";
import { AdminShell } from "@/components/admin-shell";
import { AdminCrmOrders } from "@/components/admin-crm-orders";
import { getMinimumAdminOrderDate } from "@/lib/preorder-schedule";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const { db, user } = await requireAdminPage();
  const [{ data: settings }, { data: catalog }] = await Promise.all([
    db.from("store_settings").select("operating_mode").eq("id", true).single(),
    db.from("products").select("id,name,variants:product_variants(id,name,price_idr,active)").eq("active", true).eq("variants.active", true).order("sort_order"),
  ]);
  const mode = settings?.operating_mode === "production" ? "production" : "dev";
  const { data: orders } = await db.from("orders").select("*,order_items(*),payment_proofs(*)").eq("operating_mode", mode).order("created_at", { ascending: false }).limit(100);
  const products = (catalog ?? []).map((product: any) => ({ id: product.id, name: product.name, variants: (product.variants ?? []).map((variant: any) => ({ id: variant.id, name: variant.name, price_idr: Number(variant.price_idr) })) })).filter((product: any) => product.variants.length > 0);
  const proofPaths = (orders ?? []).flatMap((order: any) => (order.payment_proofs ?? []).map((proof: any) => proof.storage_path));
  const signedProofs: Record<string, string> = {};
  if (proofPaths.length) {
    const { data } = await db.storage.from("payment-proofs").createSignedUrls(proofPaths, 300);
    (data ?? []).forEach((item: any) => { if (item.path && item.signedUrl) signedProofs[item.path] = item.signedUrl; });
  }
  const initialFilter = ["unpaid", "proof_submitted", "paid", "rejected", "expired"].includes(status ?? "") ? status! : "all";
  return <AdminShell active="orders" email={user.email}><div className="mx-auto min-w-0 max-w-6xl"><div className="mt-7 rounded-2xl border border-cocoa/10 bg-white p-5 shadow-soft"><p className="text-xs font-bold uppercase tracking-widest text-jam">Mode {mode === "dev" ? "Development" : "Production"}</p><p className="mt-1 text-sm text-cocoa/60">CRM menampilkan pesanan dalam mode aktif. Pesanan mode lain tetap tersimpan terpisah.</p></div><AdminCrmOrders orders={orders ?? []} products={products} signedProofs={signedProofs} minimumDate={getMinimumAdminOrderDate()} initialFilter={initialFilter} /></div></AdminShell>;
}
