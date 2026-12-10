import Badge from "./ui/Badge";

// A word and a tone for every status: the colour is never the only signal
const TONE = { pending: "warning", paid: "brand", shipped: "brand", delivered: "success", cancelled: "neutral" };

function StatusBadge({ status }) {
    return <Badge tone={TONE[status] ?? "neutral"}>{status[0].toUpperCase() + status.slice(1)}</Badge>;
}

export default StatusBadge;
