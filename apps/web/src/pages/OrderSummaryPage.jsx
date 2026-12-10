import { Link, useLocation } from "react-router";
import usePageTitle from "../hooks/usePageTitle";
import { orderSubtotal, shippingFor } from "../lib/cart";
import Card from "../components/ui/Card";
import OrderLines from "../components/OrderLines";
import OrderTotals from "../components/OrderTotals";
import DeliveryAddress from "../components/DeliveryAddress";

// the primary Button's classes: this goes to another page, so it's a link, not a <button>
const PRIMARY_LINK = "inline-block rounded-lg bg-brand px-4 py-2 font-semibold text-white no-underline hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2";

function ContinueShopping() {
    return <Link to="/" className={PRIMARY_LINK}>Continue shopping</Link>;
}

function OrderSummaryPage() {
    const order = useLocation().state?.order;
    usePageTitle(order ? "Order placed" : "Order not found");

    if (!order) return (
        <>
            <h2>We couldn't find an order</h2>
            <p className="mb-4">This page shows your order right after you place it at checkout.</p>
            <ContinueShopping />
        </>
    );

    const subtotal = orderSubtotal(order.lines);
    const shipping = shippingFor(subtotal);
    const { delivery } = order;
    return (
        <>
            <h2>Thank you for your order</h2>
            <div className="mb-6 grid gap-4 md:grid-cols-2">
                <Card>
                    <h3>Your items</h3>
                    <OrderLines lines={order.lines} />
                    <OrderTotals subtotal={subtotal} shipping={shipping} total={subtotal + shipping} />
                </Card>
                <Card>
                    <h3>Delivering to</h3>
                    <DeliveryAddress fullName={delivery.fullName} address={delivery.address} city={delivery.city}
                        postcode={delivery.postcode} note={delivery.note} />
                </Card>
            </div>
            <ContinueShopping />
        </>
    );
}

export default OrderSummaryPage;
