import { useCartStore } from "../stores/cartStore";
import useCartQuote from "./useCartQuote";
import { cartCount } from "../lib/cart";

// Signed in: the saved cart on the server. A guest: the lines on this device, priced by the server.
// Either way the names, prices and totals come from the API. The header count follows the items at once.
function useCartTotals() {
    const items = useCartStore(state => state.items);
    const server = useCartStore(state => state.server);
    const guest = useCartQuote(server ? null : items);
    const count = cartCount(items);
    const cart = server ?? guest.quote;
    if (!cart) return { lines: [], products: [], loading: !guest.error, error: guest.error, retry: guest.retry, subtotal: 0, shipping: 0, total: 0, freeShippingRemaining: 0, count };
    const lines = cart.items.map(i => ({ productId: i.productId, quantity: i.quantity }));
    const products = cart.items.map(i => ({ id: i.productId, name: i.name, price: i.price }));
    return { lines, products, loading: false, error: null, subtotal: cart.subtotal, shipping: cart.shipping, total: cart.total, freeShippingRemaining: cart.freeShippingRemaining, count };
}

export default useCartTotals;
