import type { Metadata } from "next";
import { CartProvider } from "@/components/cart";
import { ScrollEffects } from "@/components/scroll-effects";
import "./globals.css";

export const metadata: Metadata = {
  title: "Snek Bomb — Baked with love",
  description: "Small-batch bakes, made with love. Temukan pilihan Snek Bomb dan pesan untuk hari spesialmu.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><CartProvider><ScrollEffects />{children}</CartProvider></body></html>;
}
