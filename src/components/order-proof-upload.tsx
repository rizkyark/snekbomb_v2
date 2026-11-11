"use client";

import { useState } from "react";

export function OrderProofUpload({ orderNumber, token }: { orderNumber: string; token: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    const body = new FormData();
    body.append("token", token);
    body.append("file", file);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/proof`, { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Upload gagal.");
      setDone(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload gagal.");
    } finally {
      setBusy(false);
    }
  }

  if (done) return <div role="status" className="mt-6 rounded-2xl bg-green-50 p-5 text-sm leading-6 text-green-900"><b>Bukti transfer berhasil dikirim.</b><br/>Admin akan memeriksanya dan memperbarui status pembayaran pesanan.</div>;

  return <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl bg-vanilla p-5">
    <label className="block text-sm font-bold">Pilih bukti transfer<input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-3 block w-full text-sm"/></label>
    <p className="text-xs leading-5 text-cocoa/55">Format JPG, PNG, WebP, atau PDF. Maksimal 5 MB. Tautan upload ini berlaku 15 menit.</p>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <button disabled={busy || !file} className="w-full rounded-full bg-jam px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? "Mengunggah…" : "Kirim bukti transfer"}</button>
  </form>;
}
