import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const AUTH_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;

export async function createSupabaseServer() {
  const jar = await cookies();
  return createServerClient(url, publicKey, {
    cookieOptions: { maxAge: AUTH_COOKIE_MAX_AGE, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
    cookies: { getAll: () => jar.getAll(), setAll: (values: { name: string; value: string; options: CookieOptions }[]) => { try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {} } },
  });
}

export function createSupabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diatur di .env.local");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
