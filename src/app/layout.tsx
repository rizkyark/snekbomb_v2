import type { Metadata } from "next";
import { CartProvider } from "@/components/cart";
import { ScrollEffects } from "@/components/scroll-effects";
import { PwaRegister } from "@/components/pwa-register";
import { getSiteUrl } from "@/lib/site-url";
import { getSiteSeoSettings } from "@/lib/site-seo";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSiteSeoSettings();
  return {
    metadataBase: getSiteUrl(),
    title: { default: seo.home_title, template: `%s | ${seo.site_name}` },
    description: seo.home_description,
    manifest: "/manifest.webmanifest",
    icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
    openGraph: { type: "website", locale: "id_ID", siteName: seo.site_name, title: seo.home_title, description: seo.home_description, url: "/", images: [{ url: seo.social_image_path || "/images/logo/logo.jpeg", alt: seo.social_image_alt || seo.site_name }] },
    twitter: { card: "summary_large_image", title: seo.home_title, description: seo.home_description, images: [seo.social_image_path || "/images/logo/logo.jpeg"] },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><CartProvider><ScrollEffects /><PwaRegister />{children}</CartProvider></body></html>;
}
