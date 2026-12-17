import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine } from "../types";
import { api } from "../lib/api";
import { useAuthStore } from "./authStore";

// What the server sends back: its own names, prices and totals
export interface ServerCart {
    items: { productId: number; name: string; price: number; quantity: number; lineTotal: number }[];
    subtotal: number;
    shipping: number;
    total: number;
    freeShippingRemaining: number;
}

interface CartState {
    items: CartLine[];
    server: ServerCart | null;
    message: string;
    error: string;
    announce: (text: string) => void;
    addItem: (productId: number) => void;
    removeItem: (productId: number) => void;
    changeQuantity: (productId: number, change: number) => void;
    clear: () => void;
    load: () => Promise<void>;
    signedIn: () => Promise<void>;
    signedOut: () => void;
}

const signedIn = () => useAuthStore.getState().status === "signedIn";
const linesOf = (cart: ServerCart): CartLine[] => cart.items.map(i => ({ productId: i.productId, quantity: i.quantity }));

export const useCartStore = create<CartState>()(persist((set, get) => {
    // An optimistic update: show the change at once, then follow the server, or put the old cart back
    async function setQuantity(productId: number, quantity: number) {
        const before = get().items;
        const found = before.some(item => item.productId === productId);
        const items = quantity <= 0 ? before.filter(item => item.productId !== productId)
            : found ? before.map(item => item.productId === productId ? { ...item, quantity } : item)
            : [...before, { productId, quantity }];
        set({ items, error: "" });
        if (!signedIn()) return;
        try {
            const path = `/cart/items/${productId}`;
            const cart: ServerCart = quantity > 0 ? await api(path, { method: "PUT", body: { quantity } }) : await api(path, { method: "DELETE" });
            set({ items: linesOf(cart), server: cart });
        } catch (err) {
            set({ items: before, error: err instanceof Error ? err.message : "Something went wrong" });
        }
    }
    const quantityOf = (productId: number) => get().items.find(item => item.productId === productId)?.quantity ?? 0;
    return {
        items: [],
        server: null,
        message: "",
        error: "",
        announce: text => set({ message: text }),
        addItem: productId => { setQuantity(productId, quantityOf(productId) + 1); },
        removeItem: productId => { setQuantity(productId, 0); },
        changeQuantity: (productId, change) => { setQuantity(productId, quantityOf(productId) + change); },
        clear: () => set({ items: [], server: null }),
        load: async () => {
            const cart: ServerCart = await api("/cart");
            set({ items: linesOf(cart), server: cart });
        },
        // After sign in: the browser's items join the saved cart, then the local copy follows the server
        signedIn: async () => {
            const cart: ServerCart = await api("/cart/merge", { method: "POST", body: { items: get().items } });
            set({ items: linesOf(cart), server: cart });
        },
        signedOut: () => set({ items: [], server: null })
    };
}, { name: "cart", partialize: state => ({ items: state.items }) }));
