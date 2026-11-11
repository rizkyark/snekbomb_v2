import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";
import { rateLimit } from "@/lib/rate-limit";
import { createOrderShareToken, createOrderWhatsAppUrl, orderShareTokenHash, orderShareUrl } from "@/lib/admin-order-share";

export async function POST(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  const session = await createSupabaseServer();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  const { data: profile } = await session.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  if (!isValidAdminGate(req.cookies.get(ADMIN_GATE_COOKIE)?.value, user.id)) return NextResponse.json({ error: "Masukkan PIN admin terlebih dahulu." }, { status: 403 });
  if (!rateLimit(`admin-share-order:${user.id}`, 30, 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });

  try {
    const { orderId } = await params;
    const db = createSupabaseAdmin();
    const { data: order } = await db.from("orders").select("*").eq("id", orderId).maybeSingle();
    if (!order || !["unpaid", "rejected"].includes(order.payment_status)) return NextResponse.json({ error: "Pesanan ini tidak dapat dibagikan." }, { status: 400 });
    const { data: proofs } = await db.from("payment_proofs").select("id").eq("order_id", orderId).limit(1);
    if (proofs?.length && order.payment_status !== "rejected") return NextResponse.json({ error: "Bukti pembayaran sudah diterima." }, { status: 400 });
    const token = createOrderShareToken(order);
    const tokenHash = orderShareTokenHash(token);
    const { error: tokenError } = await db.from("orders").update({ share_access_token_hash: tokenHash }).eq("id", orderId);
    if (tokenError) throw tokenError;
    const [{ data: items }, { data: settings }] = await Promise.all([
      db.from("order_items").select("product_name,variant_name,quantity,line_total_idr").eq("order_id", orderId),
      db.from("store_settings").select("bank_name,bank_account_name,bank_account_number").eq("id", true).single(),
    ]);
    const orderUrl = orderShareUrl(order, token, req.nextUrl.origin);
    const whatsappUrl = createOrderWhatsAppUrl(order, items ?? [], settings ?? {}, orderUrl);
    return NextResponse.json({ orderUrl, whatsappUrl });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Tautan WhatsApp belum dapat dibuat." }, { status: 503 });
  }
}
