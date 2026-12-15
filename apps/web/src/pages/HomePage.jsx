import { useState } from "react";
import SearchBar from "../components/SearchBar";
import ProductGrid from "../components/ProductGrid";
import usePageTitle from "../hooks/usePageTitle";
import useProducts from "../hooks/useProducts";
import Skeleton from "../components/ui/Skeleton";

function HomePage({ term, setTerm, saleOnly, setSaleOnly, sortBy, setSortBy }) {
    const [page, setPage] = useState(1);
    const options = { q: term, onSale: saleOnly, page, limit: 4 };
    if (sortBy === "price") options.sort = "price";
    const { products, pages, loading, error, retry } = useProducts(options);
    usePageTitle(`${products.length} products`);
    if (loading && products.length === 0) return (
        <div role="status">
            <span className="sr-only">Loading products...</span>
            <ul className="products">
                {[1, 2, 3, 4].map(n => <li key={n}><Skeleton className="h-72" /></li>)}
            </ul>
        </div>
    );
    if (error) return (
        <div>
            <p>{error}</p>
            <button type="button" onClick={retry}>Try again</button>
        </div>
    );
    return (
        <>
            <SearchBar term={term} onTermChange={t => { setTerm(t); setPage(1); }} saleOnly={saleOnly} onSaleOnlyChange={s => { setSaleOnly(s); setPage(1); }} sortBy={sortBy} onSortChange={setSortBy} />
            <ProductGrid products={products} />
            <p className="pager">
                <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
                <span>Page {page} of {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </p>
        </>
    );
}

export default HomePage;
