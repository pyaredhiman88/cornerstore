import http from "node:http";
import { beforeAll, expect, it } from "vitest";
import { savePrivate } from "../src/lib/storage.js";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";
import { loginAs, resetDatabase } from "./helpers.js";
import { listRoutes } from "./routes.js";

// Every id in a path points at something shared (a product, the caller's own list), or at something owned
const SHARED = ["/products/slug/:slug", "/products/:id", "/products/:id/stock/events", "/products/:id/page",
    "/products/:id/reviews", "/categories/:slug/products", "/auth/link/:token",
    "/cart/items/:productId", "/wishlist/items/:productId", "/stock-alerts/:productId",
    "/uploads/:name"];   // product and review photos: public, anyone may see them

// Owned: Maya (user 1) tries each on something of Sam's (user 2), and his row must not change. [path, his row, body, status]
const order = () => prisma.order.findUnique({ where: { id: 3 } });
const address = () => prisma.address.findUnique({ where: { id: 2 } });
const passkey = () => prisma.passkey.findUnique({ where: { id: 900 } });
const phone = () => prisma.deviceToken.findUnique({ where: { token: "sams-phone" } });
const OWNED = {
    "GET /orders/:id": ["/orders/3", order], "GET /orders/:id/events": ["/orders/3/events", order],
    "POST /orders/:id/pay": ["/orders/3/pay", order], "POST /orders/:id/cancel": ["/orders/3/cancel", order],
    "POST /orders/:id/reorder": ["/orders/3/reorder", order],
    // Sam's order 3 has a real invoice file (made below): Maya gets the same 404 as for an order with none
    "GET /orders/:id/invoice": ["/orders/3/invoice", order],
    "PATCH /me/addresses/:id": ["/me/addresses/2", address, { line1: "1 Maya Street" }], "DELETE /me/addresses/:id": ["/me/addresses/2", address],
    "PATCH /me/passkeys/:id": ["/me/passkeys/900", passkey, { name: "Mine now" }], "DELETE /me/passkeys/:id": ["/me/passkeys/900", passkey],
    // removing a phone only ever removes the caller's own: 204 either way, so Sam's row is the check
    "DELETE /me/devices/:token": ["/me/devices/sams-phone", phone, {}, 204]
};

let maya, cookie;
beforeAll(async () => {
    await resetDatabase();
    await prisma.passkey.create({ data: { id: 900, userId: 2, credentialId: "sams-key", publicKey: Buffer.from("x") } });
    await prisma.deviceToken.create({ data: { userId: 2, token: "sams-phone", platform: "android" } });
    await prisma.invoice.create({
        data: { number: "2026-90003", orderId: 3, totalCents: 100, fileKey: "invoices/test-2026-90003.pdf" }
    });
    await savePrivate("invoices/test-2026-90003.pdf", Buffer.from("%PDF-1.7 Sam's invoice"), "application/pdf");
    maya = await loginAs("maya@example.com");
    cookie = maya.jar.getCookies({ path: "/", domain: "127.0.0.1", secure: false, script: false }).toValueString();
});

const withIds = listRoutes().filter(r => r.path.includes(":") && !r.path.startsWith("/api/v1/admin"))
    .map(r => `${r.method.toUpperCase()} ${r.path.replace("/api/v1", "")}`);

it.each(withIds)("%s is shared, or has an ownership case", route => {
    const known = SHARED.includes(route.split(" ")[1]) || route in OWNED;
    expect(known, `Add an ownership case for ${route}`).toBe(true);
});

it.each(Object.entries(OWNED))("%s: Maya can't touch Sam's", async (route, [path, row, body, status = 404]) => {
    const before = JSON.stringify(await row()), method = route.split(" ")[0].toLowerCase();
    const res = path.endsWith("/events") ? { status: await firstStatus("/api/v1" + path) } : await maya[method]("/api/v1" + path).send(body);
    expect(res.status).toBe(status);
    expect(JSON.stringify(await row())).toBe(before);
});

// A live stream never ends: read its status, then hang up
function firstStatus(path) {
    const server = app.listen(0);
    return new Promise(done => http.get({ port: server.address().port, path, headers: { cookie } }, res => {
        done(res.statusCode); res.destroy(); server.close();
    }));
}

// Two shapes no path shows: an id inside the body, and a field a customer must never set
it("refuses an order sent to Sam's address", async () => {
    await maya.put("/api/v1/cart/items/1").send({ quantity: 1 });
    expect((await maya.post("/api/v1/orders").send({ addressId: 2, expectedTotal: 0 })).status).toBe(404);
});

it("never lets a customer set their own role", async () => {
    await maya.patch("/api/v1/me").send({ name: "Maya", role: "admin" });
    expect((await prisma.user.findUnique({ where: { id: 1 } })).role).toBe("customer");
});
