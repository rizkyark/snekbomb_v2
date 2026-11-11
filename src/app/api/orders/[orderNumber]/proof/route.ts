import { NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "@/lib/rate-limit";
import { verifyOrderLookupGrant } from "@/lib/order-lookup-grant";
const maxBytes = 5 * 1024 * 1024;
const formats: Record<string, { ext: string; signature: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: "jpg", signature: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", signature: b => b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) },
  "image/webp": { ext: "webp", signature: b => b.toString("ascii",0,4) === "RIFF" && b.toString("ascii",8,12) === "WEBP" },
  "application/pdf": { ext: "pdf", signature: b => b.toString("ascii",0,5) === "%PDF-" },
};
export async function POST(req: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`proof:${ip}`, 5, 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
  const form = await req.formData().catch(() => null); const token = String(form?.get("token") ?? ""); const file = form?.get("file");
  if (!(file instanceof File) || token.length < 32 || file.size < 1 || file.size > maxBytes) return NextResponse.json({ error: "Pilih bukti transfer maksimal 5 MB." }, { status: 400 });
  const format = formats[file.type]; const bytes = Buffer.from(await file.arrayBuffer());
  if (!format || !format.signature(bytes)) return NextResponse.json({ error: "Format bukti harus JPG, PNG, WebP, atau PDF yang valid." }, { status: 400 });
  try {
    const db = createSupabaseAdmin(); const { orderNumber } = await params;
    const hash = createHash("sha256").update(token).digest("hex");
    const { data: order } = await db.from("orders").select("id,whatsapp,access_token_hash,share_access_token_hash,payment_status,payment_deadline").eq("order_number", orderNumber).maybeSingle();
    const directToken = order?.access_token_hash === hash || order?.share_access_token_hash === hash;
    const lookupGrant = Boolean(order && verifyOrderLookupGrant(token, order.id, order.whatsapp));
    if (!order || (!directToken && !lookupGrant) || !["unpaid","rejected"].includes(order.payment_status) || new Date(order.payment_deadline) <= new Date()) return NextResponse.json({ error: "Pesanan tidak menerima bukti pembayaran lagi." }, { status: 400 });
    const path = `${order.id}/${randomUUID()}.${format.ext}`;
    const { error: uploadError } = await db.storage.from("payment-proofs").upload(path, bytes, { contentType: file.type, upsert: false });
    if (uploadError) return NextResponse.json({ error: "Bukti transfer gagal diunggah." }, { status: 502 });
    const recordTokenHash = directToken ? hash : order.access_token_hash;
    const { error } = await db.rpc("record_payment_proof", { p_order_id: order.id, p_token_hash: recordTokenHash, p_storage_path: path });
    if (error) { await db.storage.from("payment-proofs").remove([path]); return NextResponse.json({ error: error.message }, { status: 400 }); }
    return NextResponse.json({ ok: true });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Unggahan gagal." }, { status: 503 }); }
}
