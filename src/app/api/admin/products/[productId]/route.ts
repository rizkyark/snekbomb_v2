import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { createSupabaseAdmin } from "@/lib/supabase-server";

const schema = z.object({ name: z.string().trim().min(1).max(120), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(140), description: z.string().trim().max(2000), category_id: z.string().uuid().nullable(), active: z.boolean(), sort_order: z.number().int().min(0).max(1000), meta_title: z.string().trim().max(70), meta_description: z.string().trim().max(170) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { productId } = await params;
  if (!z.string().uuid().safeParse(productId).success) return NextResponse.json({ error: "ID produk tidak valid." }, { status: 400 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." }, { status: 400 });
  const { error, count } = await createSupabaseAdmin().from("products").update({ ...parsed.data, updated_at: new Date().toISOString() }, { count: "exact" }).eq("id", productId);
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Slug produk sudah digunakan." : "Produk gagal diperbarui." }, { status: 400 });
  if (count === 0) return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
