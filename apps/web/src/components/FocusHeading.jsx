import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

function FocusHeading() {
    const { pathname } = useLocation();
    const firstVisit = useRef(true);
    useEffect(() => {
        if (firstVisit.current) {
            firstVisit.current = false;
            return;
        }
        let tries = 0;
        const timer = setInterval(() => {
            const heading = document.querySelector("main h2");
            if (heading) {
                heading.tabIndex = -1;
                heading.focus();
            }
            if (heading || ++tries > 40) clearInterval(timer);
        }, 50);
        return () => clearInterval(timer);
    }, [pathname]);
    return null;
}

export default FocusHeading;
