import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { requireAdminApi } from "@/lib/admin-api-auth";

const idSchema = z.string().uuid();
const updateSchema = z.object({
  menu_name: z.string().trim().min(1).max(120),
  quantity: z.number().int().min(1).max(10000),
  unit: z.string().trim().min(1).max(20),
  notes: z.string().trim().max(300),
  is_done: z.boolean(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ taskId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { taskId } = await params;
  if (!idSchema.safeParse(taskId).success) return NextResponse.json({ error: "Item produksi tidak valid." }, { status: 400 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data menu tidak valid." }, { status: 400 });
  const db = createSupabaseAdmin();
  const { data, error } = await db.from("weekly_bake_tasks").update({ ...parsed.data, updated_at: new Date().toISOString() }).eq("id", taskId).select("id,production_date,menu_name,quantity,unit,notes,is_done,created_at,updated_at").maybeSingle();
  if (error) return NextResponse.json({ error: "Item produksi gagal diperbarui." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Item produksi tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ task: data });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ taskId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { taskId } = await params;
  if (!idSchema.safeParse(taskId).success) return NextResponse.json({ error: "Item produksi tidak valid." }, { status: 400 });
  const db = createSupabaseAdmin();
  const { error, count } = await db.from("weekly_bake_tasks").delete({ count: "exact" }).eq("id", taskId);
  if (error) return NextResponse.json({ error: "Item produksi gagal dihapus." }, { status: 503 });
  if (count === 0) return NextResponse.json({ error: "Item produksi tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
