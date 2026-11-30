import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { createSupabaseAdmin } from "@/lib/supabase-server";

const imagePath = z.string().trim().max(500).refine((value) => !value || value.startsWith("/") || /^https:\/\//i.test(value), "Gunakan path lokal (diawali /) atau URL gambar HTTPS.");
const variantSchema = z.object({ name: z.string().trim().min(1).max(100), sku: z.string().trim().min(1).max(80), price_idr: z.number().int().min(0).max(1_000_000_000), cost_idr: z.number().int().min(0).max(1_000_000_000), unit_label: z.string().trim().min(1).max(50), image_path: imagePath, active: z.boolean().default(true), sort_order: z.number().int().min(0).max(1000).default(0) });
const createSchema = z.object({ name: z.string().trim().min(1).max(120), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(140), description: z.string().trim().max(2000).default(""), category_id: z.string().uuid().nullable(), active: z.boolean(), sort_order: z.number().int().min(0).max(1000), meta_title: z.string().trim().max(70).default(""), meta_description: z.string().trim().max(170).default(""), first_variant: variantSchema });

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." }, { status: 400 });
  const { first_variant, ...productInput } = parsed.data;
  const db = createSupabaseAdmin();
  const { data: product, error } = await db.from("products").insert(productInput).select("id").single();
  if (error || !product) return NextResponse.json({ error: error?.code === "23505" ? "Slug produk sudah digunakan." : "Produk gagal dibuat." }, { status: 400 });
  const { error: variantError } = await db.from("product_variants").insert({ ...first_variant, product_id: product.id });
  if (variantError) {
    await db.from("products").delete().eq("id", product.id);
    return NextResponse.json({ error: "Produk dibuat, tetapi varian awal gagal disimpan. Silakan coba lagi." }, { status: 400 });
  }
  return NextResponse.json({ id: product.id }, { status: 201 });
}
