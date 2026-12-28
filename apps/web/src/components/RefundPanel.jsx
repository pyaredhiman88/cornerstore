import { useState } from "react";
import Button from "./ui/Button";
import { api } from "../lib/api";
import { formatPrice } from "../lib/format";
import { suggestedRefund } from "../lib/refundAmount";

// What was paid, what's gone back, what's left. The admin picks lines or types an amount, and must give a reason.
// The server checks it all again: this form only asks.
function RefundPanel({ order, onDone }) {
    const [picked, setPicked] = useState({}); // productId -> quantity being refunded
    const [dollars, setDollars] = useState("");
    const [reason, setReason] = useState("");
    const [restock, setRestock] = useState(false); // off: the code doesn't guess whether it can be sold again
    // made when the form opens: the same request twice is one refund
    const [key, setKey] = useState(() => crypto.randomUUID());
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const { paid, refunded, left } = order.money;

    function pick(line, quantity) {
        const next = { ...picked, [line.productId]: quantity };
        setPicked(next);
        const cents = suggestedRefund(order, next);
        setDollars(cents ? (Math.min(cents, left) / 100).toFixed(2) : "");
    }

    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setMessage("");
        const items = Object.entries(picked)
            .filter(([, q]) => q > 0)
            .map(([productId, quantity]) => ({ productId: Number(productId), quantity }));
        try {
            const amount = Math.round(Number(dollars) * 100);
            onDone(
                await api(`/admin/orders/${order.id}/refunds`, {
                    method: "POST",
                    body: { amount, reason, items, restock, key }
                })
            );
            setMessage(`Refund of ${formatPrice(amount)} sent to the payment provider.`);
            setPicked({});
            setDollars("");
            setReason("");
            setRestock(false);
            setKey(crypto.randomUUID()); // a new refund from here on gets a new key
        } catch (err) {
            setMessage(err.message);
            // a clear no is final: the next try is a new refund. With no clear answer the key stays, so trying again is safe
            if (err.code === "REFUND_FAILED") setKey(crypto.randomUUID());
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="mt-6 rounded-lg border border-line p-4">
            <h3 className="font-bold">Refund</h3>
            <p>
                Paid {formatPrice(paid)} · Refunded {formatPrice(refunded)} · <strong>Left {formatPrice(left)}</strong>
            </p>
            {left > 0 && (
                <form onSubmit={submit} className="mt-3 grid gap-3">
                    {order.lines.map(l => (
                        <label key={l.productId} className="flex items-center gap-2">
                            <input
                                type="number"
                                min="0"
                                max={l.quantity}
                                value={picked[l.productId] ?? 0}
                                className="w-16 rounded border px-2 py-1"
                                onChange={e => pick(l, Math.max(0, Math.min(l.quantity, Number(e.target.value))))}
                            />
                            {l.name} ({formatPrice(l.price)} each, {l.quantity} bought)
                        </label>
                    ))}
                    <label className="grid gap-1">
                        Amount in dollars
                        <input
                            inputMode="decimal"
                            required
                            value={dollars}
                            onChange={e => setDollars(e.target.value)}
                            className="w-40 rounded border px-2 py-1"
                        />
                    </label>
                    <label className="grid gap-1">
                        Reason
                        <input
                            required
                            minLength={3}
                            value={reason}
                            onChange={e => setReason(e.target.value)}
                            className="rounded border px-2 py-1"
                        />
                    </label>
                    <label className="flex items-center gap-2">
                        <input type="checkbox" checked={restock} onChange={e => setRestock(e.target.checked)} />
                        Return items to stock
                    </label>
                    <div>
                        <Button type="submit" variant="danger" loading={busy}>
                            Refund
                        </Button>
                    </div>
                </form>
            )}
            <p role="status" className="mt-2 font-semibold text-brand">
                {message}
            </p>
            {order.refunds.length > 0 && (
                <ol className="ml-6 mt-3 list-decimal">
                    {order.refunds.map(r => (
                        <li key={r.id}>
                            {formatPrice(r.amount)} · {r.reason} · <strong>{r.status}</strong> · {r.by} ·{" "}
                            {new Date(r.at).toLocaleString("en-GB")}
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}

export default RefundPanel;
