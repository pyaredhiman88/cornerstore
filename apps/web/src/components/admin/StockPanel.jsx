import { useEffect, useState } from "react";
import Button from "../ui/Button";
import DataTable from "../ui/DataTable";
import { api } from "../../lib/api";

const REASONS = { add: ["delivery", "return", "correction"], remove: ["damaged", "correction"] };
const COLUMNS = [
    { header: "Change", cell: m => (m.change > 0 ? "+" + m.change : m.change) },
    { header: "Reason", cell: m => (m.orderId ? `${m.reason}, order ${m.orderId}` : m.reason) },
    { header: "Note", cell: m => m.note },
    { header: "When", cell: m => new Date(m.at).toLocaleString("en-GB") }
];

function StockPanel({ product }) {
    const [stock, setStock] = useState(product.stock);
    const [movements, setMovements] = useState([]);
    const [mode, setMode] = useState(null);
    const [amount, setAmount] = useState("");
    const [reason, setReason] = useState("");
    const [note, setNote] = useState("");
    const [message, setMessage] = useState("");
    const loadMovements = () => api(`/admin/products/${product.id}/movements`).then(setMovements);
    useEffect(() => { api(`/admin/products/${product.id}/movements`).then(setMovements); }, [product.id]);

    function open(next) {
        setMode(next);
        setAmount("");
        setReason(REASONS[next]?.[0] ?? "stocktake");
        setNote("");
        setMessage("");
    }

    // We send the change, and show the total the server sends back: if sales happened meanwhile, that's the truth
    async function save(event) {
        event.preventDefault();
        const n = Number(amount);
        const body = mode === "count"
            ? { counted: n, reason: "stocktake", note }
            : { change: mode === "add" ? n : -n, reason, note };
        try {
            const result = await api(`/admin/products/${product.id}/stock`, { method: "POST", body });
            setStock(result.stock);
            setMode(null);
            setMessage(`Stock is now ${result.stock}.`);
            loadMovements();
        } catch (err) {
            setMessage(err.message);
        }
    }

    return (
        <div className="mt-10 border-t border-slate-300 pt-6">
            <h3 className="font-bold">Stock</h3>
            <p className="text-5xl font-bold">{stock}</p>
            <p role="status" className="font-semibold text-brand">{message}</p>
            <div className="my-3 flex gap-3">
                <Button variant="secondary" onClick={() => open("add")}>Add stock</Button>
                <Button variant="secondary" onClick={() => open("remove")}>Remove stock</Button>
                <Button variant="secondary" onClick={() => open("count")}>Stocktake</Button>
            </div>
            {mode && (
                <form onSubmit={save} className="mb-4 max-w-md">
                    <label htmlFor="stock-amount">{mode === "count" ? "Counted on the shelf" : "How many?"}</label>
                    <input id="stock-amount" type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} />
                    {mode !== "count" && (
                        <>
                            <label htmlFor="stock-reason">Reason</label>
                            <select id="stock-reason" value={reason} onChange={e => setReason(e.target.value)}>
                                {REASONS[mode].map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                        </>
                    )}
                    <label htmlFor="stock-note">Note (optional)</label>
                    <input id="stock-note" value={note} onChange={e => setNote(e.target.value)} />
                    <Button type="submit">Save</Button>
                </form>
            )}
            <DataTable caption="Stock movements" columns={COLUMNS} rows={movements} />
        </div>
    );
}

export default StockPanel;
