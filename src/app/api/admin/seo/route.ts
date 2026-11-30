import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { createSupabaseAdmin } from "@/lib/supabase-server";

const imagePath = z.string().trim().max(500).refine((value) => !value || value.startsWith("/") || /^https:\/\//i.test(value), "Gunakan path lokal (diawali /) atau URL gambar HTTPS.");
const schema = z.object({
  site_name: z.string().trim().min(1).max(80),
  home_title: z.string().trim().min(1).max(70),
  home_description: z.string().trim().min(1).max(170),
  social_image_path: imagePath,
  social_image_alt: z.string().trim().min(1).max(200),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Pengaturan SEO tidak valid." }, { status: 400 });
  const { error } = await createSupabaseAdmin().from("site_seo_settings").upsert({ id: true, ...parsed.data, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: "Pengaturan SEO gagal disimpan. Pastikan migration SEO sudah dijalankan." }, { status: 503 });
  return NextResponse.json({ ok: true });
}
