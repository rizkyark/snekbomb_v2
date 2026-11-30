import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/admin/actions";

const links = [
  ["overview", "/admin", "Ringkasan"],
  ["orders", "/admin/pesanan", "Pesanan / CRM"],
  ["customers", "/admin/pelanggan", "Pelanggan"],
  ["products", "/admin/produk", "Produk"],
  ["seo", "/admin/seo", "SEO situs"],
  ["vouchers", "/admin/voucher", "Voucher"],
  ["create", "/admin/pesanan/buat", "Buat pesanan"],
  ["production", "/admin/produksi", "Daftar produksi"],
  ["settings", "/admin/pengaturan", "Pengaturan"],
] as const;

export function AdminShell({ active, email, children }: { active: typeof links[number][0]; email?: string; children: ReactNode }) {
  return <main className="min-h-screen min-w-0 bg-vanilla px-4 py-6 md:px-8 md:py-8">
    <header className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-jam">Snek Bomb</p><h1 className="display text-3xl font-bold">Admin</h1>{email && <p className="mt-1 break-all text-sm text-cocoa/60">{email}</p>}</div>
        <div className="flex max-w-full flex-wrap items-center gap-2"><Link href="/" className="rounded-full bg-bomb px-4 py-2 text-sm font-bold text-cocoa transition hover:bg-bomb/80">Kembali ke toko</Link><form action={signOut}><button className="rounded-full border border-cocoa/15 bg-white px-4 py-2 text-sm font-bold">Keluar</button></form></div>
      </div>
      <nav aria-label="Navigasi admin" className="mt-5 flex gap-2 overflow-x-auto pb-2">{links.map(([key, href, label]) => <Link key={key} href={href} aria-current={active === key ? "page" : undefined} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${active === key ? "bg-jam text-white" : "border border-cocoa/15 bg-white text-cocoa hover:border-jam/40"}`}>{label}</Link>)}</nav>
    </header>
    {children}
  </main>;
}
