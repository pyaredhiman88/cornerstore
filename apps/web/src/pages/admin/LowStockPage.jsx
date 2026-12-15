import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import useAdminList from "../../hooks/useAdminList";
import DataTable from "../../components/ui/DataTable";
import Pagination from "../../components/ui/Pagination";
import Badge from "../../components/ui/Badge";

const COLUMNS = [
    { header: "Product", cell: p => p.name },
    { header: "Category", cell: p => p.category },
    { header: "Stock", cell: p => (p.stock === 0 ? <Badge tone="sale">Out of stock</Badge> : p.stock) },
    { header: "Sold, 30 days", cell: p => p.sold },
    { header: "", cell: p => <Link to={`/admin/products/${p.id}`}>Add stock</Link> }
];

// Brief: the owner, each morning, deciding what to reorder. Main action: add stock. Nothing low: say so plainly.
function LowStockPage() {
    usePageTitle("Low stock");
    const [params, setParams] = useSearchParams();
    const { data, error } = useAdminList("/admin/low-stock", params);
    const [text, setText] = useState(params.get("threshold") ?? "5");
    function apply(event) {
        event.preventDefault();
        setParams({ threshold: text });
    }
    return (
        <section>
            <h2 className="mb-4 text-2xl font-bold">Low stock</h2>
            <form onSubmit={apply} className="inline-form mb-4 flex items-end gap-3">
                <label htmlFor="threshold">At or below</label>
                <input id="threshold" type="number" min="0" value={text} onChange={e => setText(e.target.value)} className="w-24" />
                <button type="submit">Show</button>
            </form>
            {error && <p role="alert" className="error">{error}</p>}
            {data && data.total === 0 && <p>Nothing is at or below {data.threshold}. Nothing to reorder today.</p>}
            {data && data.total > 0 && (
                <>
                    <DataTable caption={`Products with ${data.threshold} or fewer in stock`} columns={COLUMNS} rows={data.items} />
                    <Pagination page={data.page} pages={data.pages} total={data.total} noun="products"
                        onPage={page => setParams({ threshold: String(data.threshold), page: String(page) })} />
                </>
            )}
        </section>
    );
}

export default LowStockPage;
