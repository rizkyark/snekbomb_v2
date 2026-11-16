import { requireAdminPage } from "@/lib/require-admin-page";
import { AdminShell } from "@/components/admin-shell";
import { AdminCrmOrders } from "@/components/admin-crm-orders";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; fulfillment?: string; q?: string }> }) {
  const { status, fulfillment, q } = await searchParams;
  const { db, user } = await requireAdminPage();
  const [{ data: settings }, { data: catalog }] = await Promise.all([
    db.from("store_settings").select("operating_mode").eq("id", true).single(),
    db.from("products").select("id,name,variants:product_variants(id,name,price_idr,active)").eq("active", true).eq("variants.active", true).order("sort_order"),
  ]);
  const mode = settings?.operating_mode === "production" ? "production" : "dev";
  const { data: orders } = await db.from("orders").select("*,order_items(*),payment_proofs(*)").eq("operating_mode", mode).order("created_at", { ascending: false }).limit(100);
  const voucherCodes = Array.from(new Set((orders ?? []).map((order: any) => order.voucher_code).filter(Boolean)));
  const { data: voucherTypes } = voucherCodes.length ? await db.from("vouchers").select("code,discount_type").in("code", voucherCodes) : { data: [] };
  const voucherTypeByCode = Object.fromEntries((voucherTypes ?? []).map((voucher: any) => [voucher.code, voucher.discount_type]));
  const ordersWithVoucherType = (orders ?? []).map((order: any) => ({ ...order, voucher_discount_type: voucherTypeByCode[order.voucher_code] ?? null }));
  const orderIds = ordersWithVoucherType.map((order: any) => order.id);
  const { data: activities } = orderIds.length
    ? await db.from("order_activity").select("id,order_id,event_key,details,created_at,actor_user_id").in("order_id", orderIds).order("created_at", { ascending: false }).limit(300)
    : { data: [] };
  const activityByOrder: Record<string, any[]> = {};
  for (const activity of activities ?? []) {
    const events = activityByOrder[activity.order_id] ?? [];
    if (events.length < 2) events.push(activity);
    activityByOrder[activity.order_id] = events;
  }
  const products = (catalog ?? []).map((product: any) => ({ id: product.id, name: product.name, variants: (product.variants ?? []).map((variant: any) => ({ id: variant.id, name: variant.name, price_idr: Number(variant.price_idr) })) })).filter((product: any) => product.variants.length > 0);
  const proofPaths = ordersWithVoucherType.flatMap((order: any) => (order.payment_proofs ?? []).map((proof: any) => proof.storage_path));
  const signedProofs: Record<string, string> = {};
  if (proofPaths.length) {
    const { data } = await db.storage.from("payment-proofs").createSignedUrls(proofPaths, 300);
    (data ?? []).forEach((item: any) => { if (item.path && item.signedUrl) signedProofs[item.path] = item.signedUrl; });
  }
  const initialFilter = ["unpaid", "proof_submitted", "paid", "rejected", "expired"].includes(status ?? "") ? status! : "all";
  const initialFulfillmentFilter = ["received", "in_production", "ready", "completed", "cancelled"].includes(fulfillment ?? "") ? fulfillment! : "all";
  return <AdminShell active="orders" email={user.email}><div className="mx-auto min-w-0 max-w-6xl"><div className="mt-7 rounded-2xl border border-cocoa/10 bg-white p-5 shadow-soft"><p className="text-xs font-bold uppercase tracking-widest text-jam">Mode {mode === "dev" ? "Development" : "Production"}</p><p className="mt-1 text-sm text-cocoa/60">CRM menampilkan pesanan dalam mode aktif. Pesanan mode lain tetap tersimpan terpisah.</p></div><AdminCrmOrders orders={ordersWithVoucherType} products={products} signedProofs={signedProofs} activityByOrder={activityByOrder} initialQuery={(q ?? "").slice(0, 80)} initialFilter={initialFilter} initialFulfillmentFilter={initialFulfillmentFilter} /></div></AdminShell>;
}
