import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";
import { getJakartaToday } from "@/lib/preorder-schedule";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  discount_type: z.enum(["percent_15", "percent_20", "cheapest_free"]),
  expires_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  count: z.number().int().min(1).max(50).default(1),
});

async function authorize(req: NextRequest) {
  const session = await createSupabaseServer();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Silakan login sebagai admin." }, { status: 401 }) };
  const { data: profile } = await session.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return { error: NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 }) };
  if (!isValidAdminGate(req.cookies.get(ADMIN_GATE_COOKIE)?.value, user.id)) return { error: NextResponse.json({ error: "Masukkan PIN admin terlebih dahulu." }, { status: 403 }) };
  return { user };
}

const labels: Record<string, string> = { percent_15: "Diskon 15%", percent_20: "Diskon 20%", cheapest_free: "Gratis item termurah" };

export async function POST(req: NextRequest) {
  const auth = await authorize(req);
  if (auth.error) return auth.error;
  if (!rateLimit(`admin-voucher-create:${auth.user.id}`, 10, 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pilihan voucher tidak valid." }, { status: 400 });
  if (parsed.data.expires_at) {
    const expiryMillis = new Date(`${parsed.data.expires_at}T23:59:59.999+07:00`).getTime();
    if (!Number.isFinite(expiryMillis)) return NextResponse.json({ error: "Tanggal kedaluwarsa tidak valid." }, { status: 400 });
    if (parsed.data.expires_at < getJakartaToday()) return NextResponse.json({ error: "Tanggal kedaluwarsa tidak boleh sebelum hari ini." }, { status: 400 });
  }

  try {
    const db = createSupabaseAdmin();
    const codes = Array.from({ length: parsed.data.count }, () => `SNEK-${randomBytes(6).toString("hex").toUpperCase()}`);
    const expiresAt = parsed.data.expires_at ? new Date(`${parsed.data.expires_at}T23:59:59.999+07:00`).toISOString() : null;
    const { data, error } = await db.from("vouchers").insert(codes.map((code) => ({
      code,
      discount_type: parsed.data.discount_type,
      expires_at: expiresAt,
      created_by: auth.user.id,
    }))).select("id,code,discount_type,expires_at,redeemed_at,redeemed_order_id,created_at");
    if (error) return NextResponse.json({ error: "Voucher gagal dibuat. Coba lagi." }, { status: 400 });
    return NextResponse.json({ vouchers: (data ?? []).map((voucher) => ({ ...voucher, label: labels[voucher.discount_type] })) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Voucher sementara belum dapat dibuat." }, { status: 503 });
  }
}
