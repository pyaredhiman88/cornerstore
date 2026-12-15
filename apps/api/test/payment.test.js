import { describe, expect, it } from "vitest";
import { paymentLines } from "../src/services/paymentService.js";

// What Stripe is sent, without calling Stripe: the lines, less the coupon, must come to the order's total
function charged({ lineItems, discountCents }) {
    return lineItems.reduce((sum, l) => sum + l.price_data.unit_amount * l.quantity, 0) - discountCents;
}
const names = ({ lineItems }) => lineItems.map(l => l.price_data.product_data.name);

const backpacks = (quantity) => [{ unitPriceCents: 4500, quantity, productName: "Backpack" }];

describe("payment lines", () => {
    it("sends the items and a coupon, and no shipping, for a discounted order over the free-shipping line", () => {
        // 9000 subtotal, 900 off, free shipping
        const order = { id: 1, items: backpacks(2), totalCents: 8100, discountCode: "WELCOME10", discountPercent: 10, discountCents: 900 };
        const sent = paymentLines(order);
        expect(names(sent)).toEqual(["Backpack"]);
        expect(sent.discountCents).toBe(900);
        expect(charged(sent)).toBe(8100);
    });

    it("still adds shipping to a discounted order under the free-shipping line", () => {
        // 4500 subtotal, 450 off, 500 shipping
        const order = { id: 2, items: backpacks(1), totalCents: 4550, discountCode: "WELCOME10", discountPercent: 10, discountCents: 450 };
        const sent = paymentLines(order);
        expect(names(sent)).toEqual(["Backpack", "Shipping"]);
        expect(sent.lineItems[1].price_data.unit_amount).toBe(500);
        expect(charged(sent)).toBe(4550);
    });

    it("sends no coupon for an order without a discount", () => {
        const order = { id: 3, items: backpacks(1), totalCents: 5000, discountCode: null, discountPercent: null, discountCents: 0 };
        const sent = paymentLines(order);
        expect(names(sent)).toEqual(["Backpack", "Shipping"]);
        expect(sent.discountCents).toBe(0);
        expect(charged(sent)).toBe(5000);
    });
});
