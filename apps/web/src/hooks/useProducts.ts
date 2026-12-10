import { useState, useEffect } from "react";
import type { Product } from "../types";

const API = import.meta.env.VITE_API_URL;

// Data from outside arrives unchecked: look at every product before the app trusts it.
function isProduct(value: unknown): value is Product {
    return typeof value === "object" && value !== null
        && "id" in value && typeof value.id === "number"
        && "name" in value && typeof value.name === "string"
        && "price" in value && typeof value.price === "number"
        && "image" in value && typeof value.image === "string"
        && "onSale" in value && typeof value.onSale === "boolean";
}

// Section 11 (11.14): the products come from our API, which filters and pages them
function useProducts(options: Record<string, string | number | boolean> = {}) {
    const [products, setProducts] = useState<Product[]>([]);
    const [pages, setPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const query = new URLSearchParams(Object.entries({ limit: 50, ...options }).map(([k, v]) => [k, String(v)])).toString();
    useEffect(() => {
        let ignore = false;
        async function load() {
            setLoading(true);
            setError(null);
            try {
                const response = await fetch(`${API}/api/v1/products?${query}`);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const data: unknown = await response.json();
                const items = typeof data === "object" && data !== null && "items" in data ? data.items : null;
                if (!Array.isArray(items)) throw new Error("the API did not send a list of products");
                const checked: Product[] = [];
                for (const item of items) {
                    if (!isProduct(item)) throw new Error(`Not a valid product: ${JSON.stringify(item)}`);
                    checked.push(item);
                }
                if (ignore) return;
                setProducts(checked);
                setPages(typeof data === "object" && data !== null && "pages" in data && typeof data.pages === "number" ? data.pages : 1);
            } catch (err) {
                console.error(err);
                if (ignore) return;
                setError("Sorry, we couldn't load the products.");
            } finally {
                if (!ignore) setLoading(false);
            }
        }
        load();
        return () => { ignore = true; };
    }, [query, attempt]);
    return { products, pages, loading, error, retry: () => setAttempt(attempt + 1) };
}

export default useProducts;
