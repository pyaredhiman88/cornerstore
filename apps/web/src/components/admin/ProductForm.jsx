import { useState } from "react";
import useForm from "../../hooks/useForm";
import useLeaveGuard from "../../hooks/useLeaveGuard";
import Field from "../ui/Field";
import Button from "../ui/Button";
import { newProductSchema } from "../../../../api/src/schemas/productSchemas.js";
import { dollarsToCents, centsToDollars } from "../../lib/price";

// What the form holds is text; what the API wants is a product
const toProduct = v => ({ ...v, price: dollarsToCents(v.price), stock: Number(v.stock) });

// The shared schema's messages, one per field
function validate(values) {
    const result = newProductSchema.safeParse(toProduct(values));
    const errors = {};
    for (const issue of result.error?.issues ?? []) errors[issue.path[0]] ??= issue.message;
    return errors;
}

function ProductForm({ initial, categories, onSave, ask }) {
    const [serverError, setServerError] = useState("");
    const form = useForm(initial, validate, save);
    const dirty = JSON.stringify(form.values) !== JSON.stringify(initial);
    useLeaveGuard(dirty, ask);

    async function save(values) {
        const product = toProduct(values);
        const old = initial.price ? dollarsToCents(initial.price) : 0;
        // A missed decimal point is the commonest pricing mistake: ask about any change of more than double or half
        if (old && (product.price < old / 2 || product.price > old * 2)) {
            const to = centsToDollars(product.price);
            const sure = await ask(`You're changing the price from $${initial.price} to $${to}. Is that right?`, "Yes");
            if (!sure) return;
        }
        try {
            await onSave(product);
        } catch (err) {
            setServerError(err.message);   // and everything typed stays where it is
        }
    }

    const box = "w-full max-w-md rounded-md border border-slate-400 px-3 py-2";
    return (
        <form onSubmit={form.handleSubmit} noValidate>
            {serverError && <p role="alert" className="error">{serverError}</p>}
            <Field label="Name" {...form.field("name")} />
            <p className="mb-4">
                <label htmlFor="field-description">Description</label>
                <textarea id="field-description" name="description" rows="3" className={box}
                    value={form.values.description} onChange={form.handleChange} />
            </p>
            <Field label="Price, in dollars" {...form.field("price")} />
            <p className="mb-4">
                <label htmlFor="field-category">Category</label>
                <select id="field-category" name="category" className={box}
                    value={form.values.category} onChange={form.handleChange}>
                    <option value="">Choose a category</option>
                    {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
                {form.errors.category && <span className="block font-semibold text-sale">{form.errors.category}</span>}
            </p>
            {initial.price
                ? <p className="mb-4">Stock: <strong>{initial.stock}</strong>. Change it in the stock panel.</p>
                : <Field label="Stock" {...form.field("stock")} />}
            <label className="mb-4 flex items-center gap-2">
                <input type="checkbox" checked={form.values.onSale}
                    onChange={e => form.handleChange({ target: { name: "onSale", value: e.target.checked } })} /> On sale
            </label>
            <Button type="submit" disabled={form.submitting}>{form.submitting ? "Saving..." : "Save"}</Button>
        </form>
    );
}

export default ProductForm;
