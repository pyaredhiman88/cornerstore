import type { MetadataRoute } from "next";
import { getAllProducts, getCategories } from "@/lib/products";

const SITE = process.env.SITE_URL ?? "http://localhost:5173";

// The pages we'd like found: built from the database, so a new product is in it the moment it exists
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getAllProducts(), getCategories()]);
  return [
    { url: SITE },
    ...categories.map(c => ({ url: `${SITE}/categories/${c.slug}` })),
    { url: `${SITE}/sale` },
    ...products.map(p => ({ url: `${SITE}/products/${p.slug}` }))
  ];
}
