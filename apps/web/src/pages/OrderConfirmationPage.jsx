import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import Button from "../components/ui/Button";
import usePageTitle from "../hooks/usePageTitle";
import { api } from "../lib/api";
import { payForOrder } from "../lib/pay";
import { formatPrice } from "../lib/format";

// Where Stripe sends the customer back. Arriving proves nothing: the page asks our server, and waits a little for the webhook.
function OrderConfirmationPage() {
    usePageTitle("Your order");
    const { id } = useParams();
    const [params] = useSearchParams();
    const [order, setOrder] = useState(null);
    const [gaveUp, setGaveUp] = useState(false);
    useEffect(() => {
        let tries = 0;
        let timer;
        async function check() {
            const o = await api(`/orders/${id}`);
            setOrder(o);
            if (o.status !== "pending") return;
            if (++tries >= 15) return setGaveUp(true);
            timer = setTimeout(check, 2000);   // polling: ask again in two seconds
        }
        check();
        return () => clearTimeout(timer);     // stop asking when the customer leaves the page
    }, [id]);
    if (!order) return <p role="status">Loading your order...</p>;
    if (params.get("cancelled") && order.status === "pending") {
        return (
            <section>
                <h2>Payment cancelled</h2>
                <p>Nothing was charged. Order {id} is still waiting for payment.</p>
                <Button onClick={() => payForOrder(id)}>Pay now</Button>
            </section>
        );
    }
    return (
        <section>
            {order.status === "paid" && <h2>Payment received. Thank you!</h2>}
            {order.status === "pending" && !gaveUp && <h2 role="status">We're confirming your payment...</h2>}
            {order.status === "pending" && gaveUp && <p>We haven't received your payment yet. You can pay from <Link to={`/account/orders/${id}`}>your order's page</Link>.</p>}
            <p>Order {order.id}: {order.lines.map(l => `${l.quantity} × ${l.name}`).join(", ")}. {formatPrice(order.total)}.</p>
            {order.address && <p>Going to {order.address.fullName}, {order.address.line1}, {order.address.city} {order.address.postcode}.</p>}
        </section>
    );
}

export default OrderConfirmationPage;
