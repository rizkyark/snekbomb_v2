import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";

export async function requireAdminPage() {
  const db = await createSupabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/");
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") redirect("/");
  const jar = await cookies();
  if (!isValidAdminGate(jar.get(ADMIN_GATE_COOKIE)?.value, user.id)) redirect("/akses-admin");
  return { db, user };
}
