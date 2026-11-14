import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { rateLimit } from "@/lib/rate-limit";
import { sendAdminPushTest } from "@/lib/order-push";

export async function POST(request: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  if (!rateLimit(`admin-test-order-push:${auth.user.id}`, 10, 60_000)) {
    return NextResponse.json({ error: "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi." }, { status: 429 });
  }

  const { orderId } = await params;
  if (!z.string().uuid().safeParse(orderId).success) return NextResponse.json({ error: "Nomor pesanan tidak valid." }, { status: 400 });

  try {
    const db = createSupabaseAdmin();
    const { data: order, error } = await db.from("orders").select("order_number,customer_name").eq("id", orderId).maybeSingle();
    if (error) throw error;
    if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });

    const result = await sendAdminPushTest(auth.user.id, { orderNumber: order.order_number, customerName: order.customer_name });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 503 });
    return NextResponse.json({ ok: true, message: `Push tes untuk pesanan ${order.order_number} dikirim ke perangkat admin ini.` });
  } catch (error) {
    console.error("Tes push pesanan gagal:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Push tes gagal diproses. Coba lagi beberapa saat." }, { status: 503 });
  }
}
