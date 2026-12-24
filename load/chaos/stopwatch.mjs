// A stopwatch at the door, for the chaos experiments (28.13). Twenty pretend customers open product pages, one after another,
// through the door like real visitors. Every ten seconds: how many answered, how many were slow, and how many are still
// waiting after more than a second. Any answer that took longer than a second, or wasn't a 200, gets its own line.
// node load/chaos/stopwatch.mjs          (stop it with Control C)
// The API's own numbers can't see this: a request the door gave up on never reached a copy that could count it.
// Pulling the plug on a copy, like a server losing its power (no goodbye on its open connections):
//   docker network disconnect cornerstore-s26_default cornerstore-s26-api-2 && docker kill cornerstore-s26-api-2
const SHOP = process.env.SHOP ?? "http://localhost:4000";
const CUSTOMERS = Number(process.env.CUSTOMERS ?? 20);
const start = Date.now(), clock = () => `${((Date.now() - start) / 1000).toFixed(1).padStart(6)} s`;
let answered = 0, slow = 0;
const waiting = new Set();   // the requests still out, each with when it was sent

async function customer(n) {
    for (;;) {
        const sent = Date.now(), request = { sent };
        waiting.add(request);
        let status;
        try {
            const res = await fetch(`${SHOP}/api/v1/products/${1 + Math.floor(Math.random() * 200)}`, {
                headers: { "X-Forwarded-For": `10.77.${n}.${Math.floor(Math.random() * 250)}` }, signal: AbortSignal.timeout(90_000)
            });
            await res.arrayBuffer();
            status = res.status;
        } catch (err) {
            status = err.name;
        }
        waiting.delete(request);
        const took = Date.now() - sent;
        answered++;
        if (took > 1000 || status !== 200) {
            slow++;
            console.log(`${clock()}  ${status}  after ${(took / 1000).toFixed(1)} s`);
        }
        await new Promise(r => setTimeout(r, 50));
    }
}

setInterval(() => {
    const stuck = [...waiting].filter(r => Date.now() - r.sent > 1000).length;
    console.log(`${clock()}  answered ${answered}, slow or failed ${slow}, still waiting ${stuck}`);
    answered = 0; slow = 0;
}, 10_000);
for (let n = 0; n < CUSTOMERS; n++) customer(n);
