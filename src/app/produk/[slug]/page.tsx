import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { CartButton } from "@/components/cart";
import { ProductDetailOptions } from "@/components/product-detail-options";
import { getProduct } from "@/lib/catalog";
import { getSiteUrl } from "@/lib/site-url";
import { getSiteSeoSettings } from "@/lib/site-seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [product, seo] = await Promise.all([getProduct(slug), getSiteSeoSettings()]);
  if (!product) return { title: "Produk tidak ditemukan" };
  const title = product.meta_title.trim() || `${product.name} — ${seo.site_name}`;
  const description = product.meta_description.trim() || product.description || `Pesan ${product.name} dari ${seo.site_name}. Dibuat segar dalam batch kecil.`;
  const image = product.variants.find((variant) => variant.image_path)?.image_path || seo.social_image_path;
  return { title, description, alternates: { canonical: `/produk/${product.slug}` }, openGraph: { type: "website", title, description, images: [{ url: image, alt: product.name }] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ variant?: string }> }) {
  const [{ slug }, query, seo] = await Promise.all([params, searchParams, getSiteSeoSettings()]);
  const product = await getProduct(slug);
  if (!product) notFound();
  const selected = product.variants.find((variant) => variant.sku === query.variant || variant.id === query.variant) ?? product.variants[0];
  const baseUrl = new URL(`/produk/${product.slug}`, getSiteUrl()).toString();
  const imageFor = (path?: string | null) => new URL(path || seo.social_image_path, getSiteUrl()).toString();
  const offerFor = (variant: typeof selected) => ({
    "@type": "Offer",
    url: `${baseUrl}?variant=${encodeURIComponent(variant?.sku || variant?.id || "")}`,
    priceCurrency: "IDR",
    price: variant?.price_idr,
    availability: "https://schema.org/PreOrder",
    itemCondition: "https://schema.org/NewCondition",
  });
  const structuredData = product.variants.length > 1 ? {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    "@id": `${baseUrl}#product-group`,
    name: product.name,
    description: product.description,
    url: baseUrl,
    productGroupID: product.slug,
    brand: { "@type": "Brand", name: seo.site_name },
    hasVariant: product.variants.map((variant) => ({
      "@type": "Product",
      "@id": `${baseUrl}#variant-${variant.id}`,
      ...(variant.sku ? { sku: variant.sku } : {}),
      name: `${product.name} — ${variant.name}`,
      description: `${product.description || product.name} Varian ${variant.name}.`,
      image: imageFor(variant.image_path),
      inProductGroupWithID: product.slug,
      offers: offerFor(variant),
    })),
  } : {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${baseUrl}#product`,
    ...(selected?.sku ? { sku: selected.sku } : {}),
    name: product.name,
    description: product.description,
    image: imageFor(selected?.image_path),
    brand: { "@type": "Brand", name: seo.site_name },
    offers: offerFor(selected),
  };
  const safeStructuredData = JSON.stringify(structuredData).replace(/</g, "\\u003c");

  return <main className="min-h-screen">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeStructuredData }}/>
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><Brand/><div className="flex items-center gap-4"><CartButton/><Link href="/#menu" className="flex items-center gap-2 text-sm font-bold text-jam"><ArrowLeft size={16}/> Kembali ke menu</Link></div></header>
    <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 pt-6 md:grid-cols-2 md:items-center"><ProductDetailOptions product={product} selectedVariantId={selected?.id ?? ""}/></div>
  </main>;
}
