import Link from "next/link";
import Image from "next/image";
import { getProducts } from "@/lib/products";
import { formatPrice } from "../../shared/format";

export default async function HomePage() {
  const products = await getProducts();
  return (
    <>
      <h2>All products</h2>
      <ul className="products">
        {products.map((p, i) => (
          <li key={p.id}>
            <Link href={`/products/${p.slug}`}>
              <Image
                src={p.image} alt={p.imageAlt ?? p.name} width={600} height={600}
                sizes="(max-width: 700px) 100vw, 33vw" className="aspect-square w-full object-cover"
                loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : "auto"}
              />
              <h3>{p.name}</h3>
            </Link>
            <p>{formatPrice(p.price)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
