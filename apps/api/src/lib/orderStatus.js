import { HttpError } from "./HttpError.js";

// The order lifecycle: for each status, where it may go next. Nothing else is allowed.
export const NEXT = {
    pending: ["paid", "cancelled"],
    paid: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: []
};

// Every status change goes through here (with tx, inside the caller's transaction), and leaves an event row
export async function changeOrderStatus(tx, order, to, byUserId = null) {
    if (!NEXT[order.status]?.includes(to)) {
        throw new HttpError(`This order can't move from ${order.status} to ${to}`, 409, "BAD_STATUS_CHANGE");
    }
    // the guard again: only if it's still in the status we read
    const { count } = await tx.order.updateMany({ where: { id: order.id, status: order.status }, data: { status: to } });
    if (count === 0) throw new HttpError("This order changed while we were working on it", 409, "BAD_STATUS_CHANGE");
    await tx.orderEvent.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: to, byUserId } });
}
