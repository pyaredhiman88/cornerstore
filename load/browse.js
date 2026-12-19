import http from "k6/http";
import { check, sleep } from "k6";

const SHOP = "http://localhost:4000/api/v1";
const WORDS = ["lamp", "travel", "garden", "notebook", "bottle"];
const PEAK = Number(__ENV.PEAK ?? 400);

export const options = {
    stages: [
        { duration: "15s", target: PEAK / 8 }, { duration: "30s", target: PEAK / 8 },
        { duration: "15s", target: PEAK / 4 }, { duration: "30s", target: PEAK / 4 },
        { duration: "15s", target: PEAK / 2 }, { duration: "30s", target: PEAK / 2 },
        { duration: "15s", target: PEAK }, { duration: "30s", target: PEAK },
        { duration: "10s", target: 0 }
    ],
    thresholds: { http_req_duration: ["p(95)<300"], http_req_failed: ["rate<0.01"] }
};

const pick = list => list[Math.floor(Math.random() * list.length)];
let cookie = null;

// one customer, over and over
export default function () {
    // every pretend customer has their own address: our API counts requests by address
    const from = `10.${__VU >> 8 & 255}.${__VU & 255}.${__ITER % 250 + 1}`;
    const get = (path, name, headers = {}) => {
        const res = http.get(SHOP + path, { headers: { "X-Forwarded-For": from, ...headers }, tags: { name } });
        check(res, { "status is 200": r => r.status === 200 });
        sleep(1);
    };

    get("/products", "product list");
    get(`/products?q=${pick(WORDS)}`, "search");
    get(`/products/${1 + Math.floor(Math.random() * 20000)}/page`, "product page");

    if (Math.random() < 0.1) {
        if (!cookie) {
            const email = `customer${1 + Math.floor(Math.random() * 50000)}@shop.example`;
            const res = http.post(`${SHOP}/auth/login`, JSON.stringify({ email, password: "sunshine1" }),
                { headers: { "Content-Type": "application/json", "X-Forwarded-For": from }, tags: { name: "sign in" } });
            cookie = res.cookies.token?.[0].value;
        }
        get("/orders", "my orders", { Cookie: `token=${cookie}` });
    }
}
