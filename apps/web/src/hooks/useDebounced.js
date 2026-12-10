import { useRef } from "react";

// A version of fn that runs only once the calls have stopped for `delay` milliseconds
function useDebounced(fn, delay) {
    const timer = useRef(null);
    return (...args) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => fn(...args), delay);
    };
}

export default useDebounced;
