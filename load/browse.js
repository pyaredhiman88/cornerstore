import http from "k6/http";
import { check, sleep } from "k6";

const SHOP = `${__ENV.SHOP ?? "http://localhost:4000"}/api/v1`;
const USERS = Number(__ENV.USERS ?? 10);
const WORDS = ["lamp", "travel", "garden", "notebook", "bottle"];

export const options = {
    stages: [
        { duration: "10s", target: USERS },   // the crowd arrives
        { duration: "40s", target: USERS },   // and stays
        { duration: "5s", target: 0 }
    ],
    thresholds: {
        // the crowd only: the sign ins in setup don't count
        "http_req_duration{scenario:default}": ["p(95)<300"],
        http_req_failed: ["rate<0.01"]
    }
};

const random = max => 1 + Math.floor(Math.random() * max);
// most people look at the same few products
const popular = () => random(10) > 2 ? random(200) : random(20000);
const json = { "Content-Type": "application/json" };

// once, before the crowd: twenty customers who signed in earlier today
export function setup() {
    return Array.from({ length: 20 }, (_, i) => {
        const body = JSON.stringify({ email: `customer${i + 1}@shop.example`, password: "sunshine1" });
        const headers = { ...json, "X-Forwarded-For": `10.9.0.${i + 1}` };
        return http.post(`${SHOP}/auth/login`, body, { headers, tags: { name: "sign in" } }).cookies.token[0].value;
    });
}

// one visit, over and over
export default function (sessions) {
    // our API counts requests by address, so every visitor needs their own
    const address = `10.${random(200)}.${random(250)}.${random(250)}`;
    const open = (path, name, cookie = "") => {
        const headers = { "X-Forwarded-For": address, Cookie: cookie };
        const res = http.get(SHOP + path, { headers, tags: { name } });
        check(res, { "status is 200": r => r.status === 200 });
        sleep(1);   // a person looks at the page
    };

    open(`/products?page=${random(5)}`, "product list");
    open(`/products?q=${WORDS[random(5) - 1]}`, "search");
    open(`/products/${popular()}/page`, "product page");
    if (random(10) === 1) open("/orders", "my orders", `token=${sessions[random(20) - 1]}`);
}
