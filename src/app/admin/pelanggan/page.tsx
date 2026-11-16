import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { requireAdminPage } from "@/lib/require-admin-page";
import { formatRupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

const paymentLabels: Record<string, string> = { unpaid: "Menunggu pembayaran", proof_submitted: "Bukti perlu diperiksa", paid: "Lunas", rejected: "Bukti ditolak", expired: "Kedaluwarsa" };
const fulfillmentLabels: Record<string, string> = { received: "Diterima", in_production: "Dalam produksi", ready: "Siap", completed: "Selesai", cancelled: "Dibatalkan" };

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; offset?: string }> }) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 80);
  const parsedOffset = Number.parseInt(params.offset ?? "0", 10);
  const offset = Number.isFinite(parsedOffset) ? Math.min(100000, Math.max(0, parsedOffset)) : 0;
  const { db, user } = await requireAdminPage();
  const { data: settings } = await db.from("store_settings").select("operating_mode").eq("id", true).single();
  const mode = settings?.operating_mode === "production" ? "production" : "dev";
  const { data, error } = await db.rpc("admin_customer_summary", { p_mode: mode, p_search: query, p_limit: 26, p_offset: offset });
  const customers = data ?? [];
  const hasNext = customers.length > 25;
  const rows = customers.slice(0, 25);
  const linkFor = (nextOffset: number) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (nextOffset) search.set("offset", String(nextOffset));
    const suffix = search.toString();
    return `/admin/pelanggan${suffix ? `?${suffix}` : ""}`;
  };

  return <AdminShell active="customers" email={user.email}>
    <section className="mx-auto mt-7 max-w-6xl">
      <div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-jam">CRM customer</p><h2 className="display mt-1 text-2xl font-bold">Pelanggan</h2><p className="mt-1 text-sm text-cocoa/60">Riwayat diringkas per nomor WhatsApp pada mode {mode === "dev" ? "Development" : "Production"}. Order lunas termasuk pesanan yang ditandai selesai oleh admin.</p></div>
      <form action="/admin/pelanggan" className="mb-4 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-soft sm:flex-row"><input name="q" defaultValue={query} maxLength={80} placeholder="Cari nama atau nomor WhatsApp" className="min-w-0 flex-1 rounded-xl border border-cocoa/15 px-4 py-3 text-sm"/><button className="rounded-full bg-jam px-5 py-3 text-sm font-bold text-white">Cari pelanggan</button></form>
      {error ? <div role="alert" className="rounded-2xl bg-white p-6 text-sm text-red-800">Ringkasan pelanggan belum tersedia. Jalankan migration CRM terbaru di Supabase.</div> : rows.length === 0 ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-cocoa/60">Belum ada pelanggan yang cocok di mode ini.</div> : <div className="space-y-3">{rows.map((customer: any) => {
        const phone = String(customer.whatsapp ?? "").replace(/\D/g, "");
        return <article key={customer.whatsapp} className="min-w-0 rounded-2xl bg-white p-4 shadow-soft sm:p-5">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-lg font-extrabold">{customer.customer_name || "Customer"}</h3><p className="break-all text-sm text-cocoa/60">{customer.whatsapp}</p></div>{phone && <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="rounded-full bg-green-700 px-4 py-2 text-sm font-bold text-white">Hubungi WhatsApp</a>}</div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-xl bg-vanilla p-3"><span className="block text-xs text-cocoa/55">Total pesanan</span><b>{customer.total_orders}</b></div><div className="rounded-xl bg-vanilla p-3"><span className="block text-xs text-cocoa/55">Order lunas</span><b>{customer.recorded_paid_orders}</b></div><div className="rounded-xl bg-vanilla p-3"><span className="block text-xs text-cocoa/55">Nilai order lunas</span><b className="break-words">{formatRupiah(Number(customer.recorded_revenue ?? 0))}</b></div><div className="rounded-xl bg-vanilla p-3"><span className="block text-xs text-cocoa/55">Pesanan terakhir</span><b>{customer.last_order_at ? new Date(customer.last_order_at).toLocaleDateString("id-ID") : "—"}</b></div></div>
          <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-cocoa/10 pt-3 text-sm"><span className="break-words text-cocoa/65">Terakhir: {customer.last_order_number} · {paymentLabels[customer.last_payment_status] ?? customer.last_payment_status} · {fulfillmentLabels[customer.last_fulfillment_status] ?? customer.last_fulfillment_status}</span><Link href={`/admin/pesanan?q=${encodeURIComponent(customer.whatsapp)}`} className="shrink-0 font-bold text-jam underline">Lihat CRM</Link></div>
        </article>;
      })}</div>}
      {!error && rows.length > 0 && <nav aria-label="Halaman pelanggan" className="mt-5 flex justify-between"><span>{offset + 1}–{offset + rows.length}</span><div className="flex gap-2">{offset > 0 && <Link href={linkFor(Math.max(0, offset - 25))} className="rounded-full border border-cocoa/15 bg-white px-4 py-2 text-sm font-bold">Sebelumnya</Link>}{hasNext && <Link href={linkFor(offset + 25)} className="rounded-full border border-cocoa/15 bg-white px-4 py-2 text-sm font-bold">Berikutnya</Link>}</div></nav>}
    </section>
  </AdminShell>;
}
