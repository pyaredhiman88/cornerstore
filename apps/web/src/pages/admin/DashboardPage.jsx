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
    const [best, setBest] = useState([]);
    const [error, setError] = useState("");
    useEffect(() => {
        api("/admin/summary").then(setSummary).catch(err => setError(err.message));
        api("/admin/sales/best").then(setBest).catch(() => setBest([]));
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
            <h3 className="mt-10 mb-3 text-lg font-semibold">Best sellers, last 7 days</h3>
            {best.length === 0 ? <p className="text-sm text-slate-600">No paid orders yet.</p> : (
                <table className="w-full max-w-xl text-left">
                    <thead><tr><th>Product</th><th className="text-right">Units</th><th className="text-right">Revenue</th></tr></thead>
                    <tbody>
                        {best.map(p => (
                            <tr key={p.id}><td>{p.name}</td><td className="text-right">{p.units}</td>
                                <td className="text-right">{formatPrice(p.revenueCents)}</td></tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}

export default DashboardPage;
