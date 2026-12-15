import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import useDebounced from "../../hooks/useDebounced";
import useAdminProducts from "../../hooks/useAdminProducts";
import DataTable from "../../components/ui/DataTable";
import Pagination from "../../components/ui/Pagination";
import Badge from "../../components/ui/Badge";
import { formatPrice } from "../../lib/format";

const COLUMNS = [
    { header: "", cell: p => <img src={p.image} alt="" className="h-10 w-10 object-contain" /> },
    { header: "Name", sort: "name", cell: p => <Link to={`/admin/products/${p.id}`}>{p.name}</Link> },
    { header: "Category", cell: p => p.category },
    { header: "Price", sort: "price", cell: p => formatPrice(p.price) },
    { header: "Stock", sort: "stock", cell: p => p.stock },
    { header: "Status", cell: p => (p.isActive ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>) }
];

function ProductsPage() {
    usePageTitle("Products");
    const [params, setParams] = useSearchParams();
    const { data, loading, error } = useAdminProducts(params);
    const message = useLocation().state?.message;

    // Change some values in the address. Anything but the page sends you back to page one.
    function update(changes) {
        setParams(previous => {
            const next = new URLSearchParams(previous);
            for (const [key, value] of Object.entries(changes)) {
                if (value) next.set(key, value);
                else next.delete(key);
            }
            if (!("page" in changes)) next.delete("page");
            return next;
        });
    }

    // The search box: what's typed shows at once, the address changes after a pause
    const q = params.get("q") ?? "";
    const [text, setText] = useState(q);
    const [shownQ, setShownQ] = useState(q);
    if (q !== shownQ) {   // the address changed some other way (the back button): show its search
        setShownQ(q);
        setText(q);
    }
    const searchLater = useDebounced(value => update({ q: value }), 300);
    function onSearch(event) {
        setText(event.target.value);
        searchLater(event.target.value);
    }

    return (
        <section>
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-2xl font-bold">Products</h2>
                <Link to="/admin/products/new" className="rounded-lg bg-brand px-4 py-2 font-semibold text-white">
                    Add product
                </Link>
            </div>
            <div className="mb-4 flex items-center gap-6">
                <label>Search <input type="search" value={text} onChange={onSearch} /></label>
                <label>
                    Status{" "}
                    <select value={params.get("status") ?? ""} onChange={e => update({ status: e.target.value })}>
                        <option value="">All</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </label>
                <label>
                    <input type="checkbox" checked={params.get("stock") === "low"}
                        onChange={e => update({ stock: e.target.checked ? "low" : "" })} /> Low stock
                </label>
            </div>
            {error && <p role="alert" className="error">{error}</p>}
            <p role="status" className="font-semibold text-brand">{message}</p>
            {!data && loading && <p role="status">Loading...</p>}
            {data?.total === 0 && (params.size > 0 ? (
                <p>No products match these filters. <button type="button" onClick={() => setParams({})}>Clear filters</button></p>
            ) : <p>No products yet. Add your first product.</p>)}
            {data?.total > 0 && (
                <>
                    <DataTable caption="Products" columns={COLUMNS} rows={data.items} sort={params.get("sort") ?? ""}
                        onSort={sort => update({ sort })} faded={loading} />
                    <Pagination page={data.page} pages={data.pages} total={data.total} noun="products"
                        onPage={page => update({ page: String(page) })} />
                </>
            )}
        </section>
    );
}

export default ProductsPage;
