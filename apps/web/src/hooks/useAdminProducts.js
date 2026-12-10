import { useEffect, useState } from "react";
import { api } from "../lib/api";

// The admin product list for the query string. The old rows stay while the next ones load:
// we're loading whenever the rows we have belong to a different query.
function useAdminProducts(params) {
    const query = params.toString();
    const [result, setResult] = useState({ query: null, data: null, error: "" });
    useEffect(() => {
        let current = true;
        const search = new URLSearchParams(query);
        search.set("limit", "20");
        api("/admin/products?" + search)
            .then(data => { if (current) setResult({ query, data, error: "" }); })
            .catch(err => { if (current) setResult(r => ({ ...r, query, error: err.message })); });
        return () => { current = false; };
    }, [query]);
    return { data: result.data, error: result.error, loading: result.query !== query };
}

export default useAdminProducts;
