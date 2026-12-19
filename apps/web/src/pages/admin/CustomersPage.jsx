import { useState } from "react";
import { Link } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import Button from "../../components/ui/Button";
import { api } from "../../lib/api";

// Find a customer from whatever they gave us: an email, a name, an order number
function CustomersPage() {
    usePageTitle("Customers");
    const [q, setQ] = useState("");
    const [found, setFound] = useState(null);
    async function search(event) {
        event.preventDefault();
        setFound(await api("/admin/customers?q=" + encodeURIComponent(q)));
    }
    return (
        <section className="grid max-w-3xl gap-4">
            <h2 className="text-2xl font-bold">Customers</h2>
            <form onSubmit={search} className="flex gap-2">
                <label className="sr-only" htmlFor="customer-q">
                    Email, name or order number
                </label>
                <input
                    id="customer-q"
                    value={q}
                    onChange={e => setQ(e.target.value)}
                    placeholder="Email, name or order number"
                    className="flex-1 rounded border px-3 py-2"
                />
                <Button type="submit">Search</Button>
            </form>
            {found && found.length === 0 && <p>No customer matches "{q}".</p>}
            {found && found.length > 0 && (
                <ul className="grid gap-2">
                    {found.map(c => (
                        <li key={c.id}>
                            <Link to={`/admin/customers/${c.id}`}>{c.name}</Link> · {c.email} · {c.orders} orders
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default CustomersPage;
