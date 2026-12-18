import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router";
import usePageTitle from "../../hooks/usePageTitle";
import StatusBadge from "../../components/StatusBadge";
import Badge from "../../components/ui/Badge";
import OrderLines from "../../components/OrderLines";
import OrderTotals from "../../components/OrderTotals";
import Button from "../../components/ui/Button";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { api } from "../../lib/api";
import { formatPrice } from "../../lib/format";
import RefundPanel from "../../components/RefundPanel";

const LABEL = { shipped: "Mark as shipped", delivered: "Mark as delivered", cancelled: "Cancel order" };

function OrderDetailPage() {
    const { id } = useParams();
    usePageTitle(`Order ${id}`);
    const [order, setOrder] = useState(null);
    const [message, setMessage] = useState("");
    const [dialog, ask] = useConfirm();
    useEffect(() => { api("/admin/orders/" + id).then(setOrder); }, [id]);
    // tell the other admins this order is open here, and that it isn't when we leave
    const { send, status, subscribe } = useOutletContext();
    // Stripe's webhook settled a refund on this order: fetch it again (the message is a hint, the API is the truth)
    useEffect(() => subscribe(message => {
        if (message.type === "order.refund" && message.orderId === Number(id)) api("/admin/orders/" + id).then(setOrder);
    }), [subscribe, id]);
    useEffect(() => {
        if (status !== "live") return;
        send({ type: "viewing", orderId: Number(id) });
        return () => send({ type: "viewing", orderId: null });
    }, [id, send, status]);

    // The question spells out what will happen. Then the server decides, and the page shows the order it sends back.
    async function move(to) {
        const items = order.lines.reduce((n, l) => n + l.quantity, 0);
        const question = to === "cancelled"
            ? `Cancel order ${order.id}? This will refund ${formatPrice(order.total)} and return ${items} items to stock.`
            : `${LABEL[to]}: order ${order.id}?`;
        if (!(await ask(question, LABEL[to]))) return;
        try {
            setOrder(await api(`/admin/orders/${order.id}/status`, { method: "POST", body: { status: to } }));
            setMessage(`Order ${order.id} is now ${to}.`);
        } catch (err) {
            setMessage(err.message);
        }
    }

    if (!order) return <p role="status">Loading...</p>;
    return (
        <section>
            <h2 className="mb-2 text-2xl font-bold">
                Order #{order.id} <StatusBadge status={order.status} />
                {order.money.settled > 0 && (
                    <Badge tone="warning">{order.money.settled >= order.money.paid ? "Refunded" : "Partially refunded"}</Badge>
                )}
            </h2>
            <p role="status" className="font-semibold text-brand">{message}</p>
            <div className="my-4 flex gap-3">
                {order.allowedNext.map(to => (
                    <Button key={to} variant={to === "cancelled" ? "danger" : "primary"} onClick={() => move(to)}>
                        {LABEL[to]}
                    </Button>
                ))}
            </div>
            <div className="grid grid-cols-2 gap-8">
                <div>
                    <OrderLines lines={order.lines} />
                    <OrderTotals subtotal={order.subtotal} shipping={order.shipping} tax={order.tax} total={order.total} />
                </div>
                <div>
                    <h3 className="font-bold">{order.customer.name}</h3>
                    <p>{order.customer.email}</p>
                    {order.address && (
                        <p className="whitespace-pre-line">
                            {[order.address.line1, order.address.line2, `${order.address.city} ${order.address.postcode}`]
                                .filter(Boolean).join("\n")}
                        </p>
                    )}
                    {order.payment && <p>Payment: {order.payment.status.replace("_", " ")}</p>}
                </div>
            </div>
            {order.money.paid > 0 && <RefundPanel order={order} onDone={setOrder} />}
            <h3 className="mt-6 font-bold">History</h3>
            <ol className="ml-6 list-decimal">
                {order.history.map((h, i) => (
                    <li key={i}>{h.from ? `${h.from} → ${h.to}` : h.to} · {h.by} · {new Date(h.at).toLocaleString("en-GB")}</li>
                ))}
            </ol>
            {dialog}
        </section>
    );
}

export default OrderDetailPage;
