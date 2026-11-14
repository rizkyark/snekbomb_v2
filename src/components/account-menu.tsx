"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

type AccountMenuProps = { email: string | null; isAdmin?: boolean };

export function AccountMenu({ email, isAdmin = false }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function signOut() {
    setBusy(true);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) {
      const supabase = createBrowserClient(url, key, { cookieOptions: { maxAge: 365 * 24 * 60 * 60, sameSite: "lax", secure: window.location.protocol === "https:" }, auth: { persistSession: true, autoRefreshToken: true } });
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setError("Belum berhasil keluar. Coba lagi.");
        setBusy(false);
        return;
      }
    }
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  if (!email) return <div className="flex items-center gap-1 sm:gap-2">
    <Link href="/login" className="rounded-full px-2 py-2 text-xs font-bold text-jam transition hover:bg-jam/5 sm:px-3 sm:text-sm">Masuk</Link>
    <Link href="/register" className="rounded-full bg-bomb px-3 py-2 text-xs font-bold text-cocoa transition hover:bg-bomb/80 sm:px-4 sm:text-sm">Daftar</Link>
  </div>;

  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(email)}&background=6F2935&color=FFF8E9&bold=true&size=96&rounded=true`;
  return <div className="relative">
    <button type="button" aria-label="Buka menu akun" aria-expanded={open} onClick={() => setOpen(!open)} className="grid h-10 w-10 overflow-hidden rounded-full border-2 border-bomb bg-jam shadow-sm transition hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-jam/20">
      <img src={avatarUrl} alt="Foto profil" className="h-full w-full rounded-full object-cover" />
    </button>
    {open && <>
      <button type="button" aria-label="Tutup menu akun" onClick={() => setOpen(false)} className="fixed inset-0 z-30 cursor-default" />
      <div className="absolute right-0 z-40 mt-3 w-56 rounded-2xl border border-cocoa/10 bg-white p-2 shadow-xl">
        <p className="truncate px-3 py-2 text-xs text-cocoa/55">{email}</p>
        <Link href="/cek-pesanan" onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-cocoa transition hover:bg-vanilla">Cek pesanan</Link>
        {isAdmin && <Link href="/admin" onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-cocoa transition hover:bg-vanilla">Dashboard admin</Link>}
        {error && <p role="alert" className="px-3 py-2 text-xs text-red-700">{error}</p>}
        <button type="button" disabled={busy} onClick={signOut} className="mt-1 w-full rounded-xl px-3 py-2.5 text-left text-sm font-bold text-jam transition hover:bg-jam/5 disabled:opacity-60">{busy ? "Keluar…" : "Keluar"}</button>
      </div>
    </>}
  </div>;
}
