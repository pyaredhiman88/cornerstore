import { Suspense } from "react";
import type { Metadata } from "next";
import Track from "@/components/Track";
import { notFound } from "next/navigation";
import Image from "next/image";
import { getProductBySlug, getProducts } from "@/lib/products";
import { formatPrice } from "../../../../shared/format";
import Stock from "@/components/Stock";

// The products to build ahead of time: the first page of the catalogue. Any other is built on its first visit
export async function generateStaticParams() {
  const products = await getProducts();
  return products.map(p => ({ slug: p.slug }));
}

// Each product describes itself: the title and description a search result shows, the card a shared link shows
export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.description,
      url: `/products/${product.slug}`,
      images: [{ url: product.image, alt: product.imageAlt ?? product.name }]
    }
  };
}

// The shell is the same for every product; the part that depends on the address streams in inside Suspense
export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<section className="product" aria-busy="true" />}>
      <Product params={params} />
    </Suspense>
  );
}

async function Product({ params }: { params: PageProps<"/products/[slug]">["params"] }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  return (
    <section className="product">
      <Track productId={product.id} />
      {/* For search engines: this page is a Product, with an Offer. The same values the page shows */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLd(product) }} />
      {/* the first thing the customer came to see: not lazy, and fetched early */}
      <Image
        src={product.image} alt={product.imageAlt ?? product.name} width={1200} height={900}
        sizes="(max-width: 700px) 100vw, 50vw" loading="eager" fetchPriority="high" className="w-full object-cover"
      />
      <div>
        <h2>{product.name}</h2>
        <p><strong>{formatPrice(product.price)}</strong></p>
        <p>{product.description}</p>
        {/* the button goes with the stock line: nobody can add what's sold out */}
        <Suspense fallback={<><p className="h-6 w-28 rounded bg-line" /><button type="button" disabled>Add to cart</button></>}>
          <Stock id={product.id} name={product.name} />
        </Suspense>
      </div>
    </section>
  );
}

const SITE = process.env.SITE_URL ?? "http://localhost:5173";

// Structured data, in the shared vocabulary of schema.org
function productJsonLd(product: Awaited<ReturnType<typeof getProductBySlug>> & {}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: new URL(product.image, SITE).href,
    offers: {
      "@type": "Offer",
      price: (product.price / 100).toFixed(2),
      priceCurrency: "USD",
      availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${SITE}/products/${product.slug}`
    }
  };
  // the name and description were typed by a person: a "<" can't close our script tag
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
