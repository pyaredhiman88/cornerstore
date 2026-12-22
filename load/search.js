// Customers searching, each for something a little different: a word, a word and a colour, a product's whole name,
// and now and then a slip of the thumb. Different searches miss the cache, so every one is real work for whoever answers.
// docker compose -f compose.scale.yaml run --rm k6 run search.js -e USERS=300
import http from "k6/http";
import { check, sleep } from "k6";

const SHOP = `${__ENV.SHOP ?? "http://localhost:4000"}/api/v1`;
const USERS = Number(__ENV.USERS ?? 100);
const FIRST = ["canvas", "travel", "desk", "garden", "kitchen", "studio", "classic", "compact"];
const SECOND = ["tote", "lamp", "bottle", "notebook", "planter", "cushion", "speaker", "frame"];
const OTHER = ["mug", "coffee", "stoneware", "linen", "wool", "leather", "brass", "glass", "enamel", "oak"];

export const options = {
    scenarios: { searchers: { executor: "ramping-vus", stages: [{ duration: "20s", target: USERS }, { duration: "60s", target: USERS }, { duration: "5s", target: 0 }] } }
};

const pick = list => list[Math.floor(Math.random() * list.length)];
const slip = word => word.length > 4 && Math.random() < 0.2 ? word.slice(0, 2) + word[3] + word[2] + word.slice(4) : word;
const searches = [
    () => pick(SECOND),
    () => `${pick(FIRST)} ${pick(SECOND)}`,
    () => `${pick(FIRST)} ${pick(SECOND)} ${1 + Math.floor(Math.random() * 20000)}`,
    () => slip(pick(OTHER)),
    () => `${pick(OTHER)} ${pick(SECOND)}`
];

export default function () {
    const q = pick(searches)();
    const res = http.get(`${SHOP}/products?q=${encodeURIComponent(q)}&page=${1 + Math.floor(Math.random() * 3)}`, {
        headers: { "X-Forwarded-For": `10.${1 + Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
        tags: { name: "search" }
    });
    check(res, { "answered": r => r.status === 200 });
    sleep(1);
}
