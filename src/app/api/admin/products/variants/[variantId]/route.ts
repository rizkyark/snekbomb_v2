import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { createSupabaseAdmin } from "@/lib/supabase-server";

const imagePath = z.string().trim().max(500).refine((value) => !value || value.startsWith("/") || /^https:\/\//i.test(value), "Gunakan path lokal (diawali /) atau URL gambar HTTPS.");
const schema = z.object({ name: z.string().trim().min(1).max(100), sku: z.string().trim().min(1).max(80), price_idr: z.number().int().min(0).max(1_000_000_000), cost_idr: z.number().int().min(0).max(1_000_000_000), unit_label: z.string().trim().min(1).max(50), image_path: imagePath, active: z.boolean(), sort_order: z.number().int().min(0).max(1000) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ variantId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { variantId } = await params;
  if (!z.string().uuid().safeParse(variantId).success) return NextResponse.json({ error: "ID varian tidak valid." }, { status: 400 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data varian tidak valid." }, { status: 400 });
  const { error, count } = await createSupabaseAdmin().from("product_variants").update(parsed.data, { count: "exact" }).eq("id", variantId);
  if (error) return NextResponse.json({ error: error.code === "23505" ? "SKU atau varian sudah digunakan." : "Varian gagal diperbarui." }, { status: 400 });
  if (count === 0) return NextResponse.json({ error: "Varian tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
