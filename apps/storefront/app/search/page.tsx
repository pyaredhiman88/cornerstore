import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { searchProducts } from "@/lib/products";
import { formatPrice } from "../../../shared/format";

export const metadata: Metadata = {
  title: "Search",
  // a page of search results is different for every search: search engines shouldn't list it
  robots: { index: false }
};

// The search box's answers. The address holds the question (?q=mug&category=drinkware), so a search can be shared and reloaded.
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Suspense fallback={<section aria-busy="true" />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";

async function Results({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const asked = await searchParams;
  const q = one(asked.q).slice(0, 100);
  const category = one(asked.category) || undefined;
  const page = Math.max(1, Number(one(asked.page)) || 1);
  if (!q) return <section><h2>Search</h2><p>Type what you&rsquo;re looking for in the box above.</p></section>;

  const found = await searchProducts(q, category, page);
  const link = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams({ q });
    const all = { category, ...changes };
    for (const [k, v] of Object.entries(all)) if (v) next.set(k, v);
    return `/search?${next}`;
  };
  return (
    <section>
      <h2>{found.total === 0 ? `Nothing found for “${q}”` : `${found.total} found for “${q}”`}</h2>
      <div className={found.categories.length > 0 ? "mt-4 grid gap-8 md:grid-cols-[12rem_1fr]" : "mt-4"}>
        {found.categories.length > 0 && (
          // the counts come with the search: how many matches in each category. Click one to see only those
          <nav aria-label="Categories" className="flex flex-col items-stretch gap-2 self-start text-sm">
            <h3 className="mb-2 font-semibold">Categories</h3>
            <ul className="space-y-1">
              {found.categories.map(c => (
                <li key={c.slug}>
                  <Link href={link({ category: c.slug === category ? undefined : c.slug, page: undefined })}
                    aria-current={c.slug === category ? "page" : undefined}
                    className={`flex justify-between gap-4 rounded px-2 py-1 capitalize hover:bg-line ${c.slug === category ? "bg-brand text-white hover:bg-brand-dark" : ""}`}>
                    <span>{c.slug}</span><span>{c.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div>
          <ul className="products">
            {found.items.map(p => (
              <li key={p.id}>
                <Link href={`/products/${p.slug}`}>
                  <Image src={p.image} alt={p.imageAlt ?? p.name} width={600} height={600}
                    sizes="(max-width: 700px) 100vw, 33vw" className="aspect-square w-full object-cover" />
                  <h3>{p.name}</h3>
                </Link>
                <p>{formatPrice(p.price)}</p>
              </li>
            ))}
          </ul>
          {found.pages > 1 && (
            <p className="pager">
              {page > 1 && <Link href={link({ page: String(page - 1) })}>Previous</Link>}
              <span>Page {page} of {found.pages}</span>
              {page < found.pages && <Link href={link({ page: String(page + 1) })}>Next</Link>}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
