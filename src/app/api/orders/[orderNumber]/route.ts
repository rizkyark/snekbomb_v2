import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createSupabaseAdmin } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (token.length < 32) return NextResponse.json({ error: "Tautan pesanan tidak valid." }, { status: 401 });
  try {
    const db = createSupabaseAdmin(); const { orderNumber } = await params;
    const hash = createHash("sha256").update(token).digest("hex");
    const { data: order } = await db.from("orders").select("id,order_number,customer_name,whatsapp,fulfillment,delivery_address,order_notes,preorder_date,subtotal_idr,discount_idr,voucher_code,shipping_fee_idr,additional_fee_idr,payment_status,fulfillment_status,payment_deadline,created_at,access_token_hash,share_access_token_hash").eq("order_number", orderNumber).maybeSingle();
    if (!order || (order.access_token_hash !== hash && order.share_access_token_hash !== hash)) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    delete (order as any).access_token_hash;
    delete (order as any).share_access_token_hash;
    const [{ data: items }, { data: proof }, { data: settings }] = await Promise.all([
      db.from("order_items").select("product_name,variant_name,quantity,unit_price_idr,line_total_idr").eq("order_id", order.id),
      db.from("payment_proofs").select("submitted_at").eq("order_id", order.id).order("submitted_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("store_settings").select("bank_name,bank_account_name,bank_account_number,whatsapp_number").eq("id", true).single(),
    ]);
    return NextResponse.json({ order, items: items ?? [], proof, payment: settings });
  } catch { return NextResponse.json({ error: "Pesanan sementara tidak dapat dimuat." }, { status: 503 }); }
}
