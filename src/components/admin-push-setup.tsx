"use client";

import { useState } from "react";

function decodeBase64Url(value: string) {
  const padded = value + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function AdminPushSetup() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  async function enableNotifications() {
    setBusy(true);
    setMessage("");
    try {
      if (!publicKey) throw new Error("Push belum dikonfigurasi. Tambahkan VAPID keys di environment.");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        throw new Error("Browser ini belum mendukung push notification.");
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Izin notifikasi belum diberikan.");
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeBase64Url(publicKey) });
      const response = await fetch("/api/admin/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Pengaturan notifikasi gagal disimpan.");
      setMessage("Notifikasi pesanan aktif di perangkat ini.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Notifikasi belum dapat diaktifkan.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-6 rounded-2xl border border-cocoa/10 bg-white p-5 shadow-soft">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-bold">Notifikasi pesanan di perangkat ini</h3><p className="mt-1 text-sm text-cocoa/60">Aktifkan agar admin menerima push saat pesanan baru masuk.</p></div>
      <button type="button" disabled={busy || !publicKey} onClick={enableNotifications} className="rounded-full bg-jam px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Mengaktifkan…" : "Aktifkan notifikasi"}</button>
    </div>
    {!publicKey && <p className="mt-3 text-xs text-cocoa/55">VAPID belum diatur. Email tetap dapat berjalan secara terpisah.</p>}
    {message && <p role="status" className="mt-3 text-sm text-cocoa/75">{message}</p>}
  </div>;
}
