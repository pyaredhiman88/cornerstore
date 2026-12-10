import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

// Server data for one page (and checkout): fetched where it's needed, not kept in a store
function useAddresses() {
    const [addresses, setAddresses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const reload = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setAddresses(await api("/me/addresses"));
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => { reload(); }, [reload]);
    return { addresses, loading, error, reload };
}

export default useAddresses;
