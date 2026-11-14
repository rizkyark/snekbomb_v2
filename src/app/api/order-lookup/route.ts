import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/phone";
import { z } from "zod";
import { createOrderLookupGrant } from "@/lib/order-lookup-grant";

const lookupSchema = z.object({ identifier: z.string().trim().min(1).max(64) });

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`order-lookup:${ip}`, 5, 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
  const parsed = lookupSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Masukkan nomor order atau nomor telepon yang digunakan saat memesan." }, { status: 400 });
  const identifier = parsed.data.identifier;
  const byOrderNumber = /^SB-\d{8}-[A-F0-9]{6}$/i.test(identifier);
  const normalized = normalizePhone(identifier);
  if (!byOrderNumber && (normalized.length < 8 || normalized.length > 20)) return NextResponse.json({ error: "Nomor order atau telepon tidak valid." }, { status: 400 });
  try {
    const db = createSupabaseAdmin();
    const columns = "id,order_number,payment_status,fulfillment_status,preorder_date,subtotal_idr,shipping_fee_idr,additional_fee_idr,whatsapp";
    if (byOrderNumber) {
      const { data, error } = await db.from("orders").select(columns).eq("order_number", identifier.toUpperCase()).limit(1);
      if (error) return NextResponse.json({ error: "Pesanan belum dapat dicari." }, { status: 503 });
      if (!data?.length) return NextResponse.json({ error: "Pesanan tidak ditemukan. Periksa nomor yang dimasukkan." }, { status: 404 });
      const order = data[0];
      const { id: _id, whatsapp: _phone, ...summary } = order;
      return NextResponse.json({ orders: [{ ...summary, uploadToken: createOrderLookupGrant(order.id, order.whatsapp) }] });
    }

    // New orders are stored as 62xxxxxxxxxx. Match common legacy variants too,
    // then normalize candidates in the server before returning any result.
    const local = normalized.startsWith("62") ? `0${normalized.slice(2)}` : normalized;
    const phoneVariants = [...new Set([normalized, local, `+${normalized}`])];
    const exact = await db.from("orders").select(columns).in("whatsapp", phoneVariants).order("created_at", { ascending: false }).limit(10);
    if (exact.error) return NextResponse.json({ error: "Pesanan belum dapat dicari." }, { status: 503 });
    let matches = exact.data ?? [];
    if (matches.length === 0) {
      // Older records may have spaces or punctuation in the stored number.
      // Fetch only rows ending in the same four digits and verify the full
      // normalized number here, so partial matches are never shown.
      const tail = normalized.slice(-4);
      const fallback = await db.from("orders").select(columns).ilike("whatsapp", `%${tail}`).order("created_at", { ascending: false }).limit(200);
      if (fallback.error) return NextResponse.json({ error: "Pesanan belum dapat dicari." }, { status: 503 });
      matches = (fallback.data ?? []).filter((order) => normalizePhone(order.whatsapp) === normalized).slice(0, 10);
    }
    if (!matches.length) return NextResponse.json({ error: "Pesanan tidak ditemukan. Periksa nomor yang dimasukkan." }, { status: 404 });
    return NextResponse.json({ orders: matches.map((order) => {
      const { id: _id, whatsapp: _phone, ...summary } = order;
      return { ...summary, uploadToken: createOrderLookupGrant(order.id, order.whatsapp) };
    }) });
  } catch { return NextResponse.json({ error: "Layanan cek pesanan sementara tidak tersedia." }, { status: 503 }); }
}
