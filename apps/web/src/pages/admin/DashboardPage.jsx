import { useEffect, useState } from "react";
import { Link } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import { api } from "../../lib/api";
import { formatPrice } from "../../lib/format";

// One number with its label. A number that makes you want to act links to where you act.
function Stat({ label, value, to }) {
    const body = (
        <>
            <span className="block text-4xl font-bold">{value}</span>
            <span className="text-sm text-slate-600">{label}</span>
        </>
    );
    return <li>{to ? <Link to={to} className="block hover:underline">{body}</Link> : body}</li>;
}

function DashboardPage() {
    usePageTitle("Dashboard");
    const [summary, setSummary] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => {
        api("/admin/summary").then(setSummary).catch(err => setError(err.message));
    }, []);
    if (error) return <p role="alert" className="error">{error}</p>;
    if (!summary) return <p role="status">Loading...</p>;
    return (
        <section>
            <h2 className="mb-6 text-2xl font-bold">Dashboard</h2>
            <ul className="grid grid-cols-2 gap-6 lg:grid-cols-4">
                <Stat label="Orders today" value={summary.ordersToday} />
                <Stat label="Revenue today" value={formatPrice(summary.revenueTodayCents)} />
                <Stat label="To ship" value={summary.toShip} to="/admin/orders?status=paid" />
                <Stat label="Low stock" value={summary.lowStock} to="/admin/low-stock" />
            </ul>
        </section>
    );
}

export default DashboardPage;
