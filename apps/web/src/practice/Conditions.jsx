import { formatPrice } from "../lib/format";

function Conditions() {
    const shipping = 0;
    const count = 0;
    return (
        <div className="practice">
            <p>Shipping: {shipping === 0 ? "Free" : formatPrice(shipping)}</p>
            {count > 0 && <p>You have items in your cart</p>}
        </div>
    );
}

export default Conditions;
