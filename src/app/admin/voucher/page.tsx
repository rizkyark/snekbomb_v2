import { AdminShell } from "@/components/admin-shell";
import { AdminVoucherManager } from "@/components/admin-voucher-manager";
import { requireAdminPage } from "@/lib/require-admin-page";

export const dynamic = "force-dynamic";

export default async function AdminVouchersPage() {
  const { db, user } = await requireAdminPage();
  const { data, error } = await db.from("vouchers").select("id,code,discount_type,expires_at,redeemed_at,redeemed_order_id,created_at").order("created_at", { ascending: false }).limit(100);
  const orderIds = (data ?? []).flatMap((voucher: any) => voucher.redeemed_order_id ? [voucher.redeemed_order_id] : []);
  const { data: orders } = orderIds.length ? await db.from("orders").select("id,order_number").in("id", orderIds) : { data: [] };
  const orderNumbers = Object.fromEntries((orders ?? []).map((order: any) => [order.id, order.order_number]));
  const vouchers = (data ?? []).map((voucher: any) => ({ ...voucher, order_number: orderNumbers[voucher.redeemed_order_id] ?? null }));
  return <AdminShell active="vouchers" email={user.email}><section className="mx-auto mt-7 max-w-6xl rounded-2xl bg-white p-5 shadow-soft sm:p-6"><p className="text-xs font-bold uppercase tracking-widest text-jam">Promosi</p><h2 className="display mt-1 text-2xl font-bold">Kode voucher</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-cocoa/65">Setiap kode hanya dapat digunakan satu kali dan langsung terpakai saat pesanan berhasil dibuat. Voucher gratis item membutuhkan minimal dua unit produk.</p>{error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">Data voucher belum tersedia. Jalankan migration voucher di Supabase.</p> : <AdminVoucherManager initialVouchers={vouchers}/>}</section></AdminShell>;
}
