// The saved cart both apps use: the same key and shape as the Vite app's Zustand store ("cart" in local storage)
export interface CartLine { productId: number; quantity: number; }
const KEY = "cart";

export function readCart(): CartLine[] {
    try {
        return JSON.parse(localStorage.getItem(KEY) ?? "")?.state?.items ?? [];
    } catch {
        return [];
    }
}

export function writeCart(items: CartLine[]) {
    localStorage.setItem(KEY, JSON.stringify({ state: { items }, version: 0 }));
    window.dispatchEvent(new Event("cart-changed"));
}
