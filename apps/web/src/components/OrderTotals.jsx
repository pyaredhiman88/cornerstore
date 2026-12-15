import { formatPrice } from "../lib/format";

function OrderTotals({ subtotal, shipping, total }) {
    return (
        <dl className="totals">
            <dt>Subtotal</dt>
            <dd>{formatPrice(subtotal)}</dd>
            <dt>Shipping</dt>
            <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
            <dt>Total</dt>
            <dd>{formatPrice(total)}</dd>
        </dl>
    );
}

export default OrderTotals;
