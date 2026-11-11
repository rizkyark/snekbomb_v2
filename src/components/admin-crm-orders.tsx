"use client";

import { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/format";
import { reviewPayment, updateFulfillment } from "@/app/admin/actions";
import { AdminOrderEditButton, AdminOrderShareButton } from "@/components/admin-order-actions";

const paymentLabels: Record<string, string> = { unpaid: "Menunggu pembayaran", proof_submitted: "Bukti perlu diperiksa", paid: "Lunas", rejected: "Bukti ditolak", expired: "Kedaluwarsa" };
const fulfillmentLabels: Record<string, string> = { received: "Diterima", in_production: "Dalam produksi", ready: "Siap", completed: "Selesai", cancelled: "Dibatalkan" };
const paymentTone: Record<string, string> = { unpaid: "bg-amber-100 text-amber-900", proof_submitted: "bg-blue-100 text-blue-900", paid: "bg-green-100 text-green-900", rejected: "bg-red-100 text-red-900", expired: "bg-cocoa/10 text-cocoa/70" };

type CatalogProduct = { id: string; name: string; variants: { id: string; name: string; price_idr: number }[] };

export function AdminCrmOrders({ orders, products, signedProofs, initialFilter = "all" }: { orders: any[]; products: CatalogProduct[]; signedProofs: Record<string, string>; initialFilter?: string }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(initialFilter);
  const counts = useMemo(() => ({ all: orders.length, unpaid: orders.filter((order) => order.payment_status === "unpaid").length, proof_submitted: orders.filter((order) => order.payment_status === "proof_submitted").length, paid: orders.filter((order) => order.payment_status === "paid").length }), [orders]);
  const filtered = useMemo(() => orders.filter((order) => {
    const matchesQuery = `${order.order_number} ${order.customer_name} ${order.whatsapp}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesQuery && (filter === "all" || order.payment_status === filter);
  }), [orders, query, filter]);

  return <section id="crm-orders" className="mx-auto mt-7 max-w-6xl scroll-mt-6">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-jam">Customer relationship management</p><h2 className="display mt-1 text-2xl font-bold">Pesanan terbaru</h2><p className="mt-1 text-sm text-cocoa/60">Cari customer, tindak lanjuti pembayaran, dan kelola progres pesanan dari satu tempat.</p></div><div className="flex flex-wrap gap-2">{[["Total", counts.all], ["Menunggu", counts.unpaid], ["Perlu dicek", counts.proof_submitted], ["Lunas", counts.paid]].map(([label, value]) => <div key={label} className="rounded-xl bg-white px-3 py-2 shadow-soft"><span className="block text-[11px] text-cocoa/55">{label}</span><b className="text-lg text-jam">{value}</b></div>)}</div></div>
    <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-soft sm:flex-row"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, nomor telepon, atau nomor order" className="min-w-0 flex-1 rounded-xl border border-cocoa/15 px-4 py-3 text-sm"/><select value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-xl border border-cocoa/15 px-4 py-3 text-sm"><option value="all">Semua status pembayaran</option><option value="unpaid">Menunggu pembayaran</option><option value="proof_submitted">Bukti perlu diperiksa</option><option value="paid">Lunas</option><option value="rejected">Bukti ditolak</option><option value="expired">Kedaluwarsa</option></select></div>
    {filtered.length === 0 ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-cocoa/60">{orders.length ? "Tidak ada pesanan yang cocok dengan pencarian ini." : "Belum ada pesanan pada mode ini."}</div> : <div className="space-y-4">{filtered.map((order) => {
      const proofs = order.payment_proofs ?? [];
      const canEdit = order.order_source === "admin" && order.payment_status === "unpaid" && proofs.length === 0;
      return <article key={order.id} className="rounded-2xl border border-cocoa/10 bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-extrabold">{order.order_number}</h3>{order.order_source === "admin" && <span className="rounded-full bg-bomb/40 px-2.5 py-1 text-xs font-bold">Pesanan khusus</span>}<span className={`rounded-full px-2.5 py-1 text-xs font-bold ${paymentTone[order.payment_status] ?? "bg-cocoa/10"}`}>{paymentLabels[order.payment_status] ?? order.payment_status}</span></div><p className="mt-1 text-sm font-semibold">{order.customer_name}</p><p className="text-sm text-cocoa/60">{order.whatsapp} · Dibuat {new Date(order.created_at).toLocaleString("id-ID")}</p></div><div className="text-left sm:text-right"><p className="text-lg font-extrabold text-jam">{formatRupiah(Number(order.subtotal_idr))}</p><p className="text-sm text-cocoa/60">Pengiriman {order.preorder_date}</p><p className="text-xs text-cocoa/55">Status pesanan: {fulfillmentLabels[order.fulfillment_status] ?? order.fulfillment_status}</p></div></div>
        <div className="my-4 space-y-1 border-y border-cocoa/10 py-3 text-sm">{(order.order_items ?? []).map((item: any) => <p key={item.id}>{item.quantity} × {item.product_name} — {item.variant_name} <span className="text-cocoa/60">({formatRupiah(Number(item.line_total_idr))})</span></p>)}{order.order_notes && <p className="pt-1 text-cocoa/65">Catatan: {order.order_notes}</p>}</div>
        <div className="flex flex-wrap items-center gap-2">{proofs.map((proof: any) => signedProofs[proof.storage_path] && <a key={proof.id} href={signedProofs[proof.storage_path]} target="_blank" rel="noreferrer" className="rounded-full bg-bomb/40 px-4 py-2 text-sm font-bold">Lihat bukti transfer</a>)}{proofs.length === 0 && ["unpaid", "rejected"].includes(order.payment_status) && <AdminOrderShareButton orderId={order.id} />}{canEdit && <AdminOrderEditButton order={order} products={products} />}</div>
        {order.payment_status === "proof_submitted" && <form action={reviewPayment} className="mt-4 flex flex-col gap-2 sm:flex-row"><input type="hidden" name="order_id" value={order.id}/><input name="note" placeholder="Catatan pemeriksaan (opsional)" className="min-w-0 flex-1 rounded-xl border border-cocoa/15 px-3 py-2"/><button name="decision" value="paid" className="rounded-full bg-green-700 px-4 py-2 text-sm font-bold text-white">Tandai lunas</button><button name="decision" value="rejected" className="rounded-full bg-jam px-4 py-2 text-sm font-bold text-white">Tolak bukti</button></form>}
        <form action={updateFulfillment} className="mt-4 flex flex-wrap items-center gap-2 border-t border-cocoa/10 pt-3"><input type="hidden" name="order_id" value={order.id}/><label className="text-sm font-semibold">Progres<select name="fulfillment_status" defaultValue={order.fulfillment_status} className="ml-2 rounded-xl border border-cocoa/15 px-3 py-2">{Object.entries(fulfillmentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><button className="rounded-full border border-cocoa/15 px-4 py-2 text-sm font-bold">Simpan progres</button></form>
      </article>;
    })}</div>}
  </section>;
}
