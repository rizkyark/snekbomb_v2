"use client";

import { useState } from "react";

type Variant = { id: string; name: string; sku: string | null; price_idr: number; cost_idr: number; unit_label: string; image_path: string | null; active: boolean; sort_order: number };
type Product = { id: string; name: string; slug: string; description: string; category_id: string | null; category_name: string; active: boolean; sort_order: number; meta_title: string; meta_description: string; variants: Variant[] };
type Category = { id: string; name: string };
type DraftVariant = Omit<Variant, "id" | "image_path" | "sku"> & { image_path: string; sku: string };

const blankVariant: DraftVariant = { name: "", sku: "", price_idr: 0, cost_idr: 0, unit_label: "pcs", image_path: "", active: true, sort_order: 0 };
const field = "mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 bg-white px-3 py-2.5 text-sm font-normal text-cocoa";

export function AdminProductManager({ initialProducts, categories }: { initialProducts: Product[]; categories: Category[] }) {
  const [products, setProducts] = useState(initialProducts);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [newVariants, setNewVariants] = useState<Record<string, DraftVariant>>({});
  const [newProduct, setNewProduct] = useState({ name: "", slug: "", description: "", category_id: "", active: true, sort_order: products.length + 1, meta_title: "", meta_description: "", first_variant: { ...blankVariant } });

  async function send(url: string, method: "POST" | "PATCH", body: unknown) {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? "Perubahan gagal disimpan.");
    return data;
  }

  async function saveProduct(product: Product) {
    setBusy(product.id); setError(""); setNotice("");
    try {
      await send(`/api/admin/products/${product.id}`, "PATCH", { name: product.name, slug: product.slug, description: product.description, category_id: product.category_id, active: product.active, sort_order: product.sort_order, meta_title: product.meta_title, meta_description: product.meta_description });
      setNotice(`Produk “${product.name}” berhasil disimpan.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Produk gagal disimpan."); }
    finally { setBusy(""); }
  }

  async function saveVariant(productId: string, variant: Variant) {
    setBusy(variant.id); setError(""); setNotice("");
    try {
      await send(`/api/admin/products/variants/${variant.id}`, "PATCH", { name: variant.name, sku: variant.sku ?? "", price_idr: Number(variant.price_idr), cost_idr: Number(variant.cost_idr), unit_label: variant.unit_label, image_path: variant.image_path ?? "", active: variant.active, sort_order: Number(variant.sort_order) });
      setNotice("Varian berhasil diperbarui.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Varian gagal disimpan."); }
    finally { setBusy(""); }
  }

  async function addVariant(product: Product) {
    const draft = newVariants[product.id];
    if (!draft?.name.trim()) { setError("Isi nama varian terlebih dahulu."); return; }
    setBusy(`new-${product.id}`); setError(""); setNotice("");
    try {
      await send(`/api/admin/products/${product.id}/variants`, "POST", draft);
      setNewVariants((items) => { const next = { ...items }; delete next[product.id]; return next; });
      window.location.reload();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Varian gagal ditambahkan."); setBusy(""); }
  }

  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("create"); setError(""); setNotice("");
    try {
      await send("/api/admin/products", "POST", { ...newProduct, category_id: newProduct.category_id || null, first_variant: { ...newProduct.first_variant, price_idr: Number(newProduct.first_variant.price_idr) } });
      window.location.reload();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Produk gagal dibuat."); setBusy(""); }
  }

  function changeProduct(id: string, patch: Partial<Product>) {
    setProducts((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item));
  }
  function changeVariant(productId: string, variantId: string, patch: Partial<Variant>) {
    setProducts((items) => items.map((item) => item.id === productId ? { ...item, variants: item.variants.map((variant) => variant.id === variantId ? { ...variant, ...patch } : variant) } : item));
  }

  return <div className="mt-6 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-cocoa/60">Kelola nama, harga, varian, foto, dan teks SEO produk.</p><button type="button" onClick={() => setShowNew((value) => !value)} className="rounded-full bg-jam px-5 py-2.5 text-sm font-bold text-white">{showNew ? "Tutup form" : "Tambah produk"}</button></div>
    {(error || notice) && <p role={error ? "alert" : "status"} className={`rounded-xl p-4 text-sm ${error ? "bg-red-50 text-red-800" : "bg-green-50 text-green-900"}`}>{error || notice}</p>}

    {showNew && <form onSubmit={createProduct} className="grid min-w-0 gap-3 rounded-2xl border border-jam/15 bg-vanilla p-4 sm:grid-cols-2 sm:p-5">
      <h3 className="font-bold sm:col-span-2">Produk baru</h3>
      <label className="text-sm font-semibold">Nama<input required maxLength={120} value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className={field}/></label>
      <label className="text-sm font-semibold">Slug URL<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={140} value={newProduct.slug} onChange={(e) => setNewProduct({ ...newProduct, slug: e.target.value })} placeholder="contoh-produk" className={field}/></label>
      <label className="text-sm font-semibold">Kategori<select value={newProduct.category_id} onChange={(e) => setNewProduct({ ...newProduct, category_id: e.target.value })} className={field}><option value="">Tanpa kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label className="text-sm font-semibold">Urutan tampil<input type="number" min="0" value={newProduct.sort_order} onChange={(e) => setNewProduct({ ...newProduct, sort_order: Number(e.target.value) })} className={field}/></label>
      <label className="text-sm font-semibold sm:col-span-2">Deskripsi<textarea maxLength={2000} rows={2} value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className={field}/></label>
      <label className="text-sm font-semibold">Judul SEO<input maxLength={70} value={newProduct.meta_title} onChange={(e) => setNewProduct({ ...newProduct, meta_title: e.target.value })} className={field}/><span className="text-xs font-normal text-cocoa/50">Opsional, maksimal 70 karakter.</span></label>
      <label className="text-sm font-semibold">Deskripsi SEO<textarea maxLength={170} rows={2} value={newProduct.meta_description} onChange={(e) => setNewProduct({ ...newProduct, meta_description: e.target.value })} className={field}/><span className="text-xs font-normal text-cocoa/50">Opsional, maksimal 170 karakter.</span></label>
      <div className="grid gap-3 rounded-xl bg-white p-3 sm:col-span-2 sm:grid-cols-2"><p className="text-sm font-bold sm:col-span-2">Varian pertama</p><label className="text-sm font-semibold">Nama varian<input required value={newProduct.first_variant.name} onChange={(e) => setNewProduct({ ...newProduct, first_variant: { ...newProduct.first_variant, name: e.target.value } })} className={field}/></label><label className="text-sm font-semibold">SKU unik<input required maxLength={80} value={newProduct.first_variant.sku} onChange={(e) => setNewProduct({ ...newProduct, first_variant: { ...newProduct.first_variant, sku: e.target.value } })} className={field}/></label><label className="text-sm font-semibold">Harga jual (Rp)<input required type="number" min="0" value={newProduct.first_variant.price_idr} onChange={(e) => setNewProduct({ ...newProduct, first_variant: { ...newProduct.first_variant, price_idr: Number(e.target.value) } })} className={field}/></label><label className="text-sm font-semibold">HPP (Rp)<input required type="number" min="0" value={newProduct.first_variant.cost_idr} onChange={(e) => setNewProduct({ ...newProduct, first_variant: { ...newProduct.first_variant, cost_idr: Number(e.target.value) } })} className={field}/></label><label className="text-sm font-semibold">Label satuan<input required value={newProduct.first_variant.unit_label} onChange={(e) => setNewProduct({ ...newProduct, first_variant: { ...newProduct.first_variant, unit_label: e.target.value } })} className={field}/></label><label className="text-sm font-semibold">Path/URL gambar<input value={newProduct.first_variant.image_path} onChange={(e) => setNewProduct({ ...newProduct, first_variant: { ...newProduct.first_variant, image_path: e.target.value } })} placeholder="/images/products/nama.jpg" className={field}/></label></div>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={newProduct.active} onChange={(e) => setNewProduct({ ...newProduct, active: e.target.checked })}/> Tampilkan di katalog</label>
      <button disabled={busy === "create"} className="rounded-full bg-jam px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy === "create" ? "Menyimpan..." : "Buat produk"}</button>
    </form>}

    {products.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-cocoa/60">Belum ada produk.</p>}
    {products.map((product) => <section key={product.id} className="min-w-0 rounded-2xl border border-cocoa/10 bg-white p-4 shadow-soft sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-extrabold">{product.name}</h3><p className="text-xs text-cocoa/50">/produk/{product.slug} · {product.active ? "Aktif" : "Disembunyikan"}</p></div><button type="button" onClick={() => void saveProduct(product)} disabled={busy === product.id} className="rounded-full bg-jam px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy === product.id ? "Menyimpan..." : "Simpan produk"}</button></div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Nama<input value={product.name} onChange={(e) => changeProduct(product.id, { name: e.target.value })} className={field}/></label>
        <label className="text-sm font-semibold">Slug<input value={product.slug} onChange={(e) => changeProduct(product.id, { slug: e.target.value })} className={field}/></label>
        <label className="text-sm font-semibold">Kategori<select value={product.category_id ?? ""} onChange={(e) => changeProduct(product.id, { category_id: e.target.value || null, category_name: categories.find((category) => category.id === e.target.value)?.name ?? "Snek Bomb" })} className={field}><option value="">Tanpa kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="text-sm font-semibold">Urutan tampil<input type="number" min="0" value={product.sort_order} onChange={(e) => changeProduct(product.id, { sort_order: Number(e.target.value) })} className={field}/></label>
        <label className="text-sm font-semibold sm:col-span-2">Deskripsi<textarea rows={2} value={product.description} onChange={(e) => changeProduct(product.id, { description: e.target.value })} className={field}/></label>
        <label className="text-sm font-semibold">Judul SEO<input maxLength={70} value={product.meta_title} onChange={(e) => changeProduct(product.id, { meta_title: e.target.value })} className={field}/><span className="text-xs font-normal text-cocoa/50">{product.meta_title.length}/70. Kosongkan untuk judul otomatis.</span></label>
        <label className="text-sm font-semibold">Deskripsi SEO<textarea rows={2} maxLength={170} value={product.meta_description} onChange={(e) => changeProduct(product.id, { meta_description: e.target.value })} className={field}/><span className="text-xs font-normal text-cocoa/50">{product.meta_description.length}/170. Kosongkan untuk deskripsi otomatis.</span></label>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={product.active} onChange={(e) => changeProduct(product.id, { active: e.target.checked })}/> Produk aktif dan terlihat di toko</label>
      </div>
      <div className="mt-5 flex items-center justify-between gap-2"><h4 className="font-bold">Varian dan harga</h4><button type="button" onClick={() => setNewVariants((items) => ({ ...items, [product.id]: items[product.id] ?? { ...blankVariant, sort_order: product.variants.length + 1 } }))} className="rounded-full border border-jam/20 px-3 py-2 text-xs font-bold text-jam">Tambah varian</button></div>
      {newVariants[product.id] && <div className="mt-3 grid min-w-0 gap-3 rounded-xl border border-jam/20 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-bold text-cocoa/65">Nama varian<input value={newVariants[product.id].name} onChange={(e) => setNewVariants((items) => ({ ...items, [product.id]: { ...items[product.id], name: e.target.value } }))} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">SKU unik<input value={newVariants[product.id].sku} onChange={(e) => setNewVariants((items) => ({ ...items, [product.id]: { ...items[product.id], sku: e.target.value } }))} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">Harga jual (Rp)<input type="number" min="0" value={newVariants[product.id].price_idr} onChange={(e) => setNewVariants((items) => ({ ...items, [product.id]: { ...items[product.id], price_idr: Number(e.target.value) } }))} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">HPP (Rp)<input type="number" min="0" value={newVariants[product.id].cost_idr} onChange={(e) => setNewVariants((items) => ({ ...items, [product.id]: { ...items[product.id], cost_idr: Number(e.target.value) } }))} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">Label satuan<input value={newVariants[product.id].unit_label} onChange={(e) => setNewVariants((items) => ({ ...items, [product.id]: { ...items[product.id], unit_label: e.target.value } }))} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">Path/URL gambar<input value={newVariants[product.id].image_path} onChange={(e) => setNewVariants((items) => ({ ...items, [product.id]: { ...items[product.id], image_path: e.target.value } }))} className={field}/></label>
        <button type="button" disabled={busy === `new-${product.id}`} onClick={() => void addVariant(product)} className="rounded-full bg-jam px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy === `new-${product.id}` ? "Menyimpan..." : "Simpan varian baru"}</button>
        <button type="button" onClick={() => setNewVariants((items) => { const next = { ...items }; delete next[product.id]; return next; })} className="rounded-full border border-cocoa/15 px-4 py-2 text-xs font-bold">Batal</button>
      </div>}
      <div className="mt-3 space-y-3">{product.variants.map((variant) => <div key={variant.id} className="grid min-w-0 gap-3 rounded-xl bg-vanilla p-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-bold text-cocoa/65">Varian<input value={variant.name} onChange={(e) => changeVariant(product.id, variant.id, { name: e.target.value })} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">SKU<input value={variant.sku ?? ""} onChange={(e) => changeVariant(product.id, variant.id, { sku: e.target.value })} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">Harga jual (Rp)<input type="number" min="0" value={variant.price_idr} onChange={(e) => changeVariant(product.id, variant.id, { price_idr: Number(e.target.value) })} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">HPP (Rp)<input type="number" min="0" value={variant.cost_idr} onChange={(e) => changeVariant(product.id, variant.id, { cost_idr: Number(e.target.value) })} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">Label satuan<input value={variant.unit_label} onChange={(e) => changeVariant(product.id, variant.id, { unit_label: e.target.value })} className={field}/></label>
        <label className="text-xs font-bold text-cocoa/65">Path/URL gambar<input value={variant.image_path ?? ""} onChange={(e) => changeVariant(product.id, variant.id, { image_path: e.target.value })} placeholder="/images/products/foto.jpg" className={field}/></label>
        <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={variant.active} onChange={(e) => changeVariant(product.id, variant.id, { active: e.target.checked })}/> Varian aktif</label>
        <button type="button" disabled={busy === variant.id} onClick={() => void saveVariant(product.id, variant)} className="rounded-full border border-cocoa/15 bg-white px-4 py-2 text-xs font-bold disabled:opacity-50">{busy === variant.id ? "Menyimpan..." : "Simpan varian"}</button>
      </div>)}</div>
    </section>)}
  </div>;
}
