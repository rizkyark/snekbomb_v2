"use client";

import { useState } from "react";

type Voucher = { id: string; code: string; discount_type: string; expires_at: string | null; redeemed_at: string | null; redeemed_order_id: string | null; order_number: string | null; created_at: string };
const labels: Record<string, string> = { percent_15: "Diskon 15%", percent_20: "Diskon 20%", cheapest_free: "Gratis item termurah" };

export function AdminVoucherManager({ initialVouchers }: { initialVouchers: Voucher[] }) {
  const [vouchers, setVouchers] = useState(initialVouchers);
  const [type, setType] = useState("percent_15");
  const [hasExpiry, setHasExpiry] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [count, setCount] = useState("1");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/vouchers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discount_type: type, expires_at: hasExpiry ? expiresAt : null, count: Number(count) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Voucher gagal dibuat.");
      setVouchers((current) => [...data.vouchers, ...current].slice(0, 100));
      setMessage(`${data.vouchers.length} kode voucher berhasil dibuat.`);
      setCount("1");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Voucher gagal dibuat."); }
    finally { setBusy(false); }
  }

  async function copy(code: string) {
    try { await navigator.clipboard.writeText(code); setMessage(`Kode ${code} berhasil disalin.`); }
    catch { setError("Browser tidak mengizinkan penyalinan. Silakan salin kode secara manual."); }
  }

  return <div className="mt-6">
    <form onSubmit={generate} className="grid min-w-0 gap-4 rounded-2xl bg-vanilla p-4 sm:grid-cols-2 sm:p-5">
      <label className="min-w-0 text-sm font-semibold">Jenis voucher<select value={type} onChange={(event) => setType(event.target.value)} className="mt-1 w-full rounded-xl border border-cocoa/15 bg-white px-3 py-3"><option value="percent_15">Diskon 15%</option><option value="percent_20">Diskon 20%</option><option value="cheapest_free">Gratis item termurah</option></select></label>
      <label className="min-w-0 text-sm font-semibold">Jumlah kode<input type="number" min="1" max="50" value={count} onChange={(event) => setCount(event.target.value)} className="mt-1 w-full rounded-xl border border-cocoa/15 bg-white px-3 py-3"/><span className="mt-1 block text-xs font-normal text-cocoa/55">Setiap kode tetap hanya bisa dipakai satu kali.</span></label>
      <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" checked={hasExpiry} onChange={(event) => setHasExpiry(event.target.checked)}/>Atur tanggal kedaluwarsa</label>
      {hasExpiry && <label className="min-w-0 text-sm font-semibold sm:col-span-2">Berlaku sampai<input required type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-1 block w-full rounded-xl border border-cocoa/15 bg-white px-3 py-3"/><span className="mt-1 block text-xs font-normal text-cocoa/55">Kode masih dapat digunakan sampai akhir tanggal yang dipilih.</span></label>}
      <button disabled={busy || (hasExpiry && !expiresAt)} className="rounded-full bg-jam px-5 py-3 font-bold text-white disabled:opacity-50 sm:col-span-2">{busy ? "Membuat kode..." : "Generate kode voucher"}</button>
      {message && <p role="status" className="text-sm text-green-800 sm:col-span-2">{message}</p>}{error && <p role="alert" className="text-sm text-red-800 sm:col-span-2">{error}</p>}
    </form>
    <div className="mt-7"><div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="font-bold">Daftar voucher</h3><p className="mt-1 text-xs text-cocoa/55">Menampilkan maksimal 100 kode terbaru.</p></div><span className="text-xs text-cocoa/55">{vouchers.length} kode</span></div>
      {vouchers.length === 0 ? <p className="mt-3 rounded-xl bg-vanilla p-5 text-center text-sm text-cocoa/60">Belum ada kode voucher.</p> : <ul className="mt-3 space-y-2">{vouchers.map((voucher) => <li key={voucher.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-cocoa/10 p-3"><div className="min-w-0"><p className="break-all font-mono font-bold text-jam">{voucher.code}</p><p className="mt-1 text-xs text-cocoa/60">{labels[voucher.discount_type]} · {voucher.redeemed_at ? `Terpakai${voucher.order_number ? ` pada ${voucher.order_number}` : ""}` : "Belum digunakan"}{voucher.expires_at ? ` · Berlaku sampai ${new Date(voucher.expires_at).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}` : " · Tanpa kedaluwarsa"}</p></div><button type="button" onClick={() => copy(voucher.code)} className="rounded-full border border-cocoa/15 px-4 py-2 text-sm font-bold">Salin kode</button></li>)}</ul>}
    </div>
  </div>;
}
