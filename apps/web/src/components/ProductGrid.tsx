import ProductCard from "./ProductCard";
import type { Product } from "../types";

interface ProductGridProps {
    products: Product[];
}

function ProductGrid({ products }: ProductGridProps) {
    if (products.length === 0) {
        return <p>No products match your search.</p>;
    }
    return (
        <ul className="products">
            {products.map(product => <ProductCard key={product.id} product={product} />)}
        </ul>
    );
}

export default ProductGrid;
