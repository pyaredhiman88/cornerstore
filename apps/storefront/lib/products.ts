import { cacheLife, cacheTag } from "next/cache";

const API = process.env.API_URL + "/api/v1";

export interface Product {
  id: number;
  slug: string;
  name: string;
  price: number;
  image: string;
  imageAlt: string | null;
  onSale: boolean;
}

// The edge is still an edge: check what the API sent
function isProduct(value: unknown): value is Product {
  return typeof value === "object" && value !== null
    && "id" in value && typeof value.id === "number"
    && "slug" in value && typeof value.slug === "string"
    && "name" in value && typeof value.name === "string"
    && "price" in value && typeof value.price === "number"
    && "image" in value && typeof value.image === "string";
}

export async function getProducts(): Promise<Product[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  const response = await fetch(`${API}/products?limit=12`);
  if (!response.ok) throw new Error(`Products: HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data?.items) || !data.items.every(isProduct)) throw new Error("Products: not a list of products");
  return data.items;
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  const response = await fetch(`${API}/products/slug/${encodeURIComponent(slug)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Product: HTTP ${response.status}`);
  const product = await response.json();
  if (!isProduct(product)) throw new Error("Product: not a product");
  // a label on this answer, so a change to this product can throw it away
  cacheTag(`product-${product.id}`);
  return product as Product & { description: string; inStock: boolean };
}

// Every active product (or only those on sale), fifty at a time (the API's largest page).
// The filter is an argument, so it is part of the cache key: the sale list is its own entry
export async function getAllProducts({ onSale = false }: { onSale?: boolean } = {}): Promise<Product[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  const all: Product[] = [];
  for (let page = 1; ; page++) {
    const response = await fetch(`${API}/products?limit=50&page=${page}${onSale ? "&onSale=true" : ""}`);
    if (!response.ok) throw new Error(`Products: HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data?.items) || !data.items.every(isProduct)) throw new Error("Products: not a list of products");
    all.push(...data.items);
    if (page >= data.pages) return all;
  }
}

export interface Category {
  slug: string;
  name: string;
  count: number;
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");
  const response = await fetch(`${API}/categories`);
  if (!response.ok) throw new Error(`Categories: HTTP ${response.status}`);
  return response.json();
}

// the API's sort: a field, with a minus for the other way round
export const SORTS = { price: "price", newest: "-createdAt" } as const;
export type Sort = keyof typeof SORTS;

// One category's products, in one order. Tagged with the category and with every product on the page:
// whichever changes, this answer is thrown away (a product moving category clears it through "products")
export async function getCategoryProducts(slug: string, sort: Sort): Promise<Product[]> {
  "use cache";
  cacheLife("hours");
  const response = await fetch(`${API}/products?category=${encodeURIComponent(slug)}&sort=${SORTS[sort]}&limit=50`);
  if (!response.ok) throw new Error(`Category products: HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data?.items) || !data.items.every(isProduct)) throw new Error("Category products: not a list of products");
  cacheTag("products", `category-${slug}`, ...data.items.map((p: Product) => `product-${p.id}`));
  return data.items;
}

export interface SearchResult {
  items: Product[];
  total: number;
  pages: number;
  // how many matches in each category; empty when the API searched without the search engine
  categories: { slug: string; count: number }[];
}

// A customer's search. Not cached here: almost every search is different, and the API keeps its own copies for a minute
export async function searchProducts(q: string, category: string | undefined, page: number): Promise<SearchResult> {
  const query = new URLSearchParams({ q, page: String(page), limit: "24" });
  if (category) query.set("category", category);
  const response = await fetch(`${API}/products?${query}`);
  if (!response.ok) throw new Error(`Search: HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data?.items) || !data.items.every(isProduct)) throw new Error("Search: not a list of products");
  const categories = Array.isArray(data.facets?.categories) ? data.facets.categories : [];
  return { items: data.items, total: data.total, pages: data.pages, categories };
}
