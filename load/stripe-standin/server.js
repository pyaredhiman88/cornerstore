// A stand-in for the few Stripe calls the shop makes, for practice and load tests only. It takes no money and talks to
// nobody: tax is a flat 20 % on everything, and a payment page is just an id. Stripe's own stripe-mock answers with fixed
// sample data, which our checkout rightly refuses (the tax must be for OUR lines), so this one echoes what it's sent.
// DELAY_MS slows every answer, to see a slow outside service in the traces.
import http from "node:http";
import crypto from "node:crypto";

const RATE = 0.2;
const DELAY_MS = Number(process.env.DELAY_MS ?? 0);
const sessions = new Map();
const id = prefix => `${prefix}_${crypto.randomBytes(8).toString("hex")}`;

// Stripe's form bodies: line_items[0][amount]=1800 -> { line_items: [{ amount: "1800" }] }
function parse(body) {
    const out = {};
    for (const [key, value] of new URLSearchParams(body)) {
        const path = key.replace(/\]/g, "").split("[");
        let at = out;
        path.forEach((part, i) => {
            const last = i === path.length - 1;
            const next = /^\d+$/.test(path[i + 1] ?? "") ? [] : {};
            if (last) at[part] = value;
            else at = at[part] ??= next;
        });
    }
    return out;
}

const tax = amount => Math.round(Number(amount) * RATE);
const breakdown = amount => [{ amount: tax(amount), jurisdiction: { country: "GB", state: null }, tax_rate_details: { percentage_decimal: "20.0" } }];

function answer(method, path, body) {
    if (method === "POST" && path === "/v1/tax/calculations") {
        const lines = (body.line_items ?? []).map(l => ({
            object: "tax.calculation_line_item", reference: l.reference, amount: Number(l.amount), quantity: Number(l.quantity ?? 1),
            amount_tax: tax(l.amount), tax_breakdown: breakdown(l.amount)
        }));
        const shipping = Number(body.shipping_cost?.amount ?? 0);
        const total = lines.reduce((s, l) => s + l.amount_tax, 0) + tax(shipping);
        return { id: id("taxcalc"), object: "tax.calculation", livemode: false, tax_amount_exclusive: total,
            line_items: { object: "list", data: lines }, shipping_cost: { amount: shipping, amount_tax: tax(shipping) } };
    }
    if (method === "POST" && path === "/v1/tax/transactions/create_from_calculation") return { id: id("tax"), object: "tax.transaction" };
    if (method === "POST" && path === "/v1/tax/transactions/create_reversal") return { id: id("tax"), object: "tax.transaction" };
    if (method === "POST" && path === "/v1/coupons") return { id: id("coupon"), object: "coupon" };
    if (method === "POST" && path === "/v1/checkout/sessions") {
        const s = { id: id("cs_test"), object: "checkout.session", status: "open", url: "https://checkout.stripe.example/standin" };
        sessions.set(s.id, s);
        return s;
    }
    const m = path.match(/^\/v1\/checkout\/sessions\/([^/]+)(\/expire)?$/);
    if (m) {
        const s = sessions.get(m[1]) ?? { id: m[1], object: "checkout.session", status: "expired" };
        if (m[2]) s.status = "expired";
        return s;
    }
    if (method === "POST" && path === "/v1/refunds") return { id: id("re"), object: "refund", status: "succeeded" };
    return null;
}

http.createServer((req, res) => {
    let body = "";
    req.on("data", c => (body += c));
    req.on("end", () => setTimeout(() => {
        const path = req.url.split("?")[0];
        const out = answer(req.method, path, parse(body));
        res.writeHead(out ? 200 : 404, { "Content-Type": "application/json", "Request-Id": id("req") });
        res.end(JSON.stringify(out ?? { error: { type: "invalid_request_error", message: `The stand-in doesn't know ${req.method} ${path}` } }));
    }, DELAY_MS));
}).listen(12111, () => console.log(`Stripe stand-in on 12111, tax ${RATE * 100} %, delay ${DELAY_MS} ms`));
