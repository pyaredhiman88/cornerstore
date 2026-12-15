import { useEffect, useState } from "react";
import usePageTitle from "../../hooks/usePageTitle";
import DataTable from "../../components/ui/DataTable";
import Button from "../../components/ui/Button";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { api } from "../../lib/api";

// One field, opened in place: focus goes into it, Enter saves, Escape cancels
function NameForm({ label, initial = "", onSave, onCancel }) {
    const [name, setName] = useState(initial);
    return (
        <form className="inline-form flex items-center gap-2" onSubmit={e => { e.preventDefault(); onSave(name); }}>
            <label className="sr-only" htmlFor="category-name">{label}</label>
            <input id="category-name" autoFocus value={name} onChange={e => setName(e.target.value)}
                onKeyDown={e => { if (e.key === "Escape") onCancel(); }} />
            <Button type="submit">Save</Button>
            <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        </form>
    );
}

function CategoriesPage() {
    usePageTitle("Categories");
    const [categories, setCategories] = useState([]);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState(null);
    const [focus, setFocus] = useState(null);
    const [dialog, ask] = useConfirm();
    useEffect(() => { api("/admin/categories").then(setCategories); }, []);
    // When a form closes, focus goes back to the button that opened it
    useEffect(() => { if (focus) document.getElementById(focus.id)?.focus(); }, [focus]);
    function close(id) {
        setAdding(false);
        setEditing(null);
        setFocus({ id });
    }

    // Do something on the server, say what happened, and load the list again
    async function run(action, done) {
        setError("");
        try {
            await action();
            setMessage(done);
            setCategories(await api("/admin/categories"));
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        }
    }

    async function add(name) {
        const done = await run(() => api("/admin/categories", { method: "POST", body: { name } }), `${name} added.`);
        if (done) close("add-category");
    }
    async function rename(c, name) {
        const send = () => api(`/admin/categories/${c.id}`, { method: "PATCH", body: { name } });
        const done = await run(send, `Renamed to ${name}.`);
        if (done) close(`rename-${c.id}`);
    }
    async function remove(c) {
        if (!(await ask(`Delete ${c.name}?`, "Delete"))) return;
        await run(() => api(`/admin/categories/${c.id}`, { method: "DELETE" }), `${c.name} deleted.`);
    }

    const columns = [
        { header: "Name", cell: c => (editing === c.id
            ? <NameForm label={`New name for ${c.name}`} initial={c.name}
                onSave={name => rename(c, name)} onCancel={() => close(`rename-${c.id}`)} />
            : c.name) },
        { header: "Slug", cell: c => <code>{c.slug}</code> },
        { header: "Products", cell: c => c.products },
        { header: "", cell: c => (
            <span className="flex items-center gap-3">
                <Button variant="secondary" id={`rename-${c.id}`} onClick={() => setEditing(c.id)}>Rename</Button>
                <Button variant="danger" disabled={c.products > 0} onClick={() => remove(c)}>Delete</Button>
                {c.products > 0 && <span className="text-sm text-slate-600">Has {c.products} products</span>}
            </span>
        ) }
    ];

    return (
        <section>
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-2xl font-bold">Categories</h2>
                <Button id="add-category" onClick={() => setAdding(true)}>Add category</Button>
            </div>
            <p role="status" className="font-semibold text-brand">{message}</p>
            {error && <p role="alert" className="error">{error}</p>}
            {adding && (
                <div className="mb-4">
                    <NameForm label="Name of the new category" onSave={add} onCancel={() => close("add-category")} />
                </div>
            )}
            <DataTable caption="Categories" columns={columns} rows={categories} />
            {dialog}
        </section>
    );
}

export default CategoriesPage;
