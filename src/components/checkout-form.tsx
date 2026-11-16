"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CartContents, useCart } from "@/components/cart";
import { formatRupiah } from "@/lib/format";

type Config = { configured: boolean; productionDate?: string; productionLabel?: string; deliveryOptions?: { date: string; label: string }[]; error?: string };
type VoucherPreview = { code: string; discount_type: string; discount_idr: number; product_subtotal_idr: number; cartKey: string };

export function CheckoutForm() {
  const { items, hydrated, clear } = useCart();
  const [cfg, setCfg] = useState<Config | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherError, setVoucherError] = useState("");
  const [voucherPreview, setVoucherPreview] = useState<VoucherPreview | null>(null);
  const cartKey = items.map((item) => `${item.variantId}:${item.quantity}`).sort().join("|");

  useEffect(() => {
    fetch("/api/checkout-config").then((response) => response.json()).then((data) => {
      setCfg(data);
      if (data.deliveryOptions?.length) setDate(data.deliveryOptions[0].date);
    }).catch(() => setCfg({ configured: false, error: "Konfigurasi tidak dapat dimuat." }));
  }, []);

  useEffect(() => {
    setVoucherPreview(null);
    setVoucherError("");
  }, [cartKey]);

  const activeVoucher = voucherPreview?.cartKey === cartKey ? voucherPreview : null;

  async function applyVoucher() {
    setVoucherBusy(true);
    setVoucherError("");
    setVoucherPreview(null);
    try {
      const response = await fetch("/api/vouchers/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: voucherCode, items: items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })) }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Voucher tidak dapat digunakan.");
      setVoucherPreview({ ...body, cartKey });
      setVoucherCode(body.code);
    } catch (reason) {
      setVoucherError(reason instanceof Error ? reason.message : "Voucher tidak dapat digunakan.");
    } finally {
      setVoucherBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customer_name: name,
          whatsapp: phone,
          preorder_date: date,
          order_notes: notes,
          voucher_code: activeVoucher?.code ?? null,
          items: items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Pesanan gagal dibuat.");
      clear();
      router.push(`/pesanan/${body.orderNumber}?token=${body.token}`);
    } catch (reason) {
      setErr(reason instanceof Error ? reason.message : "Pesanan gagal dibuat.");
      setBusy(false);
    }
  }

  if (!hydrated) return <div className="mt-8 h-24 animate-pulse rounded-2xl bg-cocoa/5"/>;
  if (!items.length) return <div className="mt-8 rounded-2xl bg-vanilla p-5">Keranjangmu masih kosong. <a className="font-bold text-jam underline" href="/#menu">Pilih camilan</a></div>;

  return <div className="mt-8">
    <div className="mb-7"><h2 className="font-bold">Pesananmu</h2><CartContents/></div>
    <section className="mb-6 rounded-2xl bg-vanilla p-4">
      <h2 className="text-sm font-bold">Punya kode voucher?</h2>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row"><input value={voucherCode} onChange={(event) => { setVoucherCode(event.target.value.toUpperCase()); setVoucherPreview(null); setVoucherError(""); }} maxLength={32} placeholder="Masukkan kode voucher" className="min-w-0 flex-1 rounded-xl border border-cocoa/15 bg-white px-4 py-3 text-sm"/><button type="button" onClick={applyVoucher} disabled={voucherBusy || !voucherCode.trim()} className="rounded-full bg-jam px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{voucherBusy ? "Memeriksa..." : "Pakai voucher"}</button></div>
      {activeVoucher && <div className="mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-900"><p className="font-bold">Voucher {activeVoucher.code} siap dipakai</p><p className="mt-1">Potongan {formatRupiah(Number(activeVoucher.discount_idr))} · subtotal produk setelah voucher {formatRupiah(Number(activeVoucher.product_subtotal_idr) - Number(activeVoucher.discount_idr))}.</p><p className="mt-1 text-xs">Potongan final dihitung ulang saat pesanan dibuat.</p></div>}
      {voucherError && <p role="alert" className="mt-2 text-sm text-red-800">{voucherError}</p>}
      {voucherPreview && !activeVoucher && <p className="mt-2 text-xs text-cocoa/60">Keranjang berubah. Terapkan kembali voucher untuk memeriksa potongan terbaru.</p>}
    </section>
    {cfg?.error && <div className="mb-5 rounded-2xl bg-red-50 p-4 text-sm leading-6 text-red-800">{cfg.error}</div>}
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-semibold">Nama lengkap<input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-xl border border-cocoa/15 bg-white px-4 py-3"/></label>
      <label className="block text-sm font-semibold">Nomor WhatsApp<input required type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="08..." className="mt-2 w-full rounded-xl border border-cocoa/15 bg-white px-4 py-3"/></label>
      <label className="block text-sm font-semibold">Tanggal pengiriman<select required value={date} onChange={(event) => setDate(event.target.value)} disabled={!cfg?.deliveryOptions?.length} className="mt-2 w-full rounded-xl border border-cocoa/15 bg-white px-4 py-3"><option value="" disabled>Pilih tanggal</option>{cfg?.deliveryOptions?.map((option) => <option key={option.date} value={option.date}>{option.label}</option>)}</select></label>
      <p className="-mt-2 text-xs leading-5 text-cocoa/55">Produksi dilakukan Sabtu, {cfg?.productionLabel ? `untuk batch ${cfg.productionLabel}.` : "lalu pengiriman tersedia Minggu atau Senin."} Pesanan yang masuk Sabtu sampai Senin masuk ke batch berikutnya.</p>
      <label className="block text-sm font-semibold">Catatan pesanan<textarea maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-2 w-full rounded-xl border border-cocoa/15 bg-white px-4 py-3"/></label>
      {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      <button disabled={busy || !cfg?.configured || !date || (voucherCode.trim().length > 0 && !activeVoucher)} className="w-full rounded-full bg-jam px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? "Membuat pesanan..." : "Buat pesanan"}</button>
      {voucherCode.trim().length > 0 && !activeVoucher && <p className="text-xs text-cocoa/55">Periksa dan terapkan kode voucher sebelum membuat pesanan.</p>}
      <p className="text-xs leading-5 text-cocoa/55">Total dihitung ulang dari harga aktif di database. Pembayaran manual belum dianggap lunas sampai admin memeriksa bukti transfer.</p>
    </form>
  </div>;
}
