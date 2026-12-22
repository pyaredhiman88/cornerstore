// A day in the shop, at its busiest: visitors browse (the cache answers most of that), signed-in customers look at their own
// cart and orders (nothing there can be cached), and the admin keeps the dashboard open.
// npm run crowd:day -- -e USERS=300
import http from "k6/http";
import { check, sleep } from "k6";

const SHOP = `${__ENV.SHOP ?? "http://localhost:4000"}/api/v1`;
const USERS = Number(__ENV.USERS ?? 100);
const CUSTOMERS = Number(__ENV.CUSTOMERS ?? 100);
const WORDS = ["lamp", "travel", "garden", "notebook", "bottle"];

export const options = {
    scenarios: {
        visitors: { executor: "ramping-vus", exec: "visitor", stages: [{ duration: "20s", target: USERS / 2 }, { duration: "60s", target: USERS / 2 }, { duration: "5s", target: 0 }] },
        customers: { executor: "ramping-vus", exec: "customer", stages: [{ duration: "20s", target: USERS / 2 }, { duration: "60s", target: USERS / 2 }, { duration: "5s", target: 0 }] },
        admin: { executor: "constant-vus", exec: "admin", vus: 1, duration: "85s" }
    },
    setupTimeout: "5m"
};

const random = max => 1 + Math.floor(Math.random() * max);
const popular = () => random(10) > 2 ? random(200) : random(20000);
const json = { "Content-Type": "application/json" };
const address = () => `10.${random(200)}.${random(250)}.${random(250)}`;

// once, before the crowd: customers who signed in earlier today, and the admin
export function setup() {
    const signIn = (email, i) => http.post(`${SHOP}/auth/login`, JSON.stringify({ email, password: "sunshine1" }),
        { headers: { ...json, "X-Forwarded-For": `10.9.${Math.floor(i / 250)}.${i % 250}` }, tags: { name: "sign in" } }).cookies.token[0].value;
    return {
        customers: Array.from({ length: CUSTOMERS }, (_, i) => signIn(`customer${i + 1}@shop.example`, i)),
        admin: signIn("admin@shop.example", 9999)
    };
}

const get = (path, name, cookie = "", from = address()) => {
    const res = http.get(SHOP + path, { headers: { "X-Forwarded-For": from, Cookie: cookie }, tags: { name } });
    check(res, { "status is 200": r => r.status === 200 });
    return res;
};

export function visitor() {
    get(`/products?page=${random(5)}`, "product list"); sleep(1);
    get(`/products?q=${WORDS[random(5) - 1]}`, "search"); sleep(1);
    get(`/products/${popular()}/page`, "product page"); sleep(1);
}

// a signed-in customer: their own things, different for everybody
export function customer(s) {
    const n = random(CUSTOMERS), cookie = `token=${s.customers[n - 1]}`, from = address();   // phones and laptops: many addresses
    get("/me", "my account", cookie, from); sleep(1);
    const orders = get("/orders", "my orders", cookie, from).json("items") ?? [];
    sleep(1);
    if (orders.length) { get(`/orders/${orders[random(orders.length) - 1].id}`, "an order", cookie, from); sleep(1); }
    const id = popular(), headers = { ...json, "X-Forwarded-For": from, Cookie: cookie };
    const put = http.put(`${SHOP}/cart/items/${id}`, JSON.stringify({ quantity: random(3) }), { headers, tags: { name: "add to cart" } });
    check(put, { "status is 200": r => r.status === 200 });
    get("/cart", "my cart", cookie, from); sleep(1);
    // changed their mind: the cart stays a normal size, however long the test runs
    http.del(`${SHOP}/cart/items/${id}`, null, { headers, tags: { name: "remove from cart" } });
}

// the admin, with the dashboard open: it refreshes every ten seconds
export function admin(s) {
    const cookie = `token=${s.admin}`;
    get("/admin/summary", "admin summary", cookie, "10.7.0.1");
    get("/admin/orders?status=paid", "admin orders", cookie, "10.7.0.1");
    sleep(10);
}
