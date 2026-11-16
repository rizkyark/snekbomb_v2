"use client";

import { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/format";

type Variant = { id: string; name: string; price_idr: number };
type Product = { id: string; name: string; variants: Variant[] };
type Line = { variant_id: string; quantity: number };
type Voucher = { code: string; discount_type: string };
type Result = { orderNumber: string; orderUrl: string; whatsappUrl: string; total: number; discount?: number; voucherCode?: string | null };

export function AdminCreateOrderForm({ products, vouchers, mode, todayDate }: { products: Product[]; vouchers: Voucher[]; mode: string; todayDate: string }) {
  const variants = useMemo(() => products.flatMap((product) => product.variants.map((variant) => ({ ...variant, productName: product.name }))), [products]);
  const [customerName, setCustomerName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [shippingFee, setShippingFee] = useState("");
  const [additionalFee, setAdditionalFee] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [lines, setLines] = useState<Line[]>([{ variant_id: variants[0]?.id ?? "", quantity: 1 }]);
  const [requestId, setRequestId] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const itemTotal = lines.reduce((sum, line) => sum + (variants.find((variant) => variant.id === line.variant_id)?.price_idr ?? 0) * line.quantity, 0);
  const selectedVoucher = vouchers.find((voucher) => voucher.code === voucherCode);
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);
  const voucherDiscount = selectedVoucher?.discount_type === "percent_15" ? Math.round(itemTotal * 0.15)
    : selectedVoucher?.discount_type === "percent_20" ? Math.round(itemTotal * 0.2)
      : selectedVoucher?.discount_type === "cheapest_free" && units >= 2 ? Math.min(...lines.map((line) => variants.find((variant) => variant.id === line.variant_id)?.price_idr ?? Number.MAX_SAFE_INTEGER)) : 0;
  const total = itemTotal - voucherDiscount + (Number(shippingFee) || 0) + (Number(additionalFee) || 0);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setResult(null);
    const stableRequestId = requestId || crypto.randomUUID();
    setRequestId(stableRequestId);
    try {
      const response = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request_id: stableRequestId, customer_name: customerName, whatsapp, preorder_date: date, order_notes: notes, shipping_fee_idr: Number(shippingFee) || 0, additional_fee_idr: Number(additionalFee) || 0, voucher_code: voucherCode || null, items: lines }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Pesanan gagal dibuat.");
      setResult(data);
      setRequestId("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Pesanan gagal dibuat.");
    } finally { setBusy(false); }
  }

  if (!variants.length) return <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Belum ada produk aktif dengan varian aktif. Aktifkan produk dan harga terlebih dahulu.</p>;

  return <div className="mt-4 min-w-0">
    <p className="mb-4 rounded-xl bg-vanilla px-4 py-3 text-sm text-cocoa/70">Order ini akan tercatat di mode <b>{mode === "dev" ? "Development" : "Production"}</b>. Admin bebas menentukan tanggal pengiriman mulai hari ini. Harga produk tetap dihitung ulang dari database.</p>
    {result && <div className="mb-4 min-w-0 rounded-2xl border border-green-200 bg-green-50 p-4"><p className="font-bold text-green-900">Pesanan {result.orderNumber} berhasil dibuat · {formatRupiah(result.total)}</p>{result.voucherCode && <p className="mt-1 text-sm text-green-900">Voucher {result.voucherCode} terpakai · potongan {formatRupiah(result.discount ?? 0)}</p>}<p className="mt-1 break-all text-xs text-green-900/75">Link privat upload bukti: {result.orderUrl}</p><div className="mt-3 flex flex-wrap gap-2"><a href={result.whatsappUrl} target="_blank" rel="noreferrer" className="max-w-full rounded-full bg-[#25D366] px-5 py-2.5 text-center text-sm font-bold text-white">Bagikan rincian lewat WhatsApp</a><a href={result.orderUrl} target="_blank" rel="noreferrer" className="max-w-full rounded-full border border-green-900/20 px-5 py-2.5 text-center text-sm font-bold text-green-950">Buka halaman upload</a></div></div>}
    <form onSubmit={submit} className="min-w-0 space-y-4">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="min-w-0 text-sm font-semibold">Nama customer<input required minLength={2} maxLength={100} value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-4 py-3"/></label>
        <label className="min-w-0 text-sm font-semibold">Nomor WhatsApp customer<input required value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08... atau 628..." className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-4 py-3"/></label>
        <label className="min-w-0 text-sm font-semibold">Tanggal pengiriman<input required type="date" min={todayDate} value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-4 py-3"/><span className="mt-1 block text-xs font-normal text-cocoa/55">Boleh pilih hari apa pun mulai hari ini.</span></label>
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="min-w-0 text-sm font-semibold">Ongkir (opsional)<span className="mt-1 flex items-center rounded-xl border border-cocoa/15 bg-white px-3"><span className="mr-2 text-cocoa/50">Rp</span><input type="number" min={0} max={1_000_000_000} step={1} value={shippingFee} onChange={(e) => setShippingFee(e.target.value)} placeholder="0" className="w-full min-w-0 border-0 bg-transparent px-1 py-3 outline-none"/></span></label>
        <label className="min-w-0 text-sm font-semibold">Biaya tambahan (opsional)<span className="mt-1 flex items-center rounded-xl border border-cocoa/15 bg-white px-3"><span className="mr-2 text-cocoa/50">Rp</span><input type="number" min={0} max={1_000_000_000} step={1} value={additionalFee} onChange={(e) => setAdditionalFee(e.target.value)} placeholder="0" className="w-full min-w-0 border-0 bg-transparent px-1 py-3 outline-none"/></span></label>
      </div>
      <label className="block min-w-0 text-sm font-semibold">Voucher (opsional)<select value={voucherCode} onChange={(event) => setVoucherCode(event.target.value)} className="mt-1 w-full rounded-xl border border-cocoa/15 bg-white px-3 py-3"><option value="">Tanpa voucher</option>{vouchers.map((voucher) => <option key={voucher.code} value={voucher.code}>{voucher.code} · {voucher.discount_type === "percent_15" ? "Diskon 15%" : voucher.discount_type === "percent_20" ? "Diskon 20%" : "Gratis item termurah"}</option>)}</select>{selectedVoucher?.discount_type === "cheapest_free" && units < 2 && <span className="mt-1 block text-xs font-normal text-red-800">Voucher ini memerlukan minimal dua item.</span>}</label>
      <div className="min-w-0"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">Produk</h3><button type="button" onClick={() => setLines([...lines, { variant_id: variants[0]?.id ?? "", quantity: 1 }])} className="text-sm font-bold text-jam underline">Tambah produk</button></div><div className="min-w-0 space-y-2">{lines.map((line, index) => <div key={index} className="grid min-w-0 grid-cols-[minmax(0,1fr)_64px_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_88px_auto]"><select required value={line.variant_id} onChange={(e) => setLines(lines.map((item, i) => i === index ? { ...item, variant_id: e.target.value } : item))} className="min-w-0 rounded-xl border border-cocoa/15 px-2 py-3 text-sm">{variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.productName} · {variant.name} — {formatRupiah(variant.price_idr)}</option>)}</select><input type="number" min={1} max={50} required value={line.quantity} onChange={(e) => setLines(lines.map((item, i) => i === index ? { ...item, quantity: Number(e.target.value) } : item))} className="w-full min-w-0 rounded-xl border border-cocoa/15 px-2 py-3" aria-label="Jumlah"/><button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== index))} className="rounded-xl border border-cocoa/15 px-2 text-xs font-bold text-jam disabled:opacity-30 sm:px-3 sm:text-sm" aria-label="Hapus produk">Hapus</button></div>)}</div></div>
      <label className="block min-w-0 text-sm font-semibold">Catatan pesanan<textarea maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-4 py-3"/></label>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-cocoa/10 pt-4"><div className="min-w-0"><p className="break-words text-xs text-cocoa/55">Produk {formatRupiah(itemTotal)}{voucherDiscount > 0 ? ` · Diskon ${formatRupiah(voucherDiscount)}` : ""}{Number(shippingFee) > 0 ? ` · Ongkir ${formatRupiah(Number(shippingFee))}` : ""}{Number(additionalFee) > 0 ? ` · Biaya tambahan ${formatRupiah(Number(additionalFee))}` : ""}</p><p className="font-extrabold text-jam">Total: {formatRupiah(total)}</p></div><button disabled={busy || !date || date < todayDate || (selectedVoucher?.discount_type === "cheapest_free" && units < 2)} className="max-w-full rounded-full bg-jam px-6 py-3 font-bold text-white disabled:opacity-50">{busy ? "Menyimpan…" : "Buat pesanan"}</button></div>
      {error && <p role="alert" className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </form>
  </div>;
}
