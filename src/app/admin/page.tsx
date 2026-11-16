import Link from "next/link";
import { formatRupiah } from "@/lib/format";
import { requireAdminPage } from "@/lib/require-admin-page";
import { AdminShell } from "@/components/admin-shell";
import { AdminPushSetup } from "@/components/admin-push-setup";

export const dynamic = "force-dynamic";
const money = (value: unknown) => formatRupiah(Number(value ?? 0));

export default async function AdminPage() {
  const { db, user } = await requireAdminPage();
  const { data: settings, error: settingsError } = await db.from("store_settings").select("operating_mode").eq("id", true).single();
  const mode = settings?.operating_mode === "production" ? "production" : "dev";
  const { data: summary, error: salesError } = await db.rpc("admin_sales_summary", { p_mode: mode });
  const daily = (summary?.daily ?? []) as { date: string; revenue: number | string; net_revenue?: number | string; orders: number | string }[];
  const formatDay = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
  };
  const weekly = Array.from({ length: Math.ceil(daily.length / 7) }, (_, index) => {
    const days = daily.slice(index * 7, index * 7 + 7);
    return { label: days.length ? `${formatDay(days[0].date)}–${formatDay(days[days.length - 1].date)}` : "", revenue: days.reduce((sum, day) => sum + Number(day.revenue), 0), netRevenue: days.reduce((sum, day) => sum + Number(day.net_revenue ?? 0), 0), orders: days.reduce((sum, day) => sum + Number(day.orders), 0) };
  });
  const maxRevenue = Math.max(1, ...weekly.map((week) => week.netRevenue));

  return <AdminShell active="overview" email={user.email}>
    <section className="mx-auto mt-7 max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-jam">Ringkasan {mode === "dev" ? "development" : "production"}</p><h2 className="display mt-1 text-2xl font-bold">Penjualan</h2></div>{settingsError && <p className="text-sm text-red-800">Pengaturan toko belum tersedia.</p>}{salesError && <p className="text-sm text-red-800">Ringkasan belum tersedia. Jalankan migration mode penjualan.</p>}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[["Total pembayaran lunas", money(summary?.revenue_paid)], ["Omzet bersih setelah modal", money(summary?.net_revenue_paid)], ["Modal produk terjual", money(summary?.product_cost_paid)], ["Order lunas", String(summary?.orders_paid ?? 0)], ["Menunggu pembayaran", String(summary?.orders_unpaid ?? 0)], ["Bukti perlu dicek", String(summary?.proofs_to_review ?? 0)]].map(([label, value]) => <article key={label} className="min-w-0 rounded-2xl bg-white p-5 shadow-soft"><p className="text-sm text-cocoa/60">{label}</p><p className="mt-2 break-words text-2xl font-extrabold text-jam">{value}</p></article>)}</div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <article className="min-w-0 rounded-2xl bg-white p-4 shadow-soft sm:p-5"><h3 className="font-bold">Omzet bersih · 30 hari terakhir</h3><div className="mt-5 flex min-w-0 items-end gap-2 sm:gap-3">{weekly.map((week, index) => <div key={index} title={`${week.label}: ${money(week.netRevenue)} omzet bersih · ${week.orders} order`} className="flex h-52 min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="max-w-full truncate text-center text-[10px] leading-3 text-cocoa/60">{week.netRevenue ? money(week.netRevenue) : "—"}</span><div className="w-full max-w-16 rounded-t-lg bg-bomb transition-all" style={{ height: `${week.netRevenue ? Math.max(6, week.netRevenue / maxRevenue * 100) : 2}%` }} /><span className="max-w-full truncate whitespace-nowrap text-[10px] text-cocoa/60">{week.label}</span></div>)}</div></article>
        <article className="min-w-0 rounded-2xl bg-white p-4 shadow-soft sm:p-5"><h3 className="font-bold">Varian terjual · order lunas 30 hari</h3>{summary?.top_products?.length ? <div className="mt-4 min-w-0 space-y-3">{summary.top_products.map((item: any, index: number) => <div key={`${item.product_name}-${item.variant_name}`} className="flex min-w-0 justify-between gap-3 border-b border-cocoa/10 pb-2 text-sm"><span className="min-w-0 break-words"><b>{index + 1}. {item.product_name}</b><span className="block break-words text-xs text-cocoa/55">{item.variant_name} · {item.quantity} unit</span></span><span className="shrink-0 text-right"><b className="block">{money(item.net_revenue)}</b><span className="text-xs text-cocoa/55">bersih</span></span></div>)}</div> : <p className="mt-4 text-sm text-cocoa/55">Belum ada penjualan lunas di mode ini.</p>}</article>
      </div>
      <p className="mt-3 text-xs leading-5 text-cocoa/50">Semua order berstatus lunas masuk perhitungan omzet, termasuk order yang ditandai selesai oleh admin. Omzet bersih dikurangi modal produk; ongkir, biaya operasional, dan pajak tidak dihitung. Total order mode ini · 30 hari terakhir: {summary?.orders_total ?? 0}</p>
      <AdminPushSetup />
      <div className="mt-6 grid gap-3 sm:grid-cols-2"><Link href="/admin/pesanan?status=proof_submitted" className="rounded-2xl bg-white p-5 shadow-soft transition hover:-translate-y-0.5"><span className="text-xs font-bold uppercase tracking-widest text-jam">Tindak lanjut</span><h3 className="mt-1 font-bold">Periksa dan kelola pesanan</h3><p className="mt-1 text-sm text-cocoa/60">Lihat CRM, bukti pembayaran, dan progres fulfillment.</p></Link><Link href="/admin/pesanan/buat" className="rounded-2xl bg-white p-5 shadow-soft transition hover:-translate-y-0.5"><span className="text-xs font-bold uppercase tracking-widest text-jam">Pesanan khusus</span><h3 className="mt-1 font-bold">Buat pesanan untuk customer</h3><p className="mt-1 text-sm text-cocoa/60">Siapkan order dan bagikan link pembayaran lewat WhatsApp.</p></Link></div>
    </section>
  </AdminShell>;
}
