const ARROW = { ascending: "▲", descending: "▼" };

// The column's sort direction, for aria-sort and the arrow: "ascending", "descending" or nothing
function direction(column, sort) {
    if (!column.sort || sort.replace("-", "") !== column.sort) return undefined;
    return sort.startsWith("-") ? "descending" : "ascending";
}

// A table that knows nothing about products: rows, and columns that say how to show each cell
function DataTable({ caption, columns, rows, sort = "", onSort, faded = false, rowClass = () => "" }) {
    // a click on the sorted column turns it round
    const next = column => (sort === column.sort ? "-" + column.sort : column.sort);
    return (
        <table className={"w-full text-left " + (faded ? "opacity-50" : "")}>
            <caption className="sr-only">{caption}</caption>
            <thead>
                <tr className="border-b-2 border-ink">
                    {columns.map((column, i) => (
                        <th key={i} scope="col" aria-sort={direction(column, sort)} className="px-3 py-2">
                            {column.sort ? (
                                <button type="button" onClick={() => onSort(next(column))}>
                                    {column.header} {ARROW[direction(column, sort)]}
                                </button>
                            ) : column.header}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {rows.map(row => (
                    <tr key={row.id} className={"border-b border-slate-200 " + rowClass(row)}>
                        {columns.map((column, i) => <td key={i} className="px-3 py-2">{column.cell(row)}</td>)}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export default DataTable;
