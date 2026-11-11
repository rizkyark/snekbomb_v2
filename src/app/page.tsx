import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Clock3,
  Heart,
  MapPin,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { getProducts } from "@/lib/catalog";
import { ProductCatalog } from "@/components/product-catalog";
import { CartButton } from "@/components/cart";
import { HeroPhoto } from "@/components/hero-photo";
import { StoryPhoto } from "@/components/story-photo";
import { AccountMenu } from "@/components/account-menu";
import { createSupabaseServer } from "@/lib/supabase-server";
import { OrderLookupForm } from "@/components/order-lookup-form";

export const dynamic = "force-dynamic";

const steps = [
  "Pilih yang kamu suka",
  "Pilih tanggal yang tersedia",
  "Kami panggang khusus untukmu",
];

export default async function Home() {
  const [products, db] = await Promise.all([
    getProducts(),
    createSupabaseServer(),
  ]);
  const {
    data: { user },
  } = await db.auth.getUser();
  const { data: profile } = user
    ? await db.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  return (
    <main className="min-h-screen overflow-hidden">
      <div className="bg-jam px-4 py-2 text-center text-[11px] font-semibold tracking-wide text-vanilla">
        Dibuat segar dalam batch kecil · Pre-order segera dibuka
      </div>
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-10">
        <Brand hideTextOnMobile />
        <nav className="flex items-center gap-3 text-xs font-semibold sm:text-sm md:gap-8">
          <a
            href="#menu"
            className="hidden transition hover:text-jam md:inline"
          >
            Menu
          </a>
          <a
            href="#cerita"
            className="hidden transition hover:text-jam md:inline"
          >
            Cerita kami
          </a>
          <Link
            href="/cek-pesanan"
            className="hidden transition hover:text-jam md:inline"
          >
            Cek pesanan
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <CartButton />
          <AccountMenu
            email={user?.email ?? null}
            isAdmin={profile?.role === "admin"}
          />
          <Link
            href="#menu"
            className="hidden rounded-full bg-cocoa px-5 py-2.5 text-sm font-bold text-white transition hover:bg-jam lg:inline-flex"
          >
            Lihat menu <span aria-hidden>↗</span>
          </Link>
        </div>
      </header>
      <section className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 pb-14 pt-6 md:grid-cols-[1fr_.95fr] md:px-10 md:pb-24 md:pt-12">
        <div data-scroll-reveal="up" className="relative z-10">
          <h1 className="display max-w-[620px] text-[clamp(2rem,8.5vw,3.25rem)] font-bold leading-[.99] tracking-[-.055em] text-cocoa md:text-[clamp(3.35rem,8vw,6.7rem)]">
            A little bit of{" "}
            <span className="relative inline-block text-jam">
              happy
              {/* <span className="absolute -bottom-1 left-0 h-[7px] w-full rounded-full bg-bomb/80" /> */}
            </span>{" "}
            in every bite.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-cocoa/70 md:mt-6 md:text-lg md:leading-7">
            Kue rumahan yang dibuat pelan-pelan, pakai bahan pilihan, dan
            dikirim dengan banyak cinta.
          </p>
          <div className="mt-6 flex w-full items-center justify-between gap-2 md:mt-8 md:w-auto md:justify-start md:gap-3">
            <Link
              href="#menu"
              className="inline-flex items-center gap-2 rounded-full bg-jam px-5 py-3 text-xs font-bold text-white shadow-lg shadow-jam/15 transition hover:-translate-y-0.5 md:px-6 md:py-3.5 md:text-sm"
            >
              Pilih camilanmu
            </Link>
            <a
              href="#cek-pesanan"
              className="inline-flex items-center gap-2 rounded-full bg-jam px-5 py-3 text-xs font-bold text-white shadow-lg shadow-jam/15 transition hover:-translate-y-0.5 md:px-6 md:py-3.5 md:text-sm"
            >
              Cek pesananmu
            </a>
          </div>
          <div className="mt-8 flex items-center gap-3 text-[11px] font-semibold text-cocoa/60 md:mt-10 md:text-xs">
            <span className="flex -space-x-2">
              <i className="grid h-7 w-7 place-items-center rounded-full border-2 border-vanilla bg-peach text-[10px] not-italic md:h-8 md:w-8">
                🍓
              </i>
              <i className="grid h-7 w-7 place-items-center rounded-full border-2 border-vanilla bg-bomb text-[10px] not-italic md:h-8 md:w-8">
                🥐
              </i>
              <i className="grid h-7 w-7 place-items-center rounded-full border-2 border-vanilla bg-white text-[10px] not-italic md:h-8 md:w-8">
                💛
              </i>
            </span>
            Dibuat segar, khusus untukmu
          </div>
        </div>
        <HeroPhoto />
      </section>
      <section id="menu" className="bg-white/75 px-5 py-16 md:px-10 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div data-scroll-reveal="left">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-jam">
                Dari oven kecil kami
              </p>
              <h2 className="display mt-3 text-4xl font-bold tracking-tight md:text-5xl">
                The happy menu<span className="text-bomb">.</span>
              </h2>
            </div>
            <p
              data-scroll-reveal="up"
              className="max-w-xs text-sm leading-6 text-cocoa/60"
            >
              Semua dibuat berdasarkan pesanan. Jadi, selalu fresh saat sampai
              di tanganmu.
            </p>
          </div>
          {products.length ? (
            <ProductCatalog products={products} />
          ) : (
            <div className="mt-9 rounded-3xl border border-dashed border-cocoa/20 bg-vanilla px-6 py-12 text-center">
              <p className="display text-2xl font-bold">
                Menu sedang disiapkan
              </p>
              <p className="mt-2 text-sm text-cocoa/60">
                Katalog akan tampil setelah SQL setup diimpor ke proyek
                Supabase.
              </p>
            </div>
          )}
        </div>
      </section>
      <section
        id="cek-pesanan"
        className="bg-bomb/20 px-5 py-12 md:px-10 md:py-16"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-6 md:grid-cols-[.8fr_1.2fr] md:gap-12">
          <div data-scroll-reveal="left">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-jam">
              Sudah pesan?
            </p>
            <h2 className="display mt-2 text-3xl font-bold md:text-4xl">
              Cek pesananmu
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-cocoa/70">
              Masukkan nomor order atau nomor WhatsApp untuk melihat status
              pembayaran dan pesanan.
            </p>
          </div>
          <div
            data-scroll-reveal="up"
            className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"
          >
            <OrderLookupForm />
          </div>
        </div>
      </section>
      <section
        id="cerita"
        className="mx-auto grid max-w-7xl grid-cols-[.9fr_1.1fr] items-center gap-4 px-4 py-10 sm:gap-6 md:grid-cols-2 md:gap-10 md:px-10 md:py-24"
      >
        <StoryPhoto />
        <div data-scroll-reveal="up" className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-[.12em] text-jam sm:text-xs sm:tracking-[.2em]">
            Baked with love
          </p>
          <h2 className="display mt-2 text-xl font-bold leading-[1.08] sm:mt-3 sm:text-2xl md:text-5xl">
            Dari dapur kecil,
            <br className="hidden sm:block" />
            untuk momen manismu.
          </h2>
          <p className="mt-2 text-[11px] leading-4 text-cocoa/70 sm:mt-5 sm:max-w-lg sm:text-base sm:leading-7">
            Camilan sederhana, dibuat dalam batch kecil dengan perhatian di
            setiap langkah.
          </p>
          <div className="mt-3 hidden flex-wrap gap-6 text-sm font-semibold sm:flex sm:mt-7">
            <span className="flex items-center gap-2">
              <Heart size={17} className="text-jam" /> Dibuat penuh cinta
            </span>
            <span className="flex items-center gap-2">
              <Sparkles size={17} className="text-jam" /> Fresh from the oven
            </span>
          </div>
        </div>
      </section>
      <section id="cara-pesan" className="bg-bomb px-5 py-14 md:px-10 md:py-16">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-jam">
              Gampang kok
            </p>
            <h2 className="display mt-2 text-4xl font-bold">
              Tiga langkah menuju happy.
            </h2>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {steps.map((step, i) => (
              <div
                key={step}
                data-scroll-reveal="up"
                style={{ transitionDelay: `${i * 90}ms` }}
                className="flex items-center gap-4 rounded-2xl bg-vanilla/75 p-5"
              >
                <span className="display grid h-12 w-12 shrink-0 place-items-center rounded-full bg-jam text-xl font-bold text-white">
                  0{i + 1}
                </span>
                <p className="font-bold">{step}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-cocoa/70">
            <Clock3 size={14} /> Produksi setiap Sabtu; pengiriman tersedia
            Minggu atau Senin. Pesanan Sabtu–Senin masuk batch berikutnya.
          </p>
        </div>
      </section>
      <footer className="bg-cocoa px-5 py-10 text-vanilla md:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row">
          <div>
            <Brand />
            <p className="mt-4 max-w-xs text-sm leading-6 text-vanilla/65">
              Little treats, big happy. Kami siap jadi bagian dari momen
              manismu.
            </p>
          </div>
          <div className="text-sm">
            <p className="font-bold">Ada yang ingin ditanyakan?</p>
            <p className="mt-2 flex items-center gap-2 text-vanilla/65">
              <MapPin size={14} /> JABODETABEK, Indonesia
            </p>
            <a
              href="https://wa.me/6287879145944"
              className="mt-2 inline-block text-xs text-vanilla/75"
            >
              WhatsApp: 0878 7914 5944 ↗
            </a>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-7xl border-t border-white/15 pt-5 text-xs text-vanilla/45">
          © 2026 Snek Bomb · Made with love, baked with care.
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-vanilla/70 sm:float-right sm:mt-0">
            <Link href="/cek-pesanan" className="underline">
              Cek pesanan
            </Link>
            <Link href="/login" className="underline">
              Masuk
            </Link>
            <Link href="/register" className="underline">
              Daftar
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
