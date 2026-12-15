import { useEffect, useState } from "react";
import { api } from "../lib/api";

// A guest's cart, priced by the server: names, prices and shipping all come from the API,
// so a rule changes in one place and every product is found (19.1)
function useCartQuote(items) {
    const [state, setState] = useState({ quote: null, error: null });
    const [attempt, setAttempt] = useState(0);
    const key = JSON.stringify(items);
    useEffect(() => {
        if (!items) return;
        let ignore = false;
        api("/cart/quote", { method: "POST", body: { items } })
            .then(quote => { if (!ignore) setState({ quote, error: null }); })
            .catch(err => { if (!ignore) setState({ quote: null, error: err.message }); });
        return () => { ignore = true; };
    }, [key, attempt]);
    return { ...state, retry: () => setAttempt(attempt + 1) };
}

export default useCartQuote;
