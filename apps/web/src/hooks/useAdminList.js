import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

// useAdminProducts, for any admin list: the address it fetches is an argument
function useAdminList(path, params) {
    const query = params.toString();
    const [result, setResult] = useState({ query: null, data: null, error: "" });
    const [version, setVersion] = useState(0);
    useEffect(() => {
        let current = true;
        const search = new URLSearchParams(query);
        search.set("limit", "20");
        api(`${path}?${search}`)
            .then(data => { if (current) setResult({ query, data, error: "" }); })
            .catch(err => { if (current) setResult(r => ({ ...r, query, error: err.message })); });
        return () => { current = false; };
    }, [path, query, version]);
    // live updates: fetch the same page again, or change rows in place
    const reload = useCallback(() => setVersion(v => v + 1), []);
    const update = useCallback(change => setResult(r => r.data ? { ...r, data: change(r.data) } : r), []);
    return { data: result.data, error: result.error, loading: result.query !== query, reload, update };
}

export default useAdminList;
