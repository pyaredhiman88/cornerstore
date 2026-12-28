import { describe, expect, it } from "vitest";
import { suggestedRefund } from "./refundAmount";

// two backpacks and a mug, 10% off: 102.00 of goods, 10.20 off
const order = {
    subtotal: 10200,
    discount: 1020,
    lines: [
        { productId: 3, price: 4500, quantity: 2, tax: 800 },
        { productId: 5, price: 1200, quantity: 1, tax: 0 }
    ]
};

describe("the refund the form suggests", () => {
    it("takes the line's share of the discount off, and adds its tax", () => {
        expect(suggestedRefund(order, { 3: 1 })).toBe(4500 - 450 + 400);
    });
    it("comes to what was paid for the goods when everything comes back", () => {
        expect(suggestedRefund(order, { 3: 2, 5: 1 })).toBe(10200 - 1020 + 800);
    });
    it("is the plain price when there was no discount", () => {
        expect(suggestedRefund({ ...order, discount: 0 }, { 5: 1 })).toBe(1200);
    });
    it("is nothing when nothing is picked", () => {
        expect(suggestedRefund(order, {})).toBe(0);
    });
});
