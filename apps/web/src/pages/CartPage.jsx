import { Link } from "react-router";
import usePageTitle from "../hooks/usePageTitle";
import useCartTotals from "../hooks/useCartTotals";
import { useCartStore } from "../stores/cartStore";
import { formatPrice } from "../lib/format";
import { lineTotal } from "../lib/cart";
import Button from "../components/ui/Button";

function CartPage() {
    usePageTitle("Cart");
    const { lines, products, loading, subtotal, shipping, total } = useCartTotals();
    const changeQuantity = useCartStore(state => state.changeQuantity);
    const removeItem = useCartStore(state => state.removeItem);
    if (loading) return <p role="status">Loading your cart...</p>;
    if (lines.length === 0) return (
        <>
            <h2>Your cart</h2>
            <p>Your cart is empty. <Link to="/">Back to the shop</Link></p>
        </>
    );
    return (
        <>
            <h2>Your cart</h2>
            <ul className="cart-lines">
                {lines.map(item => {
                    const product = products.find(p => p.id === item.productId);
                    return (
                        <li key={item.productId}>
                            <span>{product.name}</span>
                            <Button variant="secondary" aria-label={`One less ${product.name}`} onClick={() => changeQuantity(item.productId, -1)}>-</Button>
                            <span>{item.quantity}</span>
                            <Button variant="secondary" aria-label={`One more ${product.name}`} onClick={() => changeQuantity(item.productId, 1)}>+</Button>
                            <span>{formatPrice(lineTotal(item, products))}</span>
                            <Button variant="danger" onClick={() => removeItem(item.productId)}>Remove</Button>
                        </li>
                    );
                })}
            </ul>
            <dl className="totals">
                <dt>Subtotal</dt>
                <dd>{formatPrice(subtotal)}</dd>
                <dt>Shipping</dt>
                <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
                <dt>Total</dt>
                <dd>{formatPrice(total)}</dd>
            </dl>
            <Link to="/checkout">Go to checkout</Link>
        </>
    );
}

export default CartPage;
