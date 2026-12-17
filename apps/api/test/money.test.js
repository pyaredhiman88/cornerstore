import { describe, expect, it, test } from "vitest";
import assert from "node:assert/strict";
import { cartSubtotal, discountFor, freeShippingRemaining, orderTotal, shippingFor } from "../src/lib/money.js";

test("rounds down, not to nearest: 15% of 4265 is 639, not 640", () => {
    assert.equal(discountFor(4265, 15), 639);
});

test("reported case: 10% of 6396 is 639, not 640", () => {
    assert.equal(discountFor(6396, 10), 639);
});

test("no float error: 70% of 10 is 7, not 6", () => {
    assert.equal(discountFor(10, 70), 7);
});

test("0% (or no percent) takes nothing off", () => {
    assert.equal(discountFor(4265, 0), 0);
    assert.equal(discountFor(4265, undefined), 0);
    assert.equal(discountFor(4265, null), 0);
});

test("100% takes off the whole subtotal", () => {
    assert.equal(discountFor(4265, 100), 4265);
    assert.equal(discountFor(1, 100), 1);
});

test("odd cents round down to a whole cent", () => {
    assert.equal(discountFor(999, 50), 499);
    assert.equal(discountFor(1, 50), 0);
    assert.equal(discountFor(1, 99), 0);
    assert.equal(discountFor(333, 33), 109);
});

test("an empty cart gets no discount", () => {
    assert.equal(discountFor(0, 25), 0);
});

test("always a whole number of cents", () => {
    for (let subtotal = 0; subtotal <= 2000; subtotal++) {
        for (let percent = 1; percent <= 100; percent++) {
            const d = discountFor(subtotal, percent);
            assert.ok(Number.isInteger(d));
            assert.equal(d, Math.floor((subtotal * percent) / 100));
            assert.ok(d >= 0 && d <= subtotal);
        }
    }
});

test("orderTotal: an empty cart costs nothing, with no shipping", () => {
    assert.equal(orderTotal(0), 0);
    assert.equal(orderTotal(0, discountFor(0, 50)), 0);
});

test("orderTotal: no discount is subtotal plus shipping", () => {
    assert.equal(orderTotal(4265), 4765);
    assert.equal(orderTotal(6396, 0), 6396);
});

test("orderTotal: free shipping is judged before the discount", () => {
    // 6000 less 50% is 3000, below 5000, but shipping stays free
    assert.equal(orderTotal(6000, discountFor(6000, 50)), 3000);
    // the reported case: WELCOME10 on 6396
    assert.equal(orderTotal(6396, discountFor(6396, 10)), 5757);
});

test("orderTotal: 100% off leaves only the shipping", () => {
    assert.equal(orderTotal(4265, discountFor(4265, 100)), 500);
    assert.equal(orderTotal(6396, discountFor(6396, 100)), 0);
});

test("orderTotal: always whole cents, never below the shipping", () => {
    for (let subtotal = 0; subtotal <= 6000; subtotal += 7) {
        for (let percent = 0; percent <= 100; percent += 5) {
            const total = orderTotal(subtotal, discountFor(subtotal, percent));
            assert.ok(Number.isInteger(total));
            assert.ok(total >= shippingFor(subtotal));
        }
    }
});

describe("shippingFor", () => {
    it("charges five dollars for a small order", () => {
        expect(shippingFor(4999)).toBe(500);
    });
    it("is free at exactly fifty dollars", () => {
        expect(shippingFor(5000)).toBe(0);
    });
    it("is free over fifty", () => {
        expect(shippingFor(5001)).toBe(0);
    });
});

describe("freeShippingRemaining", () => {
    it("is zero for an empty cart, which shows no message", () => {
        expect(freeShippingRemaining(0)).toBe(0);
    });
    it("needs one cent more at 4999", () => {
        expect(freeShippingRemaining(4999)).toBe(1);
    });
    it("is zero at exactly fifty dollars", () => {
        expect(freeShippingRemaining(5000)).toBe(0);
    });
    it("is zero over fifty, never negative", () => {
        expect(freeShippingRemaining(8000)).toBe(0);
    });
});

describe("cartSubtotal", () => {
    it("adds two mugs and a backpack", () => {
        const lines = [{ price: 1200, quantity: 2 }, { price: 4500, quantity: 1 }];
        expect(cartSubtotal(lines)).toBe(6900);
    });
    it("is zero for an empty cart", () => {
        expect(cartSubtotal([])).toBe(0);
    });
});
