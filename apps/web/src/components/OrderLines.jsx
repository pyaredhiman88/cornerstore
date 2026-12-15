import { formatPrice } from "../lib/format";

function OrderLines({ lines }) {
    return (
        <ul className="cart-lines">
            {lines.map(line => (
                <li key={line.productId}>
                    <span className="flex-1">{line.name}</span>
                    <span>× {line.quantity}</span>
                    <span className="font-bold">{formatPrice(line.price * line.quantity)}</span>
                </li>
            ))}
        </ul>
    );
}

export default OrderLines;
