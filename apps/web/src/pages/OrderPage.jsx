import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import Button from "../components/ui/Button";
import StatusBadge from "../components/StatusBadge";
import usePageTitle from "../hooks/usePageTitle";
import useOrderEvents from "../hooks/useOrderEvents";
import { api, apiUrl } from "../lib/api";
import { payForOrder } from "../lib/pay";
import { formatPrice } from "../lib/format";

function OrderPage() {
    usePageTitle("Your order");
    const { id } = useParams();
    const [order, setOrder] = useState(null);
    const [error, setError] = useState("");
    const [asking, setAsking] = useState(false);
    const [message, setMessage] = useState("");
    const load = useCallback(() => {
        api(`/orders/${id}`).then(setOrder).catch(err => setError(err.status === 404 ? "We couldn't find that order." : err.message));
    }, [id]);
    useEffect(() => { load(); }, [load]);
    // the page loads the order first; the events only bring changes after that
    const onEvent = useCallback(event => {
        if (event.type === "resync") load();   // the server couldn't fill the gap: reload from the API
        else setOrder(order => order && { ...order, status: event.status });
    }, [load]);
    useOrderEvents(id, onEvent);
    async function cancel() {
        setMessage("");
        try {
            await api(`/orders/${id}/cancel`, { method: "POST" });
        } catch (err) {
            setMessage(err.message);
        }
        setAsking(false);
        load();   // show the real status, from the server
    }
    if (error) return <p role="alert" className="error">{error}</p>;
    if (!order) return <p role="status">Loading your order...</p>;
    return (
        <section>
            <h2>Order {order.id} <StatusBadge status={order.status} /></h2>
            <ul className="cart-lines">
                {order.lines.map(l => <li key={l.productId}>{l.quantity} × {l.name} · {formatPrice(l.lineTotal)}</li>)}
            </ul>
            <p>
                Shipping {order.shipping === 0 ? "free" : formatPrice(order.shipping)}
                {order.tax > 0 && ` · Tax ${formatPrice(order.tax)}`} · Total {formatPrice(order.total)}
            </p>
            {order.refunded > 0 && (
                <p>Refunded {formatPrice(order.refunded)}. It can take a few days to show on your statement.</p>
            )}
            {order.documents?.length > 0 && (
                <p className="flex gap-4">
                    {order.documents.map(d => (
                        <a key={d.number} target="_blank" rel="noreferrer"
                            href={apiUrl(`/orders/${order.id}/invoice${d.kind === "credit_note" ? `?number=${d.number}` : ""}`)}>
                            {d.kind === "invoice" ? "Download invoice" : "Download credit note"} {d.number}
                        </a>
                    ))}
                </p>
            )}
            {order.address && <p>Going to {order.address.fullName}, {order.address.line1}, {order.address.city} {order.address.postcode}</p>}
            {message && <p role="alert" className="error">{message}</p>}
            {order.status === "pending" && (
                <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={() => payForOrder(order.id)}>Pay now</Button>
                    {asking ? (
                        <>
                            <span>Cancel this order?</span>
                            <Button variant="danger" onClick={cancel}>Yes, cancel it</Button>
                            <Button variant="secondary" onClick={() => setAsking(false)}>Keep it</Button>
                        </>
                    ) : (
                        <Button variant="secondary" onClick={() => setAsking(true)}>Cancel order</Button>
                    )}
                </div>
            )}
        </section>
    );
}

export default OrderPage;
