import { api } from "./api";

// Our server asks Stripe for a payment page for this order, and the browser goes there. No key in the browser at all.
export async function payForOrder(orderId) {
    const { url } = await api(`/orders/${orderId}/pay`, { method: "POST" });
    window.location.assign(url);
}
