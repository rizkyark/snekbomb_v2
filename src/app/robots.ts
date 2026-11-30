import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/produk/"], disallow: ["/admin/", "/api/", "/checkout", "/pesanan/", "/upload-bukti/"] }],
    sitemap: new URL("sitemap.xml", getSiteUrl()).toString(),
  };
}
