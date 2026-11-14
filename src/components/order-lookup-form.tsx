"use client";

import { useState } from "react";
import { formatRupiah } from "@/lib/format";
import Link from "next/link";

type OrderSummary = {
  order_number: string;
  payment_status: string;
  fulfillment_status: string;
  preorder_date: string;
  subtotal_idr: number;
  shipping_fee_idr?: number;
  additional_fee_idr?: number;
  uploadToken: string;
};

const paymentLabel: Record<string, string> = {
  unpaid: "Menunggu pembayaran",
  proof_submitted: "Bukti diterima, menunggu pemeriksaan",
  paid: "Pembayaran terverifikasi",
  rejected: "Bukti pembayaran perlu diunggah ulang",
  expired: "Batas pembayaran terlewati",
};
const fulfillmentLabel: Record<string, string> = {
  received: "Pesanan diterima",
  in_production: "Sedang disiapkan",
  ready: "Siap",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export function OrderLookupForm() {
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<OrderSummary[]>([]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setOrders([]);
    try {
      const response = await fetch("/api/order-lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Pesanan tidak ditemukan.");
      setOrders(data.orders ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pesanan tidak dapat ditemukan.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-semibold">Nomor order atau nomor WhatsApp
        <input required value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="SB-20261019-ABC123 atau 08..." autoComplete="tel" className="mt-2 w-full rounded-xl border border-cocoa/15 bg-white px-4 py-3"/>
      </label>
      <p className="text-xs leading-5 text-cocoa/55">Cukup masukkan salah satu. Jika memakai nomor WhatsApp, hasil menampilkan hingga 10 pesanan terbaru.</p>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-jam px-5 py-3 font-bold text-white disabled:opacity-60">{busy ? "Mencari pesanan…" : "Cek pesanan"}</button>
    </form>
    {orders.length > 0 && <section aria-live="polite" className="mt-6 space-y-3">
      {orders.map((order) => <article key={order.order_number} className="min-w-0 rounded-2xl bg-vanilla p-5">
        <p className="break-all text-xs font-bold uppercase tracking-widest text-jam">{order.order_number}</p>
        <p className="mt-2 font-bold">Pembayaran: {paymentLabel[order.payment_status] ?? order.payment_status}</p>
        <p className="mt-1 text-sm">Status pesanan: {fulfillmentLabel[order.fulfillment_status] ?? order.fulfillment_status}</p>
        <p className="mt-1 text-sm">Tanggal pengiriman: {order.preorder_date}</p>
        {Number(order.shipping_fee_idr ?? 0) > 0 && <p className="mt-1 text-sm">Ongkir: {formatRupiah(Number(order.shipping_fee_idr))}</p>}
        {Number(order.additional_fee_idr ?? 0) > 0 && <p className="mt-1 text-sm">Biaya tambahan: {formatRupiah(Number(order.additional_fee_idr))}</p>}
        <p className="mt-1 text-sm font-bold">Total: {formatRupiah(order.subtotal_idr)}</p>
        {["unpaid", "rejected"].includes(order.payment_status) && <Link href={`/upload-bukti/${encodeURIComponent(order.order_number)}?token=${encodeURIComponent(order.uploadToken)}`} className="mt-4 inline-flex rounded-full bg-jam px-4 py-2.5 text-sm font-bold text-white">{order.payment_status === "rejected" ? "Unggah ulang bukti transfer" : "Upload bukti transfer"}</Link>}
      </article>)}
      <p className="px-1 text-xs leading-5 text-cocoa/55">Tautan upload yang dibuat dari pencarian ini berlaku selama 15 menit.</p>
    </section>}
  </>;
}
