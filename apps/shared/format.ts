export function formatPrice(amount: number): string {
    return "$" + (amount / 100).toLocaleString("en-US");
}
