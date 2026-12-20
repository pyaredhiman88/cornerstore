// Everybody signs in at once: an email went out, the sale starts now. npm run crowd:signin -- -e RATE=10
import http from "k6/http";
import { check } from "k6";

export const options = {
    scenarios: { rush: { executor: "constant-arrival-rate", rate: Number(__ENV.RATE ?? 10), timeUnit: "1s", duration: "40s", preAllocatedVUs: 300 } }
};

const SHOP = __ENV.SHOP ?? "http://localhost:4000";

export default function () {
    const n = 1 + Math.floor(Math.random() * 20);
    const res = http.post(`${SHOP}/api/v1/auth/login`,
        JSON.stringify({ email: `customer${n}@shop.example`, password: "sunshine1" }),
        { headers: { "Content-Type": "application/json", "X-Forwarded-For": `10.${n}.${__VU % 250}.${__ITER % 250}` } });
    check(res, { "signed in": r => r.status === 200 });
}
