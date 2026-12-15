// Two customers, one pair of sneakers, the same instant
const API = "http://localhost:3000/api/v1";

async function signIn(email) {
    const res = await fetch(`${API}/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "sunshine1" })
    });
    return res.headers.get("set-cookie").split(";")[0];
}

async function order(name, cookie, addressId) {
    const res = await fetch(`${API}/orders`, {
        method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ addressId, expectedTotal: 7000 })
    });
    const body = await res.json();
    console.log(name, res.status, body.error?.message ?? `order ${body.id}`);
}

const maya = await signIn("maya@example.com");
const sam = await signIn("sam@example.com");
await Promise.all([order("Maya", maya, 1), order("Sam", sam, 2)]);
