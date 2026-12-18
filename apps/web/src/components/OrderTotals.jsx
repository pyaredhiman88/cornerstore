import { formatPrice } from "../lib/format";

function OrderTotals({ subtotal, shipping, tax = 0, total }) {
    return (
        <dl className="totals">
            <dt>Subtotal</dt>
            <dd>{formatPrice(subtotal)}</dd>
            <dt>Shipping</dt>
            <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
            {tax > 0 && <><dt>Tax</dt><dd>{formatPrice(tax)}</dd></>}
            <dt>Total</dt>
            <dd>{formatPrice(total)}</dd>
        </dl>
    );
}

export default OrderTotals;
