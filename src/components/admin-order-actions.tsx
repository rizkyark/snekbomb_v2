"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah } from "@/lib/format";

type Variant = { id: string; name: string; price_idr: number };
type Product = { id: string; name: string; variants: Variant[] };
type Order = { id: string; customer_name: string; whatsapp: string; preorder_date: string; order_notes: string; shipping_fee_idr?: number; additional_fee_idr?: number; voucher_code?: string | null; voucher_discount_type?: string | null; order_items: { variant_id: string; quantity: number }[] };

export function AdminOrderShareButton({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");
  async function share() {
    setBusy(true); setError(""); setFallbackUrl("");
    const popup = window.open("about:blank", "_blank");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/share`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Pesan WhatsApp gagal disiapkan.");
      if (popup) popup.location.href = data.whatsappUrl;
      else setFallbackUrl(data.whatsappUrl);
    } catch (reason) {
      popup?.close(); setError(reason instanceof Error ? reason.message : "Pesan WhatsApp gagal disiapkan.");
    } finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={share} disabled={busy} className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Menyiapkan..." : "Bagikan lewat WhatsApp"}</button>{fallbackUrl && <a href={fallbackUrl} target="_blank" rel="noreferrer" className="rounded-full border border-green-700 px-4 py-2 text-sm font-bold text-green-800">Buka WhatsApp</a>}{error && <p role="alert" className="w-full text-xs text-red-800">{error}</p>}</div>;
}

export function AdminOrderEditButton({ order, products }: { order: Order; products: Product[] }) {
  const router = useRouter();
  const variants = products.flatMap((product) => product.variants.map((variant) => ({ ...variant, productName: product.name })));
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(order.customer_name);
  const [phone, setPhone] = useState(order.whatsapp);
  const [date, setDate] = useState(order.preorder_date);
  const [notes, setNotes] = useState(order.order_notes ?? "");
  const [shippingFee, setShippingFee] = useState(String(order.shipping_fee_idr ?? 0));
  const [additionalFee, setAdditionalFee] = useState(String(order.additional_fee_idr ?? 0));
  const [lines, setLines] = useState(order.order_items.map((item) => ({ variant_id: item.variant_id, quantity: item.quantity })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const itemTotal = lines.reduce((sum, line) => sum + (variants.find((variant) => variant.id === line.variant_id)?.price_idr ?? 0) * line.quantity, 0);
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);
  const voucherDiscount = order.voucher_discount_type === "percent_15" ? Math.round(itemTotal * 0.15)
    : order.voucher_discount_type === "percent_20" ? Math.round(itemTotal * 0.2)
      : order.voucher_discount_type === "cheapest_free" && units >= 2 ? Math.min(...lines.map((line) => variants.find((variant) => variant.id === line.variant_id)?.price_idr ?? Number.MAX_SAFE_INTEGER)) : 0;
  const total = itemTotal - voucherDiscount + (Number(shippingFee) || 0) + (Number(additionalFee) || 0);
  useEffect(() => {
    setName(order.customer_name);
    setPhone(order.whatsapp);
    setDate(order.preorder_date);
    setNotes(order.order_notes ?? "");
    setShippingFee(String(order.shipping_fee_idr ?? 0));
    setAdditionalFee(String(order.additional_fee_idr ?? 0));
    setLines(order.order_items.map((item) => ({ variant_id: item.variant_id, quantity: item.quantity })));
  }, [order]);
  if (!variants.length) return null;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customer_name: name, whatsapp: phone, preorder_date: date, order_notes: notes, shipping_fee_idr: Number(shippingFee) || 0, additional_fee_idr: Number(additionalFee) || 0, items: lines }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Pesanan gagal diperbarui.");
      setOpen(false); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Pesanan gagal diperbarui."); }
    finally { setBusy(false); }
  }

  return <>
    <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-cocoa/20 px-4 py-2 text-sm font-bold text-cocoa">Edit pesanan</button>
    {open && <div className="fixed inset-0 z-50 flex items-end justify-center bg-cocoa/50 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><form onSubmit={save} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-vanilla p-5 shadow-2xl sm:rounded-3xl"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-jam">Edit pesanan khusus</p><h2 className="mt-1 break-words text-xl font-extrabold">{order.customer_name}</h2></div><button type="button" onClick={() => setOpen(false)} className="shrink-0 rounded-full border px-3 py-1.5 text-sm font-bold">Tutup</button></div><div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2"><label className="min-w-0 text-sm font-semibold">Nama customer<input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border bg-white px-3 py-2.5"/></label><label className="min-w-0 text-sm font-semibold">WhatsApp<input required value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border bg-white px-3 py-2.5"/></label><label className="min-w-0 text-sm font-semibold">Tanggal pengiriman<input required type="date"  value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border bg-white px-3 py-2.5"/><span className="mt-1 block text-xs font-normal text-cocoa/55">Tanggal pengiriman bebas dipilih.</span></label><label className="min-w-0 text-sm font-semibold">Ongkir (opsional)<input type="number" min={0} max={1_000_000_000} value={shippingFee} onChange={(e) => setShippingFee(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border bg-white px-3 py-2.5"/></label><label className="min-w-0 text-sm font-semibold">Biaya tambahan (opsional)<input type="number" min={0} max={1_000_000_000} value={additionalFee} onChange={(e) => setAdditionalFee(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border bg-white px-3 py-2.5"/></label></div><div className="mt-4 flex flex-wrap items-center justify-between gap-2"><b className="text-sm">Produk</b><button type="button" onClick={() => setLines([...lines, { variant_id: variants[0].id, quantity: 1 }])} className="text-sm font-bold text-jam underline">Tambah produk</button></div><div className="mt-2 min-w-0 space-y-2">{lines.map((line, index) => <div key={index} className="grid min-w-0 grid-cols-[minmax(0,1fr)_64px_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_76px_auto]"><select value={line.variant_id} onChange={(e) => setLines(lines.map((item, i) => i === index ? { ...item, variant_id: e.target.value } : item))} className="min-w-0 rounded-xl border bg-white px-2 py-2.5">{variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.productName} · {variant.name} — {formatRupiah(variant.price_idr)}</option>)}</select><input type="number" min="1" max="50" value={line.quantity} onChange={(e) => setLines(lines.map((item, i) => i === index ? { ...item, quantity: Number(e.target.value) } : item))} className="w-full min-w-0 rounded-xl border bg-white px-2 py-2.5" aria-label="Jumlah"/><button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== index))} className="rounded-xl border px-2 text-xs font-bold text-jam disabled:opacity-30 sm:px-3 sm:text-sm">Hapus</button></div>)}</div><label className="mt-4 block text-sm font-semibold">Catatan<textarea rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl border bg-white px-3 py-2.5"/></label><div className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t pt-4"><div className="min-w-0"><p className="break-words text-xs text-cocoa/55">Produk {formatRupiah(itemTotal)} · Ongkir {formatRupiah(Number(shippingFee) || 0)} · Biaya tambahan {formatRupiah(Number(additionalFee) || 0)}</p><p className="font-extrabold text-jam">Total: {formatRupiah(total)}</p></div><button disabled={busy || !date} className="rounded-full bg-jam px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan perubahan"}</button></div>{error && <p role="alert" className="mt-3 break-words rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}<p className="mt-3 text-xs leading-5 text-cocoa/55">Harga produk dihitung ulang dari database. Pesanan hanya dapat diedit selama belum ada bukti transfer.</p></form></div>}
  </>;
}
