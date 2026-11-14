"use client";

import { useState } from "react";

export function AdminOrderPushTestButton({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function sendTest() {
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/test-push`, { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Push tes gagal dikirim.");
      setMessage(result.message ?? "Push tes berhasil dikirim ke perangkat ini.");
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Push tes gagal dikirim.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" onClick={sendTest} disabled={busy} className="rounded-full border border-jam/30 px-4 py-2 text-sm font-bold text-jam disabled:opacity-50">
      {busy ? "Mengirim push…" : "Tes push admin"}
    </button>
    {message && <p role="status" className={`w-full text-xs ${failed ? "text-red-800" : "text-green-800"}`}>{message}</p>}
  </div>;
}
