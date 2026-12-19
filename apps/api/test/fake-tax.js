// Loaded only by `npm run start:test`, the API the browser tests use. The tax service is another company, and the tests' key
// is made up: it answers "no tax here" for every line, in the same shape as Stripe's own answer.
import { stripe } from "../src/lib/stripe.js";

stripe.tax.calculations.create = async ({ line_items }) => ({
    id: "taxcalc_test",
    tax_amount_exclusive: 0,
    shipping_cost: { amount_tax: 0 },
    line_items: { data: line_items.map(l => ({ reference: l.reference, amount_tax: 0, tax_breakdown: [] })) }
});
