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
  return <div role="button" tabIndex={0} aria-label="Foto cookie" onClick={revealAdminEntry} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); revealAdminEntry(); } }} data-scroll-reveal="scale" className="relative mx-auto aspect-square w-full max-w-[430px] cursor-pointer rounded-[1.7rem] outline-none focus-visible:ring-4 focus-visible:ring-jam/40 sm:aspect-[.9] sm:rounded-[2.6rem]">
    <div className="absolute inset-[5%] rotate-[-5deg] rounded-[1.7rem] bg-peach sm:rounded-[2.6rem]"/>
    <div className="absolute inset-[8%] rotate-[3deg] rounded-[1.6rem] bg-bomb sm:rounded-[2.5rem]"/>
    <div className="absolute inset-[7%] overflow-hidden rounded-[1.5rem] border-[5px] border-vanilla bg-[#F3C4A6] shadow-soft sm:rounded-[2.4rem] sm:border-[9px]">
      <Image src="/images/products/cookie-banner.JPG" alt="Cookie Snek Bomb yang baru dipanggang" fill sizes="(min-width: 768px) 36vw, 40vw" className="object-cover object-center transition duration-700 hover:scale-[1.04]"/>
    </div>
    <div className="absolute left-0 top-[14%] hidden -rotate-6 items-center gap-2 rounded-full bg-white px-4 py-3 text-xs font-bold text-jam shadow-soft sm:flex"><Sparkles size={15}/> Baked with love</div>
    <div className="absolute bottom-[9%] right-0 hidden rotate-3 rounded-2xl bg-cocoa px-5 py-3 text-sm font-bold text-vanilla shadow-soft sm:block">small batch, big love ♡</div>
  </div>;
}
