import { useRef, useEffect } from "react";

interface SearchBarProps {
    term: string;
    onTermChange: (term: string) => void;
    saleOnly: boolean;
    onSaleOnlyChange: (saleOnly: boolean) => void;
    sortBy: string;
    onSortChange: (sortBy: string) => void;
}

function SearchBar({ term, onTermChange, saleOnly, onSaleOnlyChange, sortBy, onSortChange }: SearchBarProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        inputRef.current?.focus();
    }, []);
    useEffect(() => {
        function onKey(event: KeyboardEvent) {
            if (event.key === "/") {
                event.preventDefault();
                inputRef.current?.focus();
            }
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);
    return (
        <p className="filters">
            <label htmlFor="search">Search</label>
            <input ref={inputRef} id="search" type="search" value={term} onChange={event => onTermChange(event.target.value)} />
            <select value={sortBy} onChange={event => onSortChange(event.target.value)}>
                <option value="featured">Featured</option>
                <option value="price">Price low to high</option>
            </select>
            <label className="check">
                <input type="checkbox" checked={saleOnly} onChange={event => onSaleOnlyChange(event.target.checked)} /> On sale only
            </label>
        </p>
    );
}

export default SearchBar;
