import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/catalog";
import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const products = await getProducts();
  return [
    { url: base.toString(), changeFrequency: "weekly", priority: 1 },
    ...products.map((product) => ({ url: new URL(`/produk/${product.slug}`, base).toString(), changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
