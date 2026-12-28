import { formatPrice } from "../lib/format";
import { useCartStore } from "../stores/cartStore";
import Button from "./ui/Button";
import Badge from "./ui/Badge";
import Card from "./ui/Card";
import type { Product } from "../types";

// A photo uploaded since Section 25 comes in three widths: let the browser pick the one that fits the card
function sizesOf(image: string) {
    if (!image.endsWith("-1200.webp")) return undefined;
    const base = image.slice(0, -"-1200.webp".length);
    return [400, 800, 1200].map(w => `${base}-${w}.webp ${w}w`).join(", ");
}

interface ProductCardProps {
    product: Product;
}

function ProductCard({ product }: ProductCardProps) {
    const addItem = useCartStore(state => state.addItem);
    const announce = useCartStore(state => state.announce);
    return (
        <li>
            <Card>
                {product.onSale && <span className="absolute left-3 top-3"><Badge tone="sale">Sale</Badge></span>}
                <img src={product.image} srcSet={sizesOf(product.image)} sizes="(max-width: 640px) 50vw, 300px" alt={product.name} />
                <h3><a href={`/products/${product.slug}`}>{product.name}</a></h3>
                <p className="price">{formatPrice(product.price)}</p>
                <Button onClick={() => { addItem(product.id); announce(`${product.name} added to cart`); }}>Add to cart</Button>
            </Card>
        </li>
    );
}

export default ProductCard;
