import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";

export async function requireAdminApi(request: NextRequest) {
  const session = await createSupabaseServer();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Silakan login sebagai admin." }, { status: 401 }) };
  const { data: profile } = await session.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return { response: NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 }) };
  if (!isValidAdminGate(request.cookies.get(ADMIN_GATE_COOKIE)?.value, user.id)) return { response: NextResponse.json({ error: "Masukkan PIN admin terlebih dahulu." }, { status: 403 }) };
  return { user };
}
