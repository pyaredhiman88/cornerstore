import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import Button from "../components/ui/Button";
import StatusBadge from "../components/StatusBadge";
import usePageTitle from "../hooks/usePageTitle";
import { api } from "../lib/api";
import { formatPrice } from "../lib/format";

// The customer's own region decides how a date looks
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function OrderHistoryPage() {
    usePageTitle("Your orders");
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const load = useCallback(async () => {
        setError("");
        try {
            setData(await api("/orders"));
        } catch (err) {
            setError(err.message);
        }
    }, []);
    useEffect(() => { load(); }, [load]);
    if (error) return <p role="alert" className="error">{error} <Button onClick={load}>Try again</Button></p>;
    if (!data) return <p role="status">Loading your orders...</p>;
    if (data.items.length === 0) return <p>You haven't placed any orders yet. <Link to="/">Visit the shop</Link></p>;
    return (
        <section>
            <h2>Your orders</h2>
            <ul className="space-y-2">
                {data.items.map(o => (
                    <li key={o.id}>
                        <Link to={`/account/orders/${o.id}`}>Order {o.id}</Link> · {date.format(new Date(o.createdAt))} ·{" "}
                        <StatusBadge status={o.status} /> · {formatPrice(o.total)}
                    </li>
                ))}
            </ul>
        </section>
    );
}

export default OrderHistoryPage;
