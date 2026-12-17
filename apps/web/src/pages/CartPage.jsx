import { Link } from "react-router";
import usePageTitle from "../hooks/usePageTitle";
import useCartTotals from "../hooks/useCartTotals";
import { useCartStore } from "../stores/cartStore";
import { formatPrice } from "../lib/format";
import { lineTotal } from "../lib/cart";
import Button from "../components/ui/Button";

function CartPage() {
    usePageTitle("Cart");
    const { lines, products, loading, error, retry, subtotal, shipping, total, freeShippingRemaining } = useCartTotals();
    const changeQuantity = useCartStore(state => state.changeQuantity);
    const removeItem = useCartStore(state => state.removeItem);
    if (loading) return <p role="status">Loading your cart...</p>;
    // a failed request is not an empty cart: the lines are still saved on this device
    if (error) return (
        <p role="alert">We couldn't load your cart. Your items are still saved. <Button onClick={retry}>Try again</Button></p>
    );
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
                            <Button variant="danger" aria-label={`Remove ${product.name}`} onClick={() => removeItem(item.productId)}>Remove</Button>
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
            {/* the amount comes from the API, which owns the free shipping rule; an API without the field shows no note,
                rather than a wrong "ships free". role status reads the new amount out when the quantity changes. */}
            {typeof freeShippingRemaining === "number" && (
                <p role="status">{freeShippingRemaining > 0
                    ? `Add ${formatPrice(freeShippingRemaining)} more for free shipping.`
                    : "Your order ships free."}</p>
            )}
            <Link to="/checkout">Go to checkout</Link>
        </>
    );
}

export default CartPage;
