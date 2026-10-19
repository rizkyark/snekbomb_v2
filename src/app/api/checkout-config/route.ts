import { NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const db = createSupabaseAdmin();
    const { data: settings } = await db.from("store_settings").select("min_lead_days").eq("id", true).single();
    const jakartaToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const minDate = new Date(`${jakartaToday}T00:00:00Z`);
    minDate.setUTCDate(minDate.getUTCDate() + (settings?.min_lead_days ?? 7));
    const minPreorderDate = minDate.toISOString().slice(0, 10);
    return NextResponse.json({ settings, minPreorderDate, configured: true });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Konfigurasi belum tersedia" }, { status: 503 }); }
}
