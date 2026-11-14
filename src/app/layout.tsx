import type { Metadata } from "next";
import { CartProvider } from "@/components/cart";
import { ScrollEffects } from "@/components/scroll-effects";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "Snek Bomb — Baked with love",
  description: "Small-batch bakes, made with love. Temukan pilihan Snek Bomb dan pesan untuk hari spesialmu.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><CartProvider><ScrollEffects /><PwaRegister />{children}</CartProvider></body></html>;
}
