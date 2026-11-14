import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";
import { normalizePhone } from "@/lib/phone";
import { getMinimumAdminOrderDate } from "@/lib/preorder-schedule";

const schema = z.object({
  customer_name: z.string().trim().min(2).max(100),
  whatsapp: z.string().regex(/^\+?[0-9\s()-]{8,20}$/),
  preorder_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  order_notes: z.string().max(1000).optional(),
  shipping_fee_idr: z.number().int().min(0).max(1_000_000_000).default(0),
  additional_fee_idr: z.number().int().min(0).max(1_000_000_000).default(0),
  items: z.array(z.object({ variant_id: z.string().uuid(), quantity: z.number().int().min(1).max(50) })).min(1).max(20),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  const session = await createSupabaseServer();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  const { data: profile } = await session.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  if (!isValidAdminGate(req.cookies.get(ADMIN_GATE_COOKIE)?.value, user.id)) return NextResponse.json({ error: "Masukkan PIN admin terlebih dahulu." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data pesanan belum lengkap atau tidak valid." }, { status: 400 });
  const minimumDate = getMinimumAdminOrderDate();
  if (parsed.data.preorder_date < minimumDate) return NextResponse.json({ error: `Tanggal pengiriman pesanan khusus paling cepat ${minimumDate} (minimal 7 hari dari hari ini).` }, { status: 400 });
  try {
    const { orderId } = await params;
    const db = createSupabaseAdmin();
    const { data, error } = await db.rpc("update_admin_order", {
      p_order_id: orderId,
      p_customer_name: parsed.data.customer_name,
      p_whatsapp: normalizePhone(parsed.data.whatsapp),
      p_preorder_date: parsed.data.preorder_date,
      p_order_notes: parsed.data.order_notes ?? "",
      p_items: parsed.data.items,
      p_shipping_fee_idr: parsed.data.shipping_fee_idr,
      p_additional_fee_idr: parsed.data.additional_fee_idr,
    }).single();
    if (error || !data) return NextResponse.json({ error: error?.message ?? "Pesanan gagal diperbarui." }, { status: 400 });
    const updatedOrder = data as unknown as { order_number: string; subtotal_idr: number | string };
    return NextResponse.json({ ok: true, orderNumber: updatedOrder.order_number, total: Number(updatedOrder.subtotal_idr) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Pesanan gagal diperbarui." }, { status: 503 });
  }
}
