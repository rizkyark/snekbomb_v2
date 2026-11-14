import { formatRupiah } from "@/lib/format";

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => entities[char]);

export async function notifyAdminOfOrder(order: {
  orderNumber: string; customerName: string; phone: string; preorderDate: string;
  total: number; paymentDeadline: string; notes: string;
}, items: { productName: string; variantName: string; quantity: number; lineTotal: number }[]): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY belum diatur." };
  const to = (process.env.ADMIN_NOTIFICATION_EMAIL ?? "rizkyark99@gmail.com")
    .split(/[;,\n]/)
    .map((email) => email.trim())
    .filter((email, index, emails) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && emails.indexOf(email) === index);
  if (to.length === 0) {
    console.error("Notifikasi email order dilewati: ADMIN_NOTIFICATION_EMAIL tidak berisi alamat valid.");
    return { ok: false, error: "ADMIN_NOTIFICATION_EMAIL tidak berisi alamat yang valid." };
  }
  const from = process.env.EMAIL_FROM ?? "Snek Bomb <onboarding@resend.dev>";
  const lines = items.map((item) => `<li>${item.quantity} × ${escapeHtml(item.productName)} — ${escapeHtml(item.variantName)}: ${formatRupiah(item.lineTotal)}</li>`).join("");
  const html = `<h2>Pesanan baru ${escapeHtml(order.orderNumber)}</h2><p><b>Pelanggan:</b> ${escapeHtml(order.customerName)}<br><b>WhatsApp:</b> ${escapeHtml(order.phone)}<br><b>Tanggal diminta:</b> ${escapeHtml(order.preorderDate)}<br><b>Batas transfer:</b> ${escapeHtml(new Date(order.paymentDeadline).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }))}</p><ul>${lines}</ul><p><b>Total:</b> ${formatRupiah(order.total)}</p>${order.notes ? `<p><b>Catatan:</b><br>${escapeHtml(order.notes).replace(/\n/g, "<br>")}</p>` : ""}<p>Pemenuhan belum ditentukan. Hubungi pelanggan melalui WhatsApp untuk konfirmasi.</p>`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject: `Pesanan baru ${order.orderNumber}`, html }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      const responseText = await response.text();
      let providerName = "";
      let providerMessage = "";
      try {
        const detail = JSON.parse(responseText) as { name?: unknown; message?: unknown; error?: unknown };
        providerName = typeof detail.name === "string" ? detail.name : "";
        providerMessage = typeof detail.message === "string" ? detail.message : typeof detail.error === "string" ? detail.error : "";
      } catch {
        providerMessage = responseText.slice(0, 500);
      }
      console.error("Notifikasi email order gagal dikirim:", JSON.stringify({ status: response.status, type: providerName || undefined, message: providerMessage || undefined }));
      const detail = providerMessage ? ` Resend: ${providerMessage.slice(0, 500)}` : " Buka Logs di dashboard Resend untuk melihat alasan lengkap.";
      return { ok: false, error: `Resend menolak email (HTTP ${response.status}).${detail}` };
    }
    return { ok: true };
  } catch (error) {
    console.error("Layanan email notifikasi tidak dapat dijangkau:", error instanceof Error ? error.message : "unknown error");
    return { ok: false, error: "Layanan email tidak dapat dijangkau. Coba lagi beberapa saat." };
  }
}
