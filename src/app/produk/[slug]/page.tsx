import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Clock3 } from "lucide-react";
import { Brand } from "@/components/brand";
import { CartButton } from "@/components/cart";
import { formatRupiah, getProduct } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  return <main className="min-h-screen"><header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><Brand/><div className="flex items-center gap-4"><CartButton/><Link href="/#menu" className="flex items-center gap-2 text-sm font-bold text-jam"><ArrowLeft size={16}/> Kembali ke menu</Link></div></header><div className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 pt-6 md:grid-cols-2 md:items-center"><div className="relative aspect-square overflow-hidden rounded-[2.5rem] bg-bomb/35"><img src={product.variants[0]?.image_path || `/images/products/${product.slug}.JPG`} alt={product.name} className="h-full w-full object-cover"/></div><div><span className="rounded-full bg-bomb/35 px-3 py-1 text-xs font-bold uppercase tracking-widest text-jam">{product.category}</span><h1 className="display mt-5 text-5xl font-bold">{product.name}</h1><p className="mt-4 text-lg leading-8 text-cocoa/65">{product.description || "Dibuat segar dalam batch kecil, dengan bahan pilihan."}</p><div className="mt-7 space-y-3">{product.variants.map((variant) => <div key={variant.id} className="flex items-center justify-between rounded-2xl border border-cocoa/10 bg-white/70 px-5 py-4"><span className="font-semibold">{variant.name}</span><span className="font-bold text-jam">{formatRupiah(variant.price_idr)}</span></div>)}</div><div className="mt-6 space-y-3 text-sm text-cocoa/70"><p className="flex items-center gap-2"><Check size={16} className="text-jam"/> Produksi setiap Sabtu, pengiriman Minggu atau Senin</p><p className="flex items-center gap-2"><Clock3 size={16} className="text-jam"/> Pesanan Sabtu sampai Senin masuk ke batch berikutnya</p></div><div className="mt-8 rounded-2xl bg-vanilla p-5"><p className="font-bold text-jam">Pilih varian dan tanggal pengiriman</p><p className="mt-2 text-sm leading-6 text-cocoa/65">Tanggal yang tersedia ditampilkan saat checkout sesuai jadwal batch mingguan.</p></div></div></div></main>;
}
