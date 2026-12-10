import { useEffect } from "react";
import { useNavigate } from "react-router";

// While there's unsaved work, ask before leaving. React Router's own blocker needs a data router,
// and ours is declarative, so we catch the two ways out: a click on a link, and closing the tab.
function useLeaveGuard(dirty, ask) {
    const navigate = useNavigate();
    useEffect(() => {
        if (!dirty) return;
        async function onClick(event) {
            const link = event.target.closest("a[href^='/']");
            if (!link) return;
            event.preventDefault();
            event.stopPropagation();
            if (await ask("You have unsaved changes. Leave anyway?", "Leave")) navigate(link.getAttribute("href"));
        }
        const onUnload = event => event.preventDefault();
        document.addEventListener("click", onClick, true);
        window.addEventListener("beforeunload", onUnload);
        return () => {
            document.removeEventListener("click", onClick, true);
            window.removeEventListener("beforeunload", onUnload);
        };
    }, [dirty, ask, navigate]);
}

export default useLeaveGuard;
