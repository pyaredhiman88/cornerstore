import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import ProductForm from "../../components/admin/ProductForm";
import ImageUpload from "../../components/admin/ImageUpload";
import StockPanel from "../../components/admin/StockPanel";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { api } from "../../lib/api";
import { centsToDollars } from "../../lib/price";

const EMPTY = { name: "", description: "", price: "", category: "", stock: "0", onSale: false };
const toValues = p => ({
    name: p.name, description: p.description, price: centsToDollars(p.price),
    category: p.categorySlug ?? "", stock: String(p.stock), onSale: p.onSale
});

function ProductEditPage() {
    const { id } = useParams();
    const isNew = id === "new";
    usePageTitle(isNew ? "Add product" : "Edit product");
    const navigate = useNavigate();
    const [dialog, ask] = useConfirm();
    const [product, setProduct] = useState(null);
    const [categories, setCategories] = useState([]);
    const [message, setMessage] = useState("");
    useEffect(() => { api("/categories").then(setCategories); }, []);
    useEffect(() => { if (!isNew) api("/admin/products/" + id).then(setProduct); }, [id, isNew]);

    async function save(values) {
        // Stock isn't edited here: it changes in the stock panel, with a reason
        const { stock, ...changes } = values;
        const saved = isNew
            ? await api("/admin/products", { method: "POST", body: values })
            : await api("/admin/products/" + id, { method: "PATCH", body: changes });
        navigate("/admin/products", { state: { message: `${saved.name} saved.` } });
    }

    // Off sale, or back on: one flag, and the shop, the product page and checkout all respect it
    async function setActive(isActive) {
        if (!isActive && !(await ask(`Take ${product.name} off sale?`, "Take off sale"))) return;
        setProduct(await api("/admin/products/" + id, { method: "PATCH", body: { isActive } }));
        setMessage(isActive ? `${product.name} is back on sale.` : `${product.name} is off sale.`);
    }

    if (!isNew && !product) return <p role="status">Loading...</p>;
    return (
        <section>
            <h2 className="mb-4 text-2xl font-bold">
                {isNew ? "Add product" : product.name} {product && !product.isActive && <Badge>Inactive</Badge>}
            </h2>
            <p role="status">{message}</p>
            {!isNew && <ImageUpload product={product} onUploaded={image => setProduct({ ...product, ...image })} />}
            <ProductForm key={product?.isActive} initial={isNew ? EMPTY : toValues(product)}
                categories={categories} onSave={save} ask={ask} />
            {!isNew && (
                <div className="mt-10 max-w-md border-t border-slate-300 pt-6">
                    {product.isActive ? (
                        <>
                            <h3 className="font-bold">Take off sale</h3>
                            <p className="mb-3">Customers will no longer see this product. Existing orders are not affected.</p>
                            <Button variant="danger" onClick={() => setActive(false)}>Take off sale</Button>
                        </>
                    ) : (
                        <Button variant="secondary" onClick={() => setActive(true)}>Put back on sale</Button>
                    )}
                </div>
            )}
            {!isNew && <StockPanel product={product} />}
            {dialog}
        </section>
    );
}

export default ProductEditPage;
