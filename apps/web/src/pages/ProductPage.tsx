import { useParams } from "react-router";
import { formatPrice } from "../lib/format";
import NotFoundPage from "./NotFoundPage";
import usePageTitle from "../hooks/usePageTitle";
import useProducts from "../hooks/useProducts";
import { track } from "../lib/track";
import { useCartStore } from "../stores/cartStore";

function ProductPage() {
    const { products, loading } = useProducts();
    const addItem = useCartStore(state => state.addItem);
    const announce = useCartStore(state => state.announce);
    const { id } = useParams();
    const product = products.find(p => p.id === Number(id));
    usePageTitle(product ? product.name : "Not found");
    if (loading) return <p role="status">Loading...</p>;
    if (!product) return <NotFoundPage />;
    return (
        <section className="product">
            <img src={product.image} alt={product.name} />
            <div>
                <h2>{product.name}</h2>
                <p><strong>{formatPrice(product.price)}</strong></p>
                <button type="button" onClick={() => {
                    addItem(product.id); announce(`${product.name} added to cart`); track("add_to_cart", { productId: product.id });
                }}>Add to cart</button>
            </div>
        </section>
    );
}

export default ProductPage;
