import { useCartStore } from "../stores/cartStore";
import useProducts from "./useProducts";
import { cartSubtotal, shippingFor, cartCount } from "../lib/cart";

function useCartTotals() {
    const items = useCartStore(state => state.items);
    const { products, loading } = useProducts();
    // Signed in: the server's names, prices and totals. The header count follows the items at once.
    const server = useCartStore(state => state.server);
    if (server) {
        const lines = server.items.map(i => ({ productId: i.productId, quantity: i.quantity }));
        const fromServer = server.items.map(i => ({ id: i.productId, name: i.name, price: i.price }));
        return { lines, products: fromServer, loading: false, subtotal: server.subtotal,
            shipping: server.shipping, total: server.total, count: cartCount(items) };
    }
    if (loading) return { lines: [], products, loading, subtotal: 0, shipping: 0, total: 0, count: 0 };
    // saved data is never trusted: skip lines whose product is gone, and quantities below one
    const lines = items.filter(item => products.some(p => p.id === item.productId) && item.quantity >= 1);
    const subtotal = cartSubtotal(lines, products);
    const shipping = shippingFor(subtotal);
    return { lines, products, loading, subtotal, shipping, total: subtotal + shipping, count: cartCount(lines) };
}

export default useCartTotals;
