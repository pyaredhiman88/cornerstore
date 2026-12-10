import { useState } from "react";
import Button from "./ui/Button";
import Badge from "./ui/Badge";
import AddressForm from "./AddressForm";
import useAddresses from "../hooks/useAddresses";
import { api } from "../lib/api";

function AddressBook() {
    const { addresses, loading, error, reload } = useAddresses();
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState(null);
    const [message, setMessage] = useState("");
    async function change(path, options) {
        setMessage("");
        try {
            await api(path, options);
            await reload();
        } catch (err) {
            setMessage(err.message);
        }
    }
    const url = id => `/me/addresses/${id}`;
    const makeDefault = id => change(url(id), { method: "PATCH", body: { isDefault: true } });
    const remove = id => change(url(id), { method: "DELETE" });
    if (loading) return <p role="status">Loading your addresses...</p>;
    if (error) {
        return <p role="alert" className="error">{error} <Button onClick={reload}>Try again</Button></p>;
    }
    return (
        <section>
            <h3>Address book</h3>
            {addresses.length === 0 && <p>No saved addresses yet.</p>}
            <ul className="space-y-3">
                {addresses.map(a => (
                    <li key={a.id} className="rounded-lg border border-line p-3">
                        <p>
                            {a.fullName}, {a.line1}, {a.city} {a.postcode} {a.isDefault && <Badge>Default</Badge>}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            {!a.isDefault && (
                                <Button variant="secondary" onClick={() => makeDefault(a.id)}>Make default</Button>
                            )}
                            {removing === a.id ? (
                                <>
                                    <span>Remove this address?</span>
                                    <Button variant="danger" onClick={() => remove(a.id)}>Yes, remove</Button>
                                    <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
                                </>
                            ) : (
                                <Button variant="secondary" onClick={() => setRemoving(a.id)}>Remove</Button>
                            )}
                        </div>
                    </li>
                ))}
            </ul>
            {message && <p role="alert" className="error">{message}</p>}
            {adding
                ? <AddressForm onSaved={() => { setAdding(false); reload(); }} />
                : <Button onClick={() => setAdding(true)}>Add an address</Button>}
        </section>
    );
}

export default AddressBook;
