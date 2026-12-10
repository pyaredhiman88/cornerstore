import { useCallback, useEffect, useRef, useState } from "react";

const URL = import.meta.env.VITE_API_URL.replace(/^http/, "ws") + "/ws";

// One live line for the whole admin area: opened when it loads, closed when the admin leaves
function useAdminSocket() {
    const [status, setStatus] = useState("connecting");
    const socket = useRef(null);
    const listeners = useRef(new Set());
    useEffect(() => {
        let stopped = false, timer, opened = false, failures = 0, quiet;
        const tell = message => listeners.current.forEach(listener => listener(message));
        function connect() {
            const ws = new WebSocket(URL);
            socket.current = ws;
            ws.onopen = () => {
                setStatus("live");
                failures = 0;
                if (opened) tell({ type: "reconnected" });   // things may have happened while we were away
                opened = true;
            };
            ws.onmessage = event => {
                const message = JSON.parse(event.data);
                // the server pings every 30 seconds: no ping for 70 means the line is dead, even if it looks open
                clearTimeout(quiet);
                quiet = setTimeout(() => ws.close(), 70_000);
                if (message.type === "ping") ws.send(JSON.stringify({ type: "pong" }));
                else tell(message);
            };
            ws.onclose = () => {
                clearTimeout(quiet);
                if (stopped) return;
                setStatus("reconnecting");
                // wait longer after each failure (1, 2, 4, 8... up to 30 seconds), give or take a random half, so a restart isn't a stampede
                const wait = Math.min(30_000, 1000 * 2 ** failures++) * (0.5 + Math.random());
                console.log(`reconnecting in ${(wait / 1000).toFixed(1)} s`);
                timer = setTimeout(connect, wait);
            };
        }
        // back from sleep, or back to this tab: don't wait for the timer
        function onVisible() {
            if (document.visibilityState === "visible" && socket.current?.readyState === WebSocket.CLOSED) {
                clearTimeout(timer);
                connect();
            }
        }
        connect();
        // leaving the page: close the line now. Otherwise the browser can keep it open for a while, and the server still counts us.
        const leave = () => socket.current?.close();
        window.addEventListener("pagehide", leave);
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            stopped = true;
            clearTimeout(timer);
            window.removeEventListener("pagehide", leave);
            document.removeEventListener("visibilitychange", onVisible);
            socket.current?.close();
        };
    }, []);
    const send = useCallback(message => {
        if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
    }, []);
    const subscribe = useCallback(listener => {
        listeners.current.add(listener);
        return () => listeners.current.delete(listener);
    }, []);
    return { status, send, subscribe };
}

export default useAdminSocket;
