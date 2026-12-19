import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import StatusBadge from "../../components/StatusBadge";
import Button from "../../components/ui/Button";
import { api } from "../../lib/api";
import { formatPrice } from "../../lib/format";

const when = at => new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

// One customer: details, orders, notes, a few safe actions, and everything that happened, newest first
function CustomerPage() {
    const { id } = useParams();
    const [c, setC] = useState(null);
    const [note, setNote] = useState("");
    const [message, setMessage] = useState("");
    usePageTitle(c ? c.name : "Customer");
    useEffect(() => {
        api("/admin/customers/" + id).then(setC);
    }, [id]);
    async function act(path, body, done) {
        setMessage("");
        try {
            setC(await api(`/admin/customers/${id}/${path}`, { method: "POST", body }));
            setMessage(done);
        } catch (err) {
            setMessage(err.message);
        }
    }
    if (!c) return <p role="status">Loading...</p>;
    return (
        <section className="grid max-w-4xl gap-6">
            <div>
                <h2 className="text-2xl font-bold">{c.name}</h2>
                <p>
                    {c.email}
                    {c.closing && " · Asked to delete their account"}
                </p>
            </div>
            <p role="status" className="font-semibold text-brand">
                {message}
            </p>
            <div className="grid grid-cols-2 gap-8">
                <div>
                    <h3 className="font-bold">Orders</h3>
                    <ul className="grid gap-1">
                        {c.orders.map(o => (
                            <li key={o.id} className="flex items-center gap-2">
                                <Link to={`/admin/orders/${o.id}`}>Order {o.id}</Link> <StatusBadge status={o.status} />{" "}
                                {formatPrice(o.total ?? 0)}
                                {["paid", "shipped", "delivered"].includes(o.status) && (
                                    <button
                                        type="button"
                                        className="text-sm underline"
                                        onClick={() =>
                                            act(
                                                "resend-confirmation",
                                                { orderId: o.id },
                                                `Confirmation for order ${o.id} sent again.`
                                            )
                                        }
                                    >
                                        Resend confirmation
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-3">
                        <Button
                            variant="secondary"
                            onClick={() =>
                                act("password-reset", {}, "A reset link went to the customer's own email address.")
                            }
                        >
                            Send a password reset link
                        </Button>
                    </div>
                </div>
                <div>
                    <h3 className="font-bold">Notes</h3>
                    <p className="text-sm text-muted">
                        The customer may ask to read these. Write them as if they will.
                    </p>
                    <form
                        onSubmit={e => {
                            e.preventDefault();
                            act("notes", { body: note }, "Note saved.");
                            setNote("");
                        }}
                        className="grid gap-2"
                    >
                        <label className="sr-only" htmlFor="note">
                            New note
                        </label>
                        <textarea
                            id="note"
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            rows={3}
                            className="rounded border px-2 py-1"
                        />
                        <div>
                            <Button type="submit">Add note</Button>
                        </div>
                    </form>
                    <ul className="mt-2 grid gap-2">
                        {c.notes.map(n => (
                            <li key={n.id}>
                                <p>{n.body}</p>
                                <p className="text-sm text-muted">
                                    {n.by} · {when(n.at)}
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
            <div>
                <h3 className="font-bold">Timeline</h3>
                <ol className="grid gap-1">
                    {c.timeline.map((t, i) => (
                        <li key={i} className="grid grid-cols-[11rem_1fr] gap-3">
                            <span className="text-muted">{when(t.at)}</span>
                            <span>{t.text}</span>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

export default CustomerPage;
