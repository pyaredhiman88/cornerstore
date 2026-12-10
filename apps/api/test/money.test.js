import { test } from "node:test";
import assert from "node:assert/strict";
import { discountFor } from "../src/lib/money.js";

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
