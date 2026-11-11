import { getPublicSupabase } from "@/lib/supabase";
export { formatRupiah } from "@/lib/format";

export type ProductVariant = {
  id: string;
  name: string;
  price_idr: number;
  unit_label: string;
  sort_order: number;
  image_path?: string | null;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  variants: ProductVariant[];
};

type ProductRow = Omit<Product, "category" | "variants"> & {
  category: { name: string } | null;
  variants: ProductVariant[];
};

export async function getProducts(): Promise<Product[]> {
  const supabase = getPublicSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("products")
    .select("id,slug,name,description,category:categories(name),variants:product_variants(id,name,price_idr,unit_label,sort_order,image_path)")
    .eq("active", true)
    .eq("variants.active", true)
    .order("sort_order", { foreignTable: "product_variants", ascending: true })
    .order("sort_order");
  if (error || !data) return [];
  return (data as unknown as ProductRow[]).map(({ category, ...product }) => ({
    ...product,
    category: category?.name ?? "Snek Bomb",
    variants: [...(product.variants ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  }));
}

export async function getProduct(slug: string): Promise<Product | null> {
  const products = await getProducts();
  return products.find((product) => product.slug === slug) ?? null;
}

