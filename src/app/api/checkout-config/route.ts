import { NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { getPreorderSchedule } from "@/lib/preorder-schedule";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const db = createSupabaseAdmin();
    const { error } = await db.from("store_settings").select("id").eq("id", true).single();
    if (error) throw error;
    const schedule = getPreorderSchedule();
    return NextResponse.json({ ...schedule, configured: true });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Konfigurasi belum tersedia" }, { status: 503 }); }
}
