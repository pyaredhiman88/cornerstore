import { useEffect } from "react";

const BASE = import.meta.env.VITE_API_URL + "/api/v1";

// Listen for one order's changes: the browser opens the line, keeps it open, and reconnects by itself
function useOrderEvents(id, onEvent) {
    useEffect(() => {
        const source = new EventSource(`${BASE}/orders/${id}/events`, { withCredentials: true });
        source.onmessage = message => onEvent(JSON.parse(message.data));
        return () => source.close();   // the customer left the page: close the line
    }, [id, onEvent]);
}

export default useOrderEvents;
