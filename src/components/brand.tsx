import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

export function Brand({ compact = false, hideTextOnMobile = false }: { compact?: boolean; hideTextOnMobile?: boolean }) {
  return <Link href="/" aria-label="Snek Bomb beranda" className="inline-flex items-center gap-2.5">
    <BrandMark />
    {!compact && <span className={`leading-none ${hideTextOnMobile ? "hidden sm:block" : ""}`}><span className="display block text-[21px] font-bold tracking-tight text-jam">Snek Bomb</span><span className="mt-1 block text-[9px] font-bold uppercase tracking-[.22em] text-cocoa/60">baked with love</span></span>}
  </Link>;
}
