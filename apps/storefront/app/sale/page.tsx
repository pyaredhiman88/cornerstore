import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getAllProducts } from "@/lib/products";
import { formatPrice } from "../../../shared/format";

export const metadata: Metadata = {
  title: "Sale",
  description: "Everything on sale at Cornerstore, on one page.",
  alternates: { canonical: "/sale" },
  openGraph: { title: "Sale", description: "Everything on sale at Cornerstore, on one page.", url: "/sale" }
};

// Everything on sale, on one page: cached with the "products" tag, so a save in the admin clears it
export default async function SalePage() {
  const products = await getAllProducts({ onSale: true });
  return (
    <>
      <h2>On sale</h2>
      {products.length === 0 ? (
        <p>Nothing is on sale right now.</p>
      ) : (
        <ul className="products">
          {products.map(p => (
            <li key={p.id}>
              <Link href={`/products/${p.slug}`}>
                <Image
                  src={p.image} alt={p.imageAlt ?? p.name} width={600} height={600}
                  sizes="(max-width: 700px) 100vw, 33vw" className="aspect-square w-full object-cover"
                />
                <h3>{p.name}</h3>
              </Link>
              <p>{formatPrice(p.price)}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
