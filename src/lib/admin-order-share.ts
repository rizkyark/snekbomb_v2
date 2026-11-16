import { createHash, createHmac } from "node:crypto";
import { normalizePhone } from "@/lib/phone";

export type ShareOrder = {
  id: string;
  order_number: string;
  admin_request_id?: string | null;
  customer_name: string;
  whatsapp: string;
  preorder_date: string;
  order_notes?: string | null;
  subtotal_idr: number | string;
  discount_idr?: number | string;
  voucher_code?: string | null;
  shipping_fee_idr?: number | string;
  additional_fee_idr?: number | string;
  payment_deadline: string;
};
export type ShareOrderItem = { product_name: string; variant_name: string; quantity: number; line_total_idr: number | string };
export type ShareSettings = { bank_name?: string; bank_account_name?: string; bank_account_number?: string };

function secret() {
  const value = process.env.ADMIN_GATE_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!value) throw new Error("Secret server belum diatur.");
  return value;
}

export function createOrderShareToken(order: Pick<ShareOrder, "id" | "admin_request_id">) {
  const scope = order.admin_request_id ? `admin-order:${order.admin_request_id}` : `admin-share:${order.id}`;
  return createHmac("sha256", secret()).update(scope).digest("hex");
}

export function orderShareTokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export function createOrderWhatsAppUrl(order: ShareOrder, items: ShareOrderItem[], settings: ShareSettings, orderUrl: string) {
  const deliveryDate = new Date(`${order.preorder_date}T00:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const deadline = new Date(order.payment_deadline).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" });
  const itemLines = items.map((item) => `- *${item.product_name}*\n  ${item.variant_name} x ${item.quantity}: ${rupiah(Number(item.line_total_idr))}`);
  const itemSubtotal = items.reduce((sum, item) => sum + Number(item.line_total_idr), 0);
  const text = [
    `Hai Kak ${order.customer_name}, terima kasih sudah memesan di Snek Bomb.`,
    "",
    "Berikut rincian pesanannya:",
    ...itemLines,
    "",
    `Subtotal produk: ${rupiah(itemSubtotal)}`,
    ...(Number(order.discount_idr ?? 0) > 0 ? [`Voucher${order.voucher_code ? ` ${order.voucher_code}` : ""}: -${rupiah(Number(order.discount_idr))}`] : []),
    ...(Number(order.shipping_fee_idr ?? 0) > 0 ? [`Ongkir: ${rupiah(Number(order.shipping_fee_idr))}`] : []),
    ...(Number(order.additional_fee_idr ?? 0) > 0 ? [`Biaya tambahan: ${rupiah(Number(order.additional_fee_idr))}`] : []),
    "--------------------------------",
    `*TOTAL PEMBAYARAN: ${rupiah(Number(order.subtotal_idr))}*`,
    "--------------------------------",
    "",
    `Tanggal pengiriman: ${deliveryDate}`,
    ...(order.order_notes ? [`Catatan: ${order.order_notes}`] : []),
    `Nomor pesanan: *${order.order_number}*`,
    "",
    "Pembayaran dapat ditransfer ke rekening berikut:",
    `Bank: *${settings.bank_name || "Belum tersedia"}*`,
    `No. rekening: *${settings.bank_account_number || "Belum tersedia"}*`,
    `Atas nama: *${settings.bank_account_name || "Belum tersedia"}*`,
    "",
    `Mohon lakukan pembayaran sebelum *${deadline}*.`,
    "Setelah transfer, unggah bukti pembayaran melalui tautan berikut:",
    orderUrl,
    "",
    "Admin akan memeriksa pembayaran dan mengonfirmasi pesanan. Jika ada pertanyaan, silakan balas pesan ini. Terima kasih!",
  ].join("\n");
  const url = new URL(`https://wa.me/${normalizePhone(order.whatsapp)}`);
  url.searchParams.set("text", text);
  return url.toString();
}

export function orderShareUrl(order: ShareOrder, token: string, origin: string) {
  return new URL(`/pesanan/${order.order_number}?token=${encodeURIComponent(token)}`, origin).toString();
}
