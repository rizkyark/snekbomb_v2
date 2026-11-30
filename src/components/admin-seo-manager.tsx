"use client";

import { useState } from "react";
import type { SiteSeoSettings } from "@/lib/site-seo";

const inputClass = "mt-1 w-full rounded-xl border border-cocoa/15 bg-white px-3 py-3 text-sm";

export function AdminSeoManager({ initialSettings }: { initialSettings: SiteSeoSettings }) {
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/seo", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "SEO gagal disimpan.");
      setMessage("Pengaturan SEO berhasil disimpan. Metadata akan digunakan pada kunjungan berikutnya.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "SEO gagal disimpan."); }
    finally { setBusy(false); }
  }

  return <form onSubmit={save} className="mt-5 grid min-w-0 gap-4 sm:grid-cols-2">
    <label className="text-sm font-semibold">Nama situs<input required maxLength={80} value={settings.site_name} onChange={(e) => setSettings({ ...settings, site_name: e.target.value })} className={inputClass}/><span className="mt-1 block text-xs font-normal text-cocoa/50">Dipakai untuk identitas Open Graph dan template judul.</span></label>
    <label className="text-sm font-semibold">Judul SEO beranda<input required maxLength={70} value={settings.home_title} onChange={(e) => setSettings({ ...settings, home_title: e.target.value })} className={inputClass}/><span className="mt-1 block text-xs font-normal text-cocoa/50">{settings.home_title.length}/70 karakter.</span></label>
    <label className="text-sm font-semibold sm:col-span-2">Deskripsi SEO beranda<textarea required maxLength={170} rows={3} value={settings.home_description} onChange={(e) => setSettings({ ...settings, home_description: e.target.value })} className={inputClass}/><span className="mt-1 block text-xs font-normal text-cocoa/50">Ringkasan yang dapat dipakai mesin pencari dan pratinjau tautan · {settings.home_description.length}/170 karakter.</span></label>
    <label className="text-sm font-semibold sm:col-span-2">Gambar saat tautan dibagikan<input maxLength={500} value={settings.social_image_path} onChange={(e) => setSettings({ ...settings, social_image_path: e.target.value })} placeholder="/images/logo/logo.jpeg" className={inputClass}/><span className="mt-1 block text-xs font-normal text-cocoa/50">Gunakan path dalam folder public seperti <code>/images/logo/logo.jpeg</code> atau URL HTTPS.</span></label>
    <label className="text-sm font-semibold sm:col-span-2">Alt text gambar<input required maxLength={200} value={settings.social_image_alt} onChange={(e) => setSettings({ ...settings, social_image_alt: e.target.value })} placeholder="Logo Snek Bomb" className={inputClass}/><span className="mt-1 block text-xs font-normal text-cocoa/50">Deskripsikan isi gambar dengan singkat; teks ini dipakai pembaca layar dan metadata Open Graph. {settings.social_image_alt.length}/200 karakter.</span></label>
    <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button disabled={busy} className="rounded-full bg-jam px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan SEO situs"}</button>{message && <p role="status" className="text-sm text-green-800">{message}</p>}{error && <p role="alert" className="text-sm text-red-800">{error}</p>}</div>
    <p className="text-xs leading-5 text-cocoa/55 sm:col-span-2">Metadata produk diatur terpisah melalui menu Produk. Perubahan judul/deskripsi tidak menjamin Google langsung menampilkan snippet yang sama; Google menentukan tampilan hasil pencarian.</p>
  </form>;
}
