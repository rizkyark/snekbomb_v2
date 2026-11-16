import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  code: z.string().trim().min(1).max(32),
  items: z.array(z.object({ variant_id: z.string().uuid(), quantity: z.number().int().min(1).max(50) })).min(1).max(20),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`voucher-preview:${ip}`, 20, 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kode voucher atau produk tidak valid." }, { status: 400 });
  try {
    const db = createSupabaseAdmin();
    const { data, error } = await db.rpc("preview_voucher", { p_voucher_code: parsed.data.code, p_items: parsed.data.items });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Voucher belum dapat diperiksa." }, { status: 503 });
  }
}
