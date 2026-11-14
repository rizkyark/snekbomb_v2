import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import { requireAdminApi } from "@/lib/admin-api-auth";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({ p256dh: z.string().min(1).max(256), auth: z.string().min(1).max(256) }),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const parsed = subscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data subscription notifikasi tidak valid." }, { status: 400 });
  try {
    const db = createSupabaseAdmin();
    const { error } = await db.from("admin_push_subscriptions").upsert({ user_id: auth.user.id, endpoint: parsed.data.endpoint, subscription: parsed.data }, { onConflict: "endpoint" });
    if (error) throw error;
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan subscription. Pastikan migration push admin sudah dijalankan." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  const parsed = z.object({ endpoint: z.string().url().max(2048) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Endpoint notifikasi tidak valid." }, { status: 400 });
  try {
    const db = createSupabaseAdmin();
    const { error } = await db.from("admin_push_subscriptions").delete().eq("endpoint", parsed.data.endpoint).eq("user_id", auth.user.id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Subscription notifikasi gagal dihapus." }, { status: 503 });
  }
}
