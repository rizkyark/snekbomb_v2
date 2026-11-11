"use client";

import { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/format";

type Variant = { id: string; name: string; price_idr: number };
type Product = { id: string; name: string; variants: Variant[] };
type Line = { variant_id: string; quantity: number };
type Result = { orderNumber: string; orderUrl: string; whatsappUrl: string; total: number };

export function AdminCreateOrderForm({ products, mode }: { products: Product[]; mode: string }) {
  const variants = useMemo(() => products.flatMap((product) => product.variants.map((variant) => ({ ...variant, productName: product.name }))), [products]);
  const [customerName, setCustomerName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([{ variant_id: variants[0]?.id ?? "", quantity: 1 }]);
  const [requestId, setRequestId] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const total = lines.reduce((sum, line) => sum + (variants.find((variant) => variant.id === line.variant_id)?.price_idr ?? 0) * line.quantity, 0);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setResult(null);
    const stableRequestId = requestId || crypto.randomUUID();
    setRequestId(stableRequestId);
    try {
      const response = await fetch("/api/admin/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request_id: stableRequestId, customer_name: customerName, whatsapp, preorder_date: date, order_notes: notes, items: lines }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Pesanan gagal dibuat.");
      setResult(data);
      setRequestId("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Pesanan gagal dibuat.");
    } finally { setBusy(false); }
  }

  if (!variants.length) return <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Belum ada produk aktif dengan varian aktif. Aktifkan produk dan harga terlebih dahulu.</p>;

  return <div className="mt-4">
    <p className="mb-4 rounded-xl bg-vanilla px-4 py-3 text-sm text-cocoa/70">Order ini akan tercatat di mode <b>{mode === "dev" ? "Development" : "Production"}</b>. Harga akhir selalu dihitung ulang dari database saat disimpan.</p>
    {result && <div className="mb-4 rounded-2xl border border-green-200 bg-green-50 p-4"><p className="font-bold text-green-900">Pesanan {result.orderNumber} berhasil dibuat · {formatRupiah(result.total)}</p><p className="mt-1 break-all text-xs text-green-900/75">Link privat upload bukti: {result.orderUrl}</p><div className="mt-3 flex flex-wrap gap-2"><a href={result.whatsappUrl} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-bold text-white">Bagikan rincian lewat WhatsApp</a><a href={result.orderUrl} target="_blank" rel="noreferrer" className="rounded-full border border-green-900/20 px-5 py-2.5 text-sm font-bold text-green-950">Buka halaman upload</a></div></div>}
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Nama customer<input required minLength={2} maxLength={100} value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1 w-full rounded-xl border border-cocoa/15 px-4 py-3"/></label><label className="text-sm font-semibold">Nomor WhatsApp customer<input required value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08... atau 628..." className="mt-1 w-full rounded-xl border border-cocoa/15 px-4 py-3"/></label><label className="text-sm font-semibold">Tanggal pengiriman<input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-xl border border-cocoa/15 px-4 py-3"/><span className="mt-1 block text-xs font-normal text-cocoa/55">Admin dapat menentukan tanggal pengiriman sesuai kesepakatan dengan customer.</span></label></div>
      <div><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-bold">Produk</h3><button type="button" onClick={() => setLines([...lines, { variant_id: variants[0]?.id ?? "", quantity: 1 }])} className="text-sm font-bold text-jam underline">Tambah produk</button></div><div className="space-y-2">{lines.map((line, index) => <div key={index} className="grid grid-cols-[1fr_88px_auto] gap-2"><select required value={line.variant_id} onChange={(e) => setLines(lines.map((item, i) => i === index ? { ...item, variant_id: e.target.value } : item))} className="min-w-0 rounded-xl border border-cocoa/15 px-3 py-3">{variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.productName} · {variant.name} — {formatRupiah(variant.price_idr)}</option>)}</select><input type="number" min={1} max={50} required value={line.quantity} onChange={(e) => setLines(lines.map((item, i) => i === index ? { ...item, quantity: Number(e.target.value) } : item))} className="rounded-xl border border-cocoa/15 px-3 py-3" aria-label="Jumlah"/><button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== index))} className="rounded-xl border border-cocoa/15 px-3 text-sm font-bold text-jam disabled:opacity-30" aria-label="Hapus produk">Hapus</button></div>)}</div></div>
      <label className="block text-sm font-semibold">Catatan pesanan<textarea maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-cocoa/15 px-4 py-3"/></label>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cocoa/10 pt-4"><p className="font-extrabold text-jam">Perkiraan total: {formatRupiah(total)}</p><button disabled={busy || !date} className="rounded-full bg-jam px-6 py-3 font-bold text-white disabled:opacity-50">{busy ? "Menyimpan…" : "Buat pesanan"}</button></div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </form>
  </div>;
}
