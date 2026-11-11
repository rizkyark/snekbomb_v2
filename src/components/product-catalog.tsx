"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Heart, Minus, Plus, X } from "lucide-react";
import type { Product, ProductVariant } from "@/lib/catalog";
import { formatRupiah } from "@/lib/format";
import { useCart } from "@/components/cart";

function ProductArt({ product, index, large = false, imagePath }: { product: Product; index: number; large?: boolean; imagePath?: string | null }) {
  const [failed, setFailed] = useState(false);
  const colors = ["bg-[#F7D889]", "bg-[#E8A18C]", "bg-[#DDA4A5]"];
  const src = imagePath ?? product.variants[0]?.image_path ?? `/images/products/${product.slug}.JPG`;
  useEffect(() => setFailed(false), [src]);
  return <div className={`relative grid place-items-center overflow-hidden ${large ? "aspect-square rounded-[2rem]" : "h-56"} ${colors[index % colors.length]}`}>
    {!failed && <img src={src} alt={product.name} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover"/>}
    {failed && <span className={`${large ? "text-[clamp(10rem,30vw,17rem)]" : "text-[100px]"} transition duration-300 group-hover:scale-110`} aria-hidden>{product.slug.includes("cookies") ? "🍪" : "🍌"}</span>}
    {!large && <><span className="absolute left-4 top-4 rounded-full bg-white/85 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-jam">Fresh batch</span><span className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/85 text-jam"><Heart size={16}/></span></>}
  </div>;
}

export function ProductCatalog({ products }: { products: Product[] }) {
  const [selected, setSelected] = useState<Product | null>(null);
  const [variant, setVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const { add } = useCart();

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setSelected(null); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const open = (product: Product) => {
    setSelected(product);
    setVariant(product.variants[0] ?? null);
    setQuantity(1);
    setAdded(false);
  };

  const addSelected = () => {
    if (!selected || !variant) return;
    add({ variantId: variant.id, productSlug: selected.slug, productName: selected.name, variantName: variant.name, price: variant.price_idr }, quantity);
    setAdded(true);
  };

  return <>
    <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{products.map((product, index) => <article key={product.id} data-scroll-reveal="up" style={{ transitionDelay: `${Math.min(index, 4) * 75}ms` }} role="button" tabIndex={0} onClick={() => open(product)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(product); } }} aria-label={`Lihat pilihan ${product.name}`} className="group cursor-pointer overflow-hidden rounded-[1.6rem] border border-cocoa/5 bg-vanilla text-left transition hover:-translate-y-1 hover:shadow-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-jam">
      <ProductArt product={product} index={index}/>
      <div className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-cocoa/45">{product.category}</p><h3 className="display mt-1 text-2xl font-bold">{product.name}</h3></div><span className="pt-4 text-right text-sm font-bold text-jam">{formatRupiah(Math.min(...product.variants.map((item) => item.price_idr)))}<small className="block text-[10px] font-medium text-cocoa/50">mulai dari</small></span></div><p className="mt-3 text-sm leading-6 text-cocoa/65">{product.description}</p><p className="mt-2 text-xs font-semibold text-cocoa/55">{product.variants.map((item) => item.name).join(" · ")}</p><span className="mt-5 flex items-center justify-between border-t border-cocoa/10 pt-4 text-sm font-bold text-jam">Lihat pilihan <ArrowRight size={16}/></span></div>
    </article>)}</div>

    {selected && <div className="fixed inset-0 z-50 flex items-end justify-center bg-cocoa/55 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="product-modal-title" className="max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-t-[2rem] bg-vanilla p-5 shadow-2xl sm:rounded-[2rem] sm:p-7">
        <div className="mb-4 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-[.17em] text-jam">Pilih camilanmu</span><button type="button" aria-label="Tutup" onClick={() => setSelected(null)} className="grid h-10 w-10 place-items-center rounded-full bg-white text-cocoa"><X size={18}/></button></div>
        <div className="grid gap-6 md:grid-cols-[.9fr_1.1fr] md:items-center"><ProductArt product={selected} index={products.findIndex((product) => product.id === selected.id)} large imagePath={variant?.image_path}/><div><p className="text-xs font-bold uppercase tracking-[.15em] text-cocoa/45">{selected.category}</p><h2 id="product-modal-title" className="display mt-2 text-3xl font-bold md:text-4xl">{selected.name}</h2><p className="mt-3 text-sm leading-6 text-cocoa/65">{selected.description}</p>
          <fieldset className="mt-5"><legend className="mb-2 text-sm font-bold">Pilih ukuran / varian</legend><div className="grid gap-2 sm:grid-cols-2">{selected.variants.map((item) => <button key={item.id} type="button" onClick={() => setVariant(item)} className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${variant?.id === item.id ? "border-jam bg-jam/5 ring-1 ring-jam" : "border-cocoa/10 bg-white"}`}><span className="font-semibold">{item.name}</span><span className="font-bold text-jam">{formatRupiah(item.price_idr)}</span></button>)}</div></fieldset>
          <div className="mt-5 flex items-center justify-between"><span className="text-sm font-bold">Jumlah</span><div className="flex items-center gap-3"><button type="button" aria-label="Kurangi jumlah" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="grid h-9 w-9 place-items-center rounded-full bg-white"><Minus size={15}/></button><span className="w-5 text-center font-bold">{quantity}</span><button type="button" aria-label="Tambah jumlah" onClick={() => setQuantity((value) => Math.min(50, value + 1))} className="grid h-9 w-9 place-items-center rounded-full bg-white"><Plus size={15}/></button></div></div>
          <p className="mt-4 flex items-center justify-between border-t border-cocoa/10 pt-4 text-sm"><span>Total sementara</span><strong className="text-lg text-jam">{formatRupiah((variant?.price_idr ?? 0) * quantity)}</strong></p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2"><button type="button" disabled={!variant} onClick={addSelected} className="inline-flex items-center justify-center gap-2 rounded-full border border-jam px-5 py-3 text-sm font-bold text-jam transition hover:bg-jam/5 disabled:opacity-50">{added ? <><Check size={16}/> Ditambahkan</> : "Tambah ke keranjang"}</button><Link href="/checkout" onClick={addSelected} className="rounded-full bg-jam px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-cocoa">Pesan sekarang · {formatRupiah((variant?.price_idr ?? 0) * quantity)}</Link></div>
          <Link href={`/produk/${selected.slug}`} className="mt-4 inline-flex text-sm font-semibold text-cocoa/65 underline decoration-cocoa/25 underline-offset-4">Detail produk <ArrowRight size={14} className="ml-1 mt-0.5"/></Link>
          <p className="mt-3 text-xs leading-5 text-cocoa/50">Pesanan diproduksi setiap Sabtu. Pilih pengiriman Minggu atau Senin pada checkout; pesanan Sabtu–Senin masuk batch berikutnya.</p>
        </div></div>
      </section>
    </div>}
  </>;
}
