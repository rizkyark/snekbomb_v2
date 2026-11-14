import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, createAdminGateValue } from "@/lib/admin-pin";
import { rateLimit } from "@/lib/rate-limit";

const pinSchema = z.object({ pin: z.string().min(1).max(64) });
const ADMIN_GATE_TTL_SECONDS = 365 * 24 * 60 * 60;
export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Masuk sebagai admin terlebih dahulu." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Akun ini tidak memiliki akses admin." }, { status: 403 });
  if (!rateLimit(`admin-pin:${user.id}`, 5, 10 * 60_000)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi 10 menit lagi." }, { status: 429 });
  const parsed = pinSchema.safeParse(await request.json().catch(() => null));
  const expected = process.env.ADMIN_PIN;
  if (!expected) return NextResponse.json({ error: "ADMIN_PIN belum diatur pada environment server." }, { status: 503 });
  if (!parsed.success) return NextResponse.json({ error: "PIN tidak valid." }, { status: 400 });
  const submittedPin = Buffer.from(parsed.data.pin);
  const expectedPin = Buffer.from(expected);
  if (submittedPin.length !== expectedPin.length || !timingSafeEqual(submittedPin, expectedPin)) return NextResponse.json({ error: "PIN yang dimasukkan salah." }, { status: 401 });
  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_GATE_TTL_SECONDS;
  const response = NextResponse.json({ ok: true });
  // The same PIN gate protects both /admin pages and /api/admin endpoints.
  response.cookies.set(ADMIN_GATE_COOKIE, createAdminGateValue(user.id, expiresAt), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: ADMIN_GATE_TTL_SECONDS });
  return response;
}
