import Button from "./Button";

function Pagination({ page, pages, total, noun, onPage }) {
    return (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-4">
            <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
            <p>Page {page} of {pages}. {total} {noun}.</p>
            <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
        </nav>
    );
}

export default Pagination;
