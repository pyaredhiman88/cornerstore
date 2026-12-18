import { stripe } from "./stripe.js";
import { HttpError } from "./HttpError.js";

// We don't keep tax rates. We send the tax service where the parcel is going and what's in it, and keep what it tells us.
// lines: [{ productId, price, quantity, taxCode }], discount in cents, shipping in cents, address: one of our addresses.
export async function calculateTax({ lines, discount = 0, shipping, address }) {
    // the discount comes off the items before tax: shared across the lines by their size, the last line takes the rounding
    const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
    let left = discount;
    const amounts = lines.map((l, i) => {
        const share = i === lines.length - 1 ? left : Math.floor((discount * l.price * l.quantity) / subtotal);
        left -= share;
        return l.price * l.quantity - share;
    });
    let calc;
    try {
        calc = await stripe.tax.calculations.create({
            currency: "usd",
            line_items: lines.map((l, i) => ({
                amount: amounts[i],
                reference: String(l.productId),
                tax_code: l.taxCode,
                quantity: l.quantity
            })),
            shipping_cost: { amount: shipping },
            customer_details: {
                address: {
                    line1: address.line1,
                    city: address.city,
                    postal_code: address.postcode,
                    country: address.country
                },
                address_source: "shipping"
            },
            expand: ["line_items.data.tax_breakdown"]
        });
    } catch (err) {
        throw new HttpError(`We couldn't work out the tax for that address: ${err.message}`, 422, "TAX_ADDRESS");
    }
    const linesTax = calc.line_items.data.map(li => {
        // one line can owe several taxes (a state's and a city's): the rate we keep is their sum
        const parts = (li.tax_breakdown ?? []).filter(t => t.amount > 0);
        const rate = parts.reduce((sum, t) => sum + Number(t.tax_rate_details?.percentage_decimal ?? 0), 0);
        const where = (parts[0] ?? li.tax_breakdown?.[0])?.jurisdiction;
        return {
            productId: Number(li.reference),
            taxCents: li.amount_tax,
            rate: parts.length ? String(Number(rate.toFixed(4))) : "0",
            region: where ? [where.country, where.state].filter(Boolean).join("-") : null
        };
    });
    return {
        calculationId: calc.id,
        lines: linesTax,
        shippingTax: calc.shipping_cost?.amount_tax ?? 0,
        tax: calc.tax_amount_exclusive
    };
}
