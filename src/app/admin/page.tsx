import { redirect } from "next/navigation";
import Link from "next/link";
import { cookies } from "next/headers";
import { createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";
import { formatRupiah } from "@/lib/format";
import { AdminSuccessNotice } from "@/components/admin-success-notice";
import { reviewPayment, setRole, signOut, updateFulfillment, saveStoreSettings, saveProductionDay, removeProductionDay, setOperatingMode } from "./actions";

export const dynamic = "force-dynamic";
const amount = (value: unknown) => formatRupiah(Number(value ?? 0));

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ success?: string }> }) {
  const { success } = await searchParams;
  const db = await createSupabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/");
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") redirect("/");
  const jar = await cookies();
  if (!isValidAdminGate(jar.get(ADMIN_GATE_COOKIE)?.value, user.id)) redirect("/akses-admin");

  const [{ data: settings, error: settingsError }, { data: days }] = await Promise.all([
    db.from("store_settings").select("*").eq("id", true).single(),
    db.from("production_days").select("*").order("date"),
  ]);
  const mode = settings?.operating_mode === "production" ? "production" : "dev";
  const [{ data: orders, error: orderError }, { data: sales, error: salesError }] = await Promise.all([
    db.from("orders").select("*,order_items(*),payment_proofs(*)").eq("operating_mode", mode).order("created_at", { ascending: false }).limit(100),
    db.rpc("admin_sales_summary", { p_mode: mode }),
  ]);
  const proofPaths = (orders ?? []).flatMap((o: any) => o.payment_proofs.map((p: any) => p.storage_path));
  const signed = new Map<string, string>();
  if (proofPaths.length) {
    const { data } = await db.storage.from("payment-proofs").createSignedUrls(proofPaths, 300);
    (data ?? []).forEach((item: any) => { if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl); });
  }
  const daily = (sales?.daily ?? []) as { date: string; revenue: number | string; orders: number | string }[];
  const formatDay = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
  };
  const weekly = Array.from({ length: Math.ceil(daily.length / 7) }, (_, index) => {
    const days = daily.slice(index * 7, index * 7 + 7);
    return {
      label: days.length ? `${formatDay(days[0].date)}–${formatDay(days[days.length - 1].date)}` : "",
      revenue: days.reduce((sum, day) => sum + Number(day.revenue), 0),
      orders: days.reduce((sum, day) => sum + Number(day.orders), 0),
    };
  });
  const maxRevenue = Math.max(1, ...weekly.map((week) => week.revenue));

  return <main className="min-h-screen bg-vanilla px-4 py-7 md:px-8">
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-jam">Snek Bomb</p><h1 className="display text-3xl font-bold">Dashboard admin</h1><p className="mt-1 text-sm text-cocoa/60">{user.email}</p></div><div className="flex items-center gap-2"><Link href="/" className="rounded-full bg-bomb px-4 py-2 text-sm font-bold text-cocoa transition hover:bg-bomb/80">Kembali ke toko</Link><form action={signOut}><button className="rounded-full border border-cocoa/15 bg-white px-4 py-2 text-sm font-bold">Keluar</button></form></div></header>
    <AdminSuccessNotice message={success ?? null} />

    <section className="mx-auto mt-7 max-w-6xl rounded-2xl border border-cocoa/10 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-jam">Mode website</p><h2 className="mt-1 text-xl font-extrabold">{mode === "dev" ? "Development" : "Production"}</h2><p className="mt-1 max-w-xl text-sm leading-6 text-cocoa/60">Order baru akan masuk ke mode yang dipilih. Order lama tetap berada di mode saat order dibuat.</p></div>
        <form action={setOperatingMode} className="flex flex-wrap items-center gap-2"><select name="operating_mode" defaultValue={mode} className="rounded-xl border border-cocoa/15 px-4 py-3"><option value="dev">Development</option><option value="production">Production</option></select><button className="rounded-full bg-jam px-5 py-3 text-sm font-bold text-white">Ganti mode</button></form>
      </div>
      {settingsError && <p className="mt-3 text-sm text-red-800">Pengaturan mode belum tersedia. Jalankan migration mode penjualan.</p>}
    </section>

    <section className="mx-auto mt-7 max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-jam">Ringkasan {mode === "dev" ? "development" : "production"}</p><h2 className="display mt-1 text-2xl font-bold">Penjualan</h2></div>{salesError && <p className="text-sm text-red-800">Ringkasan belum tersedia. Jalankan migration mode penjualan.</p>}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["Omzet lunas", amount(sales?.revenue_paid)], ["Order lunas", String(sales?.orders_paid ?? 0)], ["Menunggu pembayaran", String(sales?.orders_unpaid ?? 0)], ["Bukti perlu dicek", String(sales?.proofs_to_review ?? 0)]].map(([label, value]) => <article key={label} className="rounded-2xl bg-white p-5 shadow-soft"><p className="text-sm text-cocoa/60">{label}</p><p className="mt-2 text-2xl font-extrabold text-jam">{value}</p></article>)}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <article className="rounded-2xl bg-white p-5 shadow-soft">
          <h3 className="font-bold">Omzet lunas · 30 hari terakhir</h3>
          <div className="mt-5 flex h-52 items-end gap-3">
            {weekly.map((week, index) => (
              <div key={index} title={`${week.label}: ${amount(week.revenue)} · ${week.orders} order`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                <span className="max-w-full truncate text-center text-[10px] leading-3 text-cocoa/60">{week.revenue ? amount(week.revenue) : "—"}</span>
                <div className="w-full max-w-16 rounded-t-lg bg-bomb transition-all" style={{ height: `${week.revenue ? Math.max(6, week.revenue / maxRevenue * 100) : 2}%` }} />
                <span className="whitespace-nowrap text-[10px] text-cocoa/60">{week.label}</span>
              </div>
            ))}
          </div>
        </article>
        <article className="rounded-2xl bg-white p-5 shadow-soft"><h3 className="font-bold">Produk terjual · order lunas 30 hari</h3>{sales?.top_products?.length ? <div className="mt-4 space-y-3">{sales.top_products.map((item: any, index: number) => <div key={`${item.product_name}-${item.variant_name}`} className="flex justify-between gap-3 border-b border-cocoa/10 pb-2 text-sm"><span><b>{index + 1}. {item.product_name}</b><span className="block text-xs text-cocoa/55">{item.variant_name} · {item.quantity} unit</span></span><b>{amount(item.revenue)}</b></div>)}</div> : <p className="mt-4 text-sm text-cocoa/55">Belum ada penjualan lunas di mode ini.</p>}</article>
      </div>
      <p className="mt-3 text-xs text-cocoa/50">Total order mode ini · 30 hari terakhir: {sales?.orders_total ?? 0}</p>
    </section>

    <section className="mx-auto mt-7 max-w-6xl rounded-2xl bg-white p-5 shadow-soft"><h2 className="text-lg font-bold">Kelola akses admin</h2><p className="mt-1 text-sm text-cocoa/60">Email harus sudah mendaftar terlebih dahulu. Pendaftaran baru tidak otomatis mendapat role admin.</p><form action={setRole} className="mt-4 flex flex-col gap-3 sm:flex-row"><input required type="email" name="email" placeholder="email@contoh.com" className="min-w-0 flex-1 rounded-xl border border-cocoa/15 px-4 py-3"/><select name="role" className="rounded-xl border border-cocoa/15 px-4 py-3"><option value="admin">Jadikan admin</option><option value="customer">Cabut akses admin</option></select><button className="rounded-full bg-jam px-5 py-3 font-bold text-white">Simpan role</button></form></section>

    <section className="mx-auto mt-7 grid max-w-6xl gap-5 lg:grid-cols-2"><div className="rounded-2xl bg-white p-5 shadow-soft"><h2 className="text-lg font-bold">Pengaturan toko & pembayaran</h2><form action={saveStoreSettings} className="mt-4 space-y-3"><div className="grid grid-cols-2 gap-3"><label className="text-sm">Lead time (hari)<input name="min_lead_days" type="number" min="0" defaultValue={settings?.min_lead_days??7} className="mt-1 w-full rounded-xl border px-3 py-2"/></label><label className="text-sm">Batas bayar (jam)<input name="payment_deadline_hours" type="number" min="1" defaultValue={settings?.payment_deadline_hours??24} className="mt-1 w-full rounded-xl border px-3 py-2"/></label></div><p className="text-xs text-cocoa/55">Metode pemenuhan dikonfirmasi manual setelah order melalui WhatsApp.</p><div className="grid gap-3 sm:grid-cols-2">{[["bank_name","Bank",settings?.bank_name],["bank_account_name","Nama pemilik rekening",settings?.bank_account_name],["bank_account_number","Nomor rekening",settings?.bank_account_number],["whatsapp_number","Nomor WhatsApp",settings?.whatsapp_number]].map(([name,label,value])=><label key={name} className="text-sm">{label}<input name={name} required defaultValue={value??""} className="mt-1 w-full rounded-xl border px-3 py-2"/></label>)}</div><button className="rounded-full bg-jam px-5 py-2 font-bold text-white">Simpan pengaturan</button></form></div><div className="rounded-2xl bg-white p-5 shadow-soft"><h2 className="text-lg font-bold">Tanggal & kapasitas produksi</h2><p className="mt-1 text-xs text-cocoa/55">Kuota belum diwajibkan untuk checkout; tanggal di sini tidak membatasi order.</p><form action={saveProductionDay} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Tanggal<input required type="date" name="date" className="mt-1 w-full rounded-xl border px-3 py-2"/></label><label className="text-sm">Kapasitas (unit)<input required type="number" name="capacity_units" min="0" className="mt-1 w-full rounded-xl border px-3 py-2"/></label><label className="text-sm sm:col-span-2">Catatan<input name="note" maxLength={200} className="mt-1 w-full rounded-xl border px-3 py-2"/></label><label className="text-sm sm:col-span-2"><input type="checkbox" name="closed"/> Tutup tanggal ini</label><button className="rounded-full bg-jam px-5 py-2 font-bold text-white sm:col-span-2">Simpan tanggal</button></form><div className="mt-5 space-y-2">{(days??[]).map((day:any)=><div key={day.date} className="flex items-center justify-between rounded-xl bg-vanilla px-3 py-2 text-sm"><span>{day.date} · kapasitas {day.capacity_units}{day.closed?" · tutup":""}</span><form action={removeProductionDay}><input type="hidden" name="date" value={day.date}/><button className="font-bold text-jam underline">Hapus</button></form></div>)}</div></div></section>

    <section className="mx-auto mt-7 max-w-6xl"><h2 className="mb-4 text-xl font-bold">Pesanan terbaru · {mode === "dev" ? "Development" : "Production"}</h2>{orderError&&<p className="rounded-xl bg-red-50 p-4 text-red-800">{orderError.message}</p>}{!orders?.length&&!orderError&&<p className="rounded-2xl bg-white p-7 text-center text-cocoa/60">Belum ada pesanan pada mode ini.</p>}<div className="space-y-5">{(orders??[]).map((order:any)=><article key={order.id} className="rounded-2xl bg-white p-5 shadow-soft"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-extrabold">{order.order_number}</h3><p className="text-sm text-cocoa/60">{order.customer_name} · {order.whatsapp} · {new Date(order.created_at).toLocaleString("id-ID")}</p></div><div className="text-right"><p className="font-bold">{amount(order.subtotal_idr)}</p><p className="text-sm">Pembayaran: {order.payment_status} · Pesanan: {order.fulfillment_status}</p></div></div><div className="my-4 space-y-1 border-y border-cocoa/10 py-3 text-sm">{order.order_items.map((item:any)=><p key={item.id}>{item.quantity}× {item.product_name} — {item.variant_name} ({amount(item.line_total_idr)})</p>)}<p>Tanggal: {order.preorder_date} · Pemenuhan: {order.fulfillment??"belum dikonfirmasi"}</p>{order.delivery_address&&<p>Alamat: {order.delivery_address}</p>}{order.order_notes&&<p>Catatan: {order.order_notes}</p>}</div>{order.payment_proofs.length>0?<div className="flex flex-wrap gap-3">{order.payment_proofs.map((proof:any)=><a key={proof.id} href={signed.get(proof.storage_path)} target="_blank" rel="noreferrer" className="rounded-full bg-bomb/40 px-4 py-2 text-sm font-bold">Lihat bukti · {new Date(proof.submitted_at).toLocaleString("id-ID")}</a>)}</div>:<p className="text-sm text-cocoa/50">Belum ada bukti transfer.</p>}{order.payment_status==="proof_submitted"&&<form action={reviewPayment} className="mt-4 flex flex-col gap-3 sm:flex-row"><input type="hidden" name="order_id" value={order.id}/><input name="note" placeholder="Catatan verifikasi (opsional)" className="min-w-0 flex-1 rounded-xl border border-cocoa/15 px-4 py-2"/><button name="decision" value="paid" className="rounded-full bg-green-700 px-4 py-2 font-bold text-white">Tandai lunas</button><button name="decision" value="rejected" className="rounded-full bg-jam px-4 py-2 font-bold text-white">Tolak bukti</button></form>}<form action={updateFulfillment} className="mt-4 flex flex-wrap items-center gap-3"><input type="hidden" name="order_id" value={order.id}/><label className="text-sm font-semibold">Status pesanan<select name="fulfillment_status" defaultValue={order.fulfillment_status} className="ml-2 rounded-xl border border-cocoa/15 px-3 py-2">{[["received","Diterima"],["in_production","Dalam produksi"],["ready","Siap"],["completed","Selesai"],["cancelled","Dibatalkan"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button className="rounded-full border border-cocoa/15 px-4 py-2 text-sm font-bold">Perbarui</button></form></article>)}</div></section>
  </main>;
}
