import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { requireAdminApi } from "@/lib/admin-api-auth";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date.getUTCDay() === 6;
}, "Tanggal batch produksi harus hari Sabtu.");

const createSchema = z.object({
  production_date: dateSchema,
  menu_name: z.string().trim().min(1).max(120),
  quantity: z.number().int().min(1).max(10000),
  unit: z.string().trim().min(1).max(20),
  notes: z.string().trim().max(300),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const productionDate = dateSchema.safeParse(request.nextUrl.searchParams.get("productionDate"));
  if (!productionDate.success) return NextResponse.json({ error: "Tanggal batch harus hari Sabtu." }, { status: 400 });
  try {
    const db = createSupabaseAdmin();
    const { data, error } = await db.from("weekly_bake_tasks").select("id,production_date,menu_name,quantity,unit,notes,is_done,created_at,updated_at").eq("production_date", productionDate.data).order("created_at", { ascending: true });
    if (error) throw error;
    return NextResponse.json({ tasks: data ?? [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error && error.message.includes("weekly_bake_tasks") ? "Tabel daftar produksi belum tersedia. Jalankan migration weekly_bake_tasks di Supabase." : "Daftar produksi belum dapat dimuat." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data menu tidak valid." }, { status: 400 });
  try {
    const db = createSupabaseAdmin();
    const { data, error } = await db.from("weekly_bake_tasks").insert({ ...parsed.data, created_by: auth.user.id }).select("id,production_date,menu_name,quantity,unit,notes,is_done,created_at,updated_at").single();
    if (error) throw error;
    return NextResponse.json({ task: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Menu gagal ditambahkan. Pastikan migration daftar produksi sudah dijalankan." }, { status: 503 });
  }
}
