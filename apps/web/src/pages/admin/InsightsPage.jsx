import { useEffect, useState } from "react";
import usePageTitle from "../../hooks/usePageTitle";
import { api } from "../../lib/api";

// Counts, not people: the last 7 days as a funnel, and the products people look at but don't add to a cart
function InsightsPage() {
    usePageTitle("Insights");
    const [data, setData] = useState(null);
    useEffect(() => {
        api("/admin/insights").then(setData);
    }, []);
    if (!data) return <p role="status">Loading...</p>;
    const top = Math.max(1, data.funnel[0].count);
    // the biggest drop between two steps: where next week's work should go
    const drops = data.funnel.slice(1).map((s, i) => data.funnel[i].count - s.count);
    const worst = drops.indexOf(Math.max(...drops)) + 1;
    return (
        <section className="grid max-w-3xl gap-6">
            <h2 className="text-2xl font-bold">Insights: the last 7 days</h2>
            <ol className="grid gap-2">
                {data.funnel.map((s, i) => (
                    <li key={s.step} className="grid grid-cols-[10rem_1fr_4rem] items-center gap-3">
                        <span>{s.step}</span>
                        <span
                            className={`h-6 rounded ${i === worst && drops[worst - 1] > 0 ? "bg-sale" : "bg-brand"}`}
                            style={{ width: `${(100 * s.count) / top}%` }}
                        />
                        <strong className="text-right">{s.count}</strong>
                    </li>
                ))}
            </ol>
            {drops[worst - 1] > 0 && (
                <p>
                    Biggest drop: {data.funnel[worst - 1].step} → {data.funnel[worst].step}, {drops[worst - 1]} fewer.
                </p>
            )}
            <h3 className="font-bold">Looked at a lot, rarely added to a cart (30 days)</h3>
            <table>
                <thead>
                    <tr>
                        <th className="text-left">Product</th>
                        <th>Views</th>
                        <th>Added</th>
                    </tr>
                </thead>
                <tbody>
                    {data.lookedNotBought.map(p => (
                        <tr key={p.id}>
                            <td>{p.name}</td>
                            <td className="text-center">{p.views}</td>
                            <td className="text-center">{p.adds}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </section>
    );
}

export default InsightsPage;
