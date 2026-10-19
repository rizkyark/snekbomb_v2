"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Sparkles } from "lucide-react";

export function StoryPhoto() {
  const router = useRouter();
  const clicks = useRef(0);
  const revealAdminEntry = () => {
    clicks.current += 1;
    if (clicks.current >= 10) {
      clicks.current = 0;
      router.push("/akses-admin");
    }
  };
  return <div role="button" tabIndex={0} aria-label="Foto cookie" onClick={revealAdminEntry} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); revealAdminEntry(); } }} data-scroll-reveal="scale" className="relative mx-auto aspect-[.9] w-full max-w-[430px] cursor-pointer rounded-[2.6rem] outline-none focus-visible:ring-4 focus-visible:ring-jam/40">
    <div className="absolute inset-[5%] rotate-[-5deg] rounded-[2.6rem] bg-peach"/>
    <div className="absolute inset-[8%] rotate-[3deg] rounded-[2.5rem] bg-bomb"/>
    <div className="absolute inset-[7%] overflow-hidden rounded-[2.4rem] border-[9px] border-vanilla bg-[#F3C4A6] shadow-soft">
      <Image src="/images/products/cookie-banner.JPG" alt="Cookie Snek Bomb yang baru dipanggang" fill sizes="(min-width: 768px) 36vw, 88vw" className="object-cover object-center transition duration-700 hover:scale-[1.04]"/>
    </div>
    <div className="absolute left-0 top-[14%] flex -rotate-6 items-center gap-2 rounded-full bg-white px-4 py-3 text-xs font-bold text-jam shadow-soft"><Sparkles size={15}/> Baked with love</div>
    <div className="absolute bottom-[9%] right-0 rotate-3 rounded-2xl bg-cocoa px-5 py-3 text-sm font-bold text-vanilla shadow-soft">small batch, big love ♡</div>
  </div>;
}
