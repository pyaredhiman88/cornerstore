import { useEffect, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import useAdminList from "../../hooks/useAdminList";
import DataTable from "../../components/ui/DataTable";
import Pagination from "../../components/ui/Pagination";
import StatusBadge from "../../components/StatusBadge";
import { formatPrice } from "../../lib/format";

const TABS = [["", "All"], ["paid", "Paid"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]];
const COLUMNS = [
    { header: "Order", cell: o => <Link to={`/admin/orders/${o.id}`}>#{o.id}</Link> },
    { header: "Date", sort: "createdAt", cell: o => new Date(o.createdAt).toLocaleDateString("en-GB") },
    { header: "Customer", cell: o => o.customer },
    { header: "Items", cell: o => o.items },
    { header: "Total", sort: "total", cell: o => formatPrice(o.total) },
    { header: "Status", cell: o => <StatusBadge status={o.status} /> }
];

function OrdersPage() {
    usePageTitle("Orders");
    const [params, setParams] = useSearchParams();
    const { data, loading, error, reload, update: updateRows } = useAdminList("/admin/orders", params);
    const { subscribe } = useOutletContext();
    const [arrived, setArrived] = useState([]);   // new rows to highlight
    const [waiting, setWaiting] = useState(new Set());    // new orders we didn't show yet
    const [viewed, setViewed] = useState([]);     // orders another admin has open
    // only at the top of page one, with no filter, may a new row slide in: anywhere else, nothing moves under the mouse
    const atTop = params.toString() === "";
    useEffect(() => subscribe(message => {
        if (message.type === "order.created") {
            if (atTop) { setArrived(a => [...a, message.orderId]); reload(); }
            else setWaiting(w => new Set(w).add(message.orderId));   // a set: the same order twice is still one
        }
        if (message.type === "order.status") {
            updateRows(d => ({ ...d, items: d.items.map(o => o.id === message.orderId ? { ...o, status: message.status } : o) }));
        }
        if (message.type === "reconnected") reload();   // the message is a hint, the API is the truth
        if (message.type === "viewers") setViewed(message.orderIds);
    }), [subscribe, atTop, reload, updateRows]);
    // a small mark on an order someone else has open
    const columns = [...COLUMNS, { header: "", cell: o => viewed.includes(o.id) && <span className="text-sm text-muted">Someone's looking</span> }];
    function showNew() {
        setWaiting(new Set());
        setParams({});
        reload();
    }
    // the same rule as the products list: any change but the page goes back to page one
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
    const status = params.get("status") ?? "";
    return (
        <section>
            <h2 className="mb-4 text-2xl font-bold">Orders</h2>
            <nav aria-label="Order status" className="order-tabs mb-4 flex gap-2">
                {TABS.map(([value, label]) => (
                    <button key={label} type="button" aria-pressed={status === value} onClick={() => update({ status: value })}>
                        {label} {value && data?.counts[value] !== undefined && `(${data.counts[value]})`}
                    </button>
                ))}
            </nav>
            <form className="mb-4" onSubmit={e => { e.preventDefault(); update({ q: e.target.elements.q.value.trim() }); }}>
                <label htmlFor="order-search">Order number or customer email</label>
                <input id="order-search" name="q" type="search" defaultValue={params.get("q") ?? ""} />
            </form>
            {waiting.size > 0 && (
                <button type="button" className="mb-4 w-full rounded bg-brand px-4 py-2 text-white" onClick={showNew}>
                    {waiting.size} new {waiting.size === 1 ? "order" : "orders"}: show them
                </button>
            )}
            {error && <p role="alert" className="error">{error}</p>}
            {data?.total === 0 && <p>No orders match.</p>}
            {data?.total > 0 && (
                <>
                    <DataTable caption="Orders" columns={columns} rows={data.items} sort={params.get("sort") ?? ""}
                        onSort={sort => update({ sort })} faded={loading}
                        rowClass={o => arrived.includes(o.id) ? "animate-arrive" : ""} />
                    <Pagination page={data.page} pages={data.pages} total={data.total} noun="orders"
                        onPage={page => update({ page: String(page) })} />
                </>
            )}
        </section>
    );
}

export default OrdersPage;
