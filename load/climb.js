// A crowd that builds up slowly, the way an evening does: from nobody to USERS over four minutes, then a minute at the top.
// For the autoscaler (26.11): run it inside the cluster, so the Service spreads it across the pods (k8s/load-climb.yaml).
import http from "k6/http";
import { check, sleep } from "k6";

const SHOP = `${__ENV.SHOP ?? "http://localhost:4000"}/api/v1`;
const USERS = Number(__ENV.USERS ?? 300);
const PAUSE = Number(__ENV.PAUSE ?? 1);   // seconds between one person's clicks

export const options = {
    stages: [{ duration: "4m", target: USERS }, { duration: "1m", target: USERS }, { duration: "5s", target: 0 }]
};

const random = max => 1 + Math.floor(Math.random() * max);
const address = () => `10.${random(200)}.${random(250)}.${random(250)}`;
const WORDS = ["mug", "lamp", "bottle", "garden tote", "desk lamp", "stoneware", "travel notebook", "frame"];

export default function () {
    const headers = { "X-Forwarded-For": address() };
    const pick = random(10);
    const res = pick <= 5 ? http.get(`${SHOP}/products?page=${random(50)}`, { headers, tags: { name: "list" } })
        : pick <= 8 ? http.get(`${SHOP}/products/${random(20000)}/page`, { headers, tags: { name: "product" } })
        : http.get(`${SHOP}/products?q=${encodeURIComponent(WORDS[random(WORDS.length) - 1])}`, { headers, tags: { name: "search" } });
    check(res, { answered: r => r.status === 200 });
    sleep(PAUSE);
}
