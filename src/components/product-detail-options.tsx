"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import type { Product, ProductVariant } from "@/lib/catalog";
import { useCart } from "@/components/cart";
import { formatRupiah } from "@/lib/format";

export function ProductDetailOptions({ product, selectedVariantId }: { product: Product; selectedVariantId: string }) {
  const selected = product.variants.find((variant) => variant.id === selectedVariantId) ?? product.variants[0];
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const { add } = useCart();
  if (!selected) return <p className="mt-6 rounded-xl bg-vanilla p-4 text-sm">Varian produk belum tersedia.</p>;
  const selectedImage = selected.image_path || `/images/products/${product.slug}.JPG`;
  function addSelected(variant: ProductVariant) {
    add({ variantId: variant.id, productSlug: product.slug, productName: product.name, variantName: variant.name, price: variant.price_idr }, quantity);
    setAdded(true);
  }

  return <>
    <div className="relative aspect-square overflow-hidden rounded-[2.5rem] bg-bomb/35"><img src={selectedImage} alt={`${product.name} ${selected.name}`} className="h-full w-full object-cover"/></div>
    <div>
      <span className="rounded-full bg-bomb/35 px-3 py-1 text-xs font-bold uppercase tracking-widest text-jam">{product.category}</span>
      <h1 className="display mt-5 text-5xl font-bold">{product.name}</h1>
      <p className="mt-4 text-lg leading-8 text-cocoa/65">{product.description || "Dibuat segar dalam batch kecil, dengan bahan pilihan."}</p>
      <fieldset className="mt-7"><legend className="mb-3 font-bold">Pilih varian</legend><div className="space-y-2">{product.variants.map((variant) => {
        const active = variant.id === selected.id;
        return <Link key={variant.id} href={`/produk/${product.slug}?variant=${encodeURIComponent(variant.sku || variant.id)}`} aria-current={active ? "true" : undefined} className={`flex items-center justify-between gap-3 rounded-2xl border px-5 py-4 transition ${active ? "border-jam bg-jam/5 ring-1 ring-jam" : "border-cocoa/10 bg-white/70 hover:border-jam/40"}`}><span className="font-semibold">{variant.name}</span><span className="font-bold text-jam">{formatRupiah(variant.price_idr)}</span></Link>;
      })}</div></fieldset>
      <p className="mt-5 flex items-center justify-between border-t border-cocoa/10 pt-4 text-sm"><span>Harga</span><strong className="text-lg text-jam">{formatRupiah(selected.price_idr)}</strong></p>
      <div className="mt-4 flex items-center justify-between"><span className="text-sm font-bold">Jumlah</span><div className="flex items-center gap-3"><button type="button" aria-label="Kurangi jumlah" onClick={() => setQuantity((count) => Math.max(1, count - 1))} className="grid h-9 w-9 place-items-center rounded-full bg-vanilla"><Minus size={15}/></button><span className="w-5 text-center font-bold">{quantity}</span><button type="button" aria-label="Tambah jumlah" onClick={() => setQuantity((count) => Math.min(50, count + 1))} className="grid h-9 w-9 place-items-center rounded-full bg-vanilla"><Plus size={15}/></button></div></div>
      <p className="mt-4 flex items-center justify-between text-sm"><span>Total sementara</span><strong className="text-lg text-jam">{formatRupiah(selected.price_idr * quantity)}</strong></p>
      <button type="button" onClick={() => addSelected(selected)} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-jam px-5 py-3 text-sm font-bold text-white transition hover:bg-cocoa">{added ? <><Check size={16}/> Ditambahkan ke keranjang</> : "Tambah ke keranjang"}</button>
      <div className="mt-6 space-y-3 text-sm text-cocoa/70"><p>Produksi setiap Sabtu, pengiriman Minggu atau Senin.</p><p>Pesanan Sabtu sampai Senin masuk ke batch berikutnya.</p></div>
    </div>
  </>;
}
