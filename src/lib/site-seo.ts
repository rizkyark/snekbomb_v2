import { getPublicSupabase } from "@/lib/supabase";

export type SiteSeoSettings = {
  site_name: string;
  home_title: string;
  home_description: string;
  social_image_path: string;
  social_image_alt: string;
};

export const defaultSiteSeo: SiteSeoSettings = {
  site_name: "Snek Bomb",
  home_title: "Snek Bomb — Baked with love",
  home_description: "Kue dan roti rumahan Snek Bomb, dibuat segar dalam batch kecil dengan bahan pilihan dan banyak cinta.",
  social_image_path: "/images/logo/logo.jpeg",
  social_image_alt: "Logo Snek Bomb",
};

export async function getSiteSeoSettings(): Promise<SiteSeoSettings> {
  const db = getPublicSupabase();
  if (!db) return defaultSiteSeo;
  const { data, error } = await db.from("site_seo_settings").select("site_name,home_title,home_description,social_image_path,social_image_alt").eq("id", true).maybeSingle();
  if (error || !data) return defaultSiteSeo;
  return { ...defaultSiteSeo, ...data };
}
