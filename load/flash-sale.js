// The flash sale: 5,000 signed-in customers with the Lantern Festival Mug in their cart all press "place order" inside
// the same few seconds (SPREAD, 10 by default). Meanwhile 100 other customers browse and buy a tote bag, as on any day.
// Set up first: load/flash/prep.sql, then load/flash/tokens.mjs. Then:
//   k6 run load/flash-sale.js                 (SHOP=http://localhost:4000/api/v1 by default)
import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";
import exec from "k6/execution";
import { SharedArray } from "k6/data";

const SHOP = __ENV.SHOP ?? "http://localhost:4000/api/v1";
const SPREAD = Number(__ENV.SPREAD ?? 10);   // seconds over which they all press the button
// one copy for all 5,100 virtual users: each VU runs this file's top on its own, and 5,100 copies of the list don't fit
const buyers = new SharedArray("buyers", () => JSON.parse(open("./flash/tokens.json")).buyers);
const bystanders = new SharedArray("bystanders", () => JSON.parse(open("./flash/tokens.json")).bystanders);
const MUG_TOTAL = 3480;    // 24.00 + 5.00 shipping, and 20 % tax on both
const TOTE = Number(__ENV.TOTE ?? 16), TOTE_TOTAL = 6158;   // 51.32, free shipping, 20 % tax

export const options = {
    scenarios: {
        // everyone is on the page at 11:59, and they all press the button inside ten seconds
        sale: { executor: "per-vu-iterations", exec: "buyMug", vus: 5000, iterations: 1, startTime: "20s", maxDuration: "2m" },
        // the rest of the shop, before, during and after
        everyday: { executor: "constant-vus", exec: "shop", vus: 100, duration: "100s" }
    },
    summaryTrendStats: ["med", "p(95)", "max"],
    // promise three, written down: the everyday shop stays quick while the sale runs
    thresholds: {
        "http_req_duration{name:everyday browse}": ["p(95)<500"],
        "http_req_duration{name:everyday product}": ["p(95)<500"],
        "http_req_duration{name:everyday order}": ["p(95)<1000"],
        "http_req_failed{scenario:everyday}": ["rate<0.01"]
    }
};

const won = new Trend("sale_won_ms", true), lost = new Trend("sale_told_sold_out_ms", true);
const noAnswer = new Counter("sale_no_answer"), broken = new Counter("sale_server_errors");
const address = () => `10.${1 + Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const as = (person, tags) => ({
    headers: { "Content-Type": "application/json", "X-Forwarded-For": address(), Cookie: `token=${person.token}` },
    tags, timeout: "30s"
});

export function buyMug() {
    // one buyer each: the sale's VUs share their numbers with the everyday ones, so count within the scenario
    const person = buyers[exec.scenario.iterationInTest];
    sleep(Math.random() * SPREAD);
    const params = as(person, { name: "sale order" });
    params.headers["Idempotency-Key"] = `sale-${person.n}-${Date.now()}`;
    const res = http.post(`${SHOP}/orders`, JSON.stringify({ addressId: person.address, expectedTotal: MUG_TOTAL }), params);
    if (res.status === 201) won.add(res.timings.duration);
    else if (res.status === 409) lost.add(res.timings.duration);
    else if (res.status === 0) noAnswer.add(1);
    else broken.add(1);
    check(res, { "a clear answer: bought, or sold out": r => r.status === 201 || r.status === 409 });
}

export function shop() {
    const person = bystanders[exec.vu.idInTest % bystanders.length];
    http.get(`${SHOP}/products?page=${1 + Math.floor(Math.random() * 20)}`, as(person, { name: "everyday browse" }));
    sleep(1);
    http.get(`${SHOP}/products/${1 + Math.floor(Math.random() * 200)}/page`, as(person, { name: "everyday product" }));
    sleep(1);
    http.put(`${SHOP}/cart/items/${TOTE}`, JSON.stringify({ quantity: 1 }), as(person, { name: "everyday cart" }));
    const res = http.post(`${SHOP}/orders`, JSON.stringify({ addressId: person.address, expectedTotal: TOTE_TOTAL }),
        as(person, { name: "everyday order" }));
    check(res, { "an everyday order goes through": r => r.status === 201 });
    sleep(2);
}
