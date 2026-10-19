"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ShoppingBag, Trash2 } from "lucide-react";
import { formatRupiah } from "@/lib/format";

export type CartLine = {
  variantId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  price: number;
  quantity: number;
};

type CartContextValue = {
  items: CartLine[];
  hydrated: boolean;
  count: number;
  total: number;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "snekbomb-cart-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartLine[];
        if (Array.isArray(parsed)) setItems(parsed.filter((item) => item && typeof item.variantId === "string" && Number.isFinite(item.price) && Number.isFinite(item.quantity)));
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [hydrated, items]);

  const value = useMemo<CartContextValue>(() => ({
    items,
    hydrated,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    total: items.reduce((sum, item) => sum + item.quantity * item.price, 0),
    add: (line, quantity = 1) => setItems((current) => {
      const found = current.find((item) => item.variantId === line.variantId);
      if (found) return current.map((item) => item.variantId === line.variantId ? { ...item, quantity: item.quantity + quantity } : item);
      return [...current, { ...line, quantity }];
    }),
    setQuantity: (variantId, quantity) => setItems((current) => quantity < 1 ? current.filter((item) => item.variantId !== variantId) : current.map((item) => item.variantId === variantId ? { ...item, quantity: Math.min(quantity, 50) } : item)),
    remove: (variantId) => setItems((current) => current.filter((item) => item.variantId !== variantId)),
    clear: () => setItems([]),
  }), [items, hydrated]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}

export function CartButton() {
  const { count } = useCart();
  return <Link href="/checkout" aria-label={`Keranjang, ${count} produk`} className="relative grid h-10 w-10 place-items-center rounded-full border border-cocoa/10 bg-white text-jam transition hover:bg-bomb/20">
    <ShoppingBag size={18}/>{count > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-jam px-1 text-[10px] font-bold text-white">{count}</span>}
  </Link>;
}

export function CartContents() {
  const { items, hydrated, total, setQuantity, remove } = useCart();
  if (!hydrated) return <div className="mt-8 h-24 animate-pulse rounded-2xl bg-cocoa/5"/>;
  if (!items.length) return <div className="mt-8 rounded-2xl bg-vanilla p-6 text-center"><p className="font-bold">Keranjangmu masih kosong</p><Link href="/#menu" className="mt-3 inline-block text-sm font-bold text-jam underline">Pilih camilan</Link></div>;
  return <div className="mt-5 space-y-3">{items.map((item) => <article key={item.variantId} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cocoa/10 bg-white p-4"><div className="min-w-0"><p className="font-bold">{item.productName}</p><p className="mt-1 text-sm text-cocoa/60">{item.variantName} · {formatRupiah(item.price)} / unit</p><p className="mt-1 text-sm font-bold text-jam">{formatRupiah(item.price * item.quantity)}</p></div><div className="flex items-center gap-2"><button type="button" aria-label={`Kurangi ${item.productName}`} onClick={() => setQuantity(item.variantId, item.quantity - 1)} className="grid h-9 w-9 place-items-center rounded-full bg-vanilla font-bold">−</button><span className="w-6 text-center text-sm font-bold">{item.quantity}</span><button type="button" aria-label={`Tambah ${item.productName}`} onClick={() => setQuantity(item.variantId, item.quantity + 1)} className="grid h-9 w-9 place-items-center rounded-full bg-vanilla font-bold">+</button><button type="button" aria-label={`Hapus ${item.productName}`} onClick={() => remove(item.variantId)} className="ml-1 grid h-9 w-9 place-items-center rounded-full text-jam hover:bg-jam/5"><Trash2 size={16}/></button></div></article>)}<div className="flex items-center justify-between border-t border-cocoa/10 pt-4"><span className="font-semibold">Subtotal sementara</span><span className="text-lg font-bold text-jam">{formatRupiah(total)}</span></div><p className="text-xs leading-5 text-cocoa/50">Harga akhir dihitung ulang dari database saat order dibuat.</p></div>;
}
