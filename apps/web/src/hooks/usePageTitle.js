import { useEffect } from "react";

function usePageTitle(title) {
    useEffect(() => {
        document.title = `${title} · Cornerstore`;
    }, [title]);
}

export default usePageTitle;
