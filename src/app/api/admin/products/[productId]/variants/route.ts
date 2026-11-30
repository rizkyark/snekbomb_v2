import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { createSupabaseAdmin } from "@/lib/supabase-server";

const imagePath = z.string().trim().max(500).refine((value) => !value || value.startsWith("/") || /^https:\/\//i.test(value), "Gunakan path lokal (diawali /) atau URL gambar HTTPS.");
const schema = z.object({ name: z.string().trim().min(1).max(100), sku: z.string().trim().min(1).max(80), price_idr: z.number().int().min(0).max(1_000_000_000), cost_idr: z.number().int().min(0).max(1_000_000_000), unit_label: z.string().trim().min(1).max(50), image_path: imagePath, active: z.boolean(), sort_order: z.number().int().min(0).max(1000) });

export async function POST(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const { productId } = await params;
  if (!z.string().uuid().safeParse(productId).success) return NextResponse.json({ error: "ID produk tidak valid." }, { status: 400 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data varian tidak valid." }, { status: 400 });
  const { data, error } = await createSupabaseAdmin().from("product_variants").insert({ ...parsed.data, product_id: productId }).select("id").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "SKU atau varian sudah digunakan." : "Varian gagal ditambahkan." }, { status: 400 });
  return NextResponse.json({ id: data.id }, { status: 201 });
}
