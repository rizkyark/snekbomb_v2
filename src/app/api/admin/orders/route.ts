import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";
import { rateLimit } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/phone";
import { getJakartaToday } from "@/lib/preorder-schedule";
import { createOrderShareToken, createOrderWhatsAppUrl, orderShareUrl, orderShareTokenHash, type ShareOrder, type ShareOrderItem, type ShareSettings } from "@/lib/admin-order-share";

const schema = z.object({
  request_id: z.string().uuid(),
  customer_name: z.string().trim().min(2).max(100),
  whatsapp: z.string().regex(/^\+?[0-9\s()-]{8,20}$/),
  preorder_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  order_notes: z.string().max(1000).optional(),
  shipping_fee_idr: z.number().int().min(0).max(1_000_000_000).default(0),
  additional_fee_idr: z.number().int().min(0).max(1_000_000_000).default(0),
  voucher_code: z.string().trim().max(32).nullable().optional(),
  items: z.array(z.object({ variant_id: z.string().uuid(), quantity: z.number().int().min(1).max(50) })).min(1).max(20),
});

export async function POST(req: NextRequest) {
  const session = await createSupabaseServer();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  const { data: profile } = await session.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  if (!isValidAdminGate(req.cookies.get(ADMIN_GATE_COOKIE)?.value, user.id)) return NextResponse.json({ error: "Masukkan PIN admin terlebih dahulu." }, { status: 403 });
  if (!rateLimit(`admin-create-order:${user.id}`, 20, 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data pesanan belum lengkap atau tidak valid." }, { status: 400 });
  const today = getJakartaToday();
  if (parsed.data.preorder_date < today) return NextResponse.json({ error: `Tanggal pengiriman tidak boleh sebelum hari ini (${today}).` }, { status: 400 });

  try {
    const db = createSupabaseAdmin();
    const { data: existing } = await db.from("orders").select("order_number").eq("admin_request_id", parsed.data.request_id).maybeSingle();
    const token = createOrderShareToken({ id: "", admin_request_id: parsed.data.request_id });
    const orderNumber = existing?.order_number ?? `SB-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const { data: order, error } = await db.rpc("create_admin_order_with_voucher", {
      p_request_id: parsed.data.request_id,
      p_order_number: orderNumber,
      p_access_token_hash: orderShareTokenHash(token),
      p_customer_name: parsed.data.customer_name,
      p_whatsapp: normalizePhone(parsed.data.whatsapp),
      p_preorder_date: parsed.data.preorder_date,
      p_order_notes: parsed.data.order_notes ?? "",
      p_items: parsed.data.items,
      p_shipping_fee_idr: parsed.data.shipping_fee_idr,
      p_additional_fee_idr: parsed.data.additional_fee_idr,
      p_voucher_code: parsed.data.voucher_code ?? null,
    }).single();
    if (error || !order) return NextResponse.json({ error: error?.message ?? "Pesanan belum dapat dibuat." }, { status: 400 });
    const createdOrder = order as unknown as ShareOrder;

    const [{ data: items }, { data: settings }] = await Promise.all([
      db.from("order_items").select("product_name,variant_name,quantity,line_total_idr").eq("order_id", createdOrder.id),
      db.from("store_settings").select("bank_name,bank_account_name,bank_account_number").eq("id", true).single(),
    ]);
    const orderItems = (items ?? []) as unknown as ShareOrderItem[];
    const bankDetails = (settings ?? {}) as unknown as ShareSettings;
    const orderUrl = orderShareUrl(createdOrder, token, req.nextUrl.origin);
    const whatsappUrl = createOrderWhatsAppUrl(createdOrder, orderItems, bankDetails, orderUrl);
    return NextResponse.json({ orderNumber: createdOrder.order_number, orderUrl, whatsappUrl, total: Number(createdOrder.subtotal_idr), discount: Number((createdOrder as any).discount_idr ?? 0), voucherCode: (createdOrder as any).voucher_code ?? null }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Pesanan belum dapat diproses." }, { status: 503 });
  }
}
