import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getCategories, getCategoryProducts, SORTS, type Sort } from "@/lib/products";
import { formatPrice } from "../../../../shared/format";

export async function generateStaticParams() {
  return (await getCategories()).map(c => ({ slug: c.slug }));
}

async function findCategory(slug: string) {
  return (await getCategories()).find(c => c.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) return {};
  const first = (await getCategoryProducts(slug, "price"))[0];
  const description = `${category.count} ${category.name.toLowerCase()} products at Cornerstore, from ${first ? formatPrice(first.price) : "a few dollars"}.`;
  return {
    title: category.name,
    description,
    // one address for every sort order: the sorted versions are the same page
    alternates: { canonical: `/categories/${slug}` },
    openGraph: { title: category.name, description, url: `/categories/${slug}`, images: first ? [{ url: first.image, alt: first.imageAlt ?? first.name }] : [] }
  };
}

// Same as the product page: the address is read inside Suspense, so the shell is shared by every category
export default function CategoryPage({ params, searchParams }: PageProps<"/categories/[slug]">) {
  return (
    <Suspense fallback={<section aria-busy="true" />}>
      <Category params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Category({ params, searchParams }: Pick<PageProps<"/categories/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) notFound();
  return (
    <section>
      <h2>{category.name}</h2>
      <Suspense fallback={<p className="h-6 w-40 rounded bg-line" />}>
        <SortedGrid slug={slug} searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

// The sort is part of the address (?sort=newest), so each order is its own server-rendered, cached answer
async function SortedGrid({ slug, searchParams }: { slug: string; searchParams: PageProps<"/categories/[slug]">["searchParams"] }) {
  const asked = (await searchParams).sort;
  const sort: Sort = asked === "newest" ? "newest" : "price";
  const products = await getCategoryProducts(slug, sort);
  return (
    <>
      <nav aria-label="Sort" className="my-4 flex gap-4">
        {(Object.keys(SORTS) as Sort[]).map(s => (
          <Link key={s} href={`/categories/${slug}?sort=${s}`} aria-current={s === sort ? "page" : undefined}
            className={s === sort ? "font-semibold underline" : ""}>
            {s === "price" ? "Cheapest first" : "Newest first"}
          </Link>
        ))}
      </nav>
      <ul className="products">
        {products.map(p => (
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
    </>
  );
}
