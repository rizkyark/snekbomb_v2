import Image from "next/image";
import { Sparkles } from "lucide-react";

export function HeroPhoto() {
  return (
    <div data-scroll-reveal="scale" className="relative mx-auto mt-4 aspect-[.94] w-full max-w-[510px] md:mt-0">
      <div className="absolute inset-[6%] rotate-[-6deg] rounded-[48%_52%_44%_56%] bg-bomb" />
      <div className="absolute inset-[10%] rotate-[5deg] rounded-[47%_53%_54%_46%] border border-jam/20" />
      <div className="absolute inset-[14%] rotate-[2deg] overflow-hidden rounded-[46%_54%_50%_50%] bg-[#F3C4A6] shadow-[0_25px_65px_rgba(85,55,44,.2)] ring-[7px] ring-white/70">
        <Image
          src="/images/products/saltbread.JPG"
          alt="Signature cookie panggang Snek Bomb"
          fill
          priority
          sizes="(min-width: 768px) 42vw, 88vw"
          className="object-cover object-center transition duration-700 hover:scale-[1.04]"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-cocoa/55 to-transparent" />
      </div>
      <div className="absolute right-[1%] top-[13%] flex rotate-6 items-center gap-2 rounded-full bg-white px-4 py-3 text-xs font-bold text-jam shadow-soft">
        <Sparkles size={15} /> Fresh batch
      </div>
      <div className="absolute bottom-[12%] left-[1%] -rotate-6 rounded-full bg-peach px-4 py-3 text-xs font-bold text-cocoa shadow-soft">
        made with love ♡
      </div>
      <span
        aria-hidden
        className="absolute left-[18%] top-[8%] text-2xl text-jam"
      >
        ✦
      </span>
      <span
        aria-hidden
        className="absolute bottom-[26%] right-[4%] text-xl text-white drop-shadow"
      >
        ✦
      </span>
    </div>
  );
}
