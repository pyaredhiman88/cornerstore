// What the shop says about stock, decided in one place. Exact numbers only when it's low: "12,000 left" tells a competitor a lot.
export function stockLabel(stock) {
    if (stock <= 0) return "Out of stock";
    if (stock <= 5) return `Only ${stock} left`;
    return `${stock} in stock`;
}
