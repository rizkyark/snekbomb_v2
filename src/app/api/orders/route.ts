import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "@/lib/rate-limit";
import { notifyAdminOfOrder } from "@/lib/order-email";
import { notifyAdminsOfOrder } from "@/lib/order-push";
import { normalizePhone } from "@/lib/phone";
import { isAllowedPreorderDate, getPreorderSchedule } from "@/lib/preorder-schedule";
const schema = z.object({ customer_name: z.string().trim().min(2).max(100), whatsapp: z.string().regex(/^\+?[0-9\s()-]{8,20}$/), fulfillment: z.enum(["pickup", "delivery"]).nullable().optional(), delivery_address: z.string().max(500).optional(), order_notes: z.string().max(1000).optional(), preorder_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), voucher_code: z.string().trim().max(32).nullable().optional(), items: z.array(z.object({ variant_id: z.string().uuid(), quantity: z.number().int().min(1).max(50) })).min(1).max(20) });
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`order:${ip}`, 5, 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data pesanan belum lengkap atau tidak valid." }, { status: 400 });
  if (!isAllowedPreorderDate(parsed.data.preorder_date)) {
    const schedule = getPreorderSchedule();
    return NextResponse.json({ error: `Tanggal pengiriman harus Minggu atau Senin setelah produksi Sabtu (${schedule.productionLabel}). Muat ulang checkout untuk melihat pilihan terbaru.` }, { status: 400 });
  }
  try {
    const db = createSupabaseAdmin();
    const token = randomBytes(32).toString("hex");
    const orderNumber = `SB-${new Date().toISOString().slice(0,10).replaceAll("-","")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const { error } = await db.rpc("create_guest_order_with_voucher", { p_order_number: orderNumber, p_access_token_hash: createHash("sha256").update(token).digest("hex"), p_customer_name: parsed.data.customer_name, p_whatsapp: normalizePhone(parsed.data.whatsapp), p_fulfillment: parsed.data.fulfillment ?? null, p_delivery_address: parsed.data.delivery_address ?? "", p_order_notes: parsed.data.order_notes ?? "", p_preorder_date: parsed.data.preorder_date, p_items: parsed.data.items, p_voucher_code: parsed.data.voucher_code ?? null });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    const { data: order } = await db.from("orders").select("id,customer_name,whatsapp,preorder_date,subtotal_idr,payment_deadline,order_notes").eq("order_number", orderNumber).single();
    const { data: orderItems } = order ? await db.from("order_items").select("product_name,variant_name,quantity,line_total_idr").eq("order_id", order.id) : { data: null };
    if (order) {
      const notification = { orderNumber, customerName: order.customer_name, phone: order.whatsapp, preorderDate: order.preorder_date, total: order.subtotal_idr, paymentDeadline: order.payment_deadline, notes: order.order_notes };
      const items = (orderItems ?? []).map((item) => ({ productName: item.product_name, variantName: item.variant_name, quantity: item.quantity, lineTotal: item.line_total_idr }));
      await Promise.all([notifyAdminOfOrder(notification, items), notifyAdminsOfOrder({ orderNumber, customerName: order.customer_name, total: order.subtotal_idr })]);
    }
    return NextResponse.json({ orderNumber, token }, { status: 201 });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Pesanan belum dapat diproses." }, { status: 503 }); }
}
