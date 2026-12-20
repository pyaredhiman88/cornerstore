import { WebSocketServer } from "ws";
import crypto from "node:crypto";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { live } from "../lib/events.js";
import { COOKIE } from "../lib/tokens.js";
import { sessionFrom } from "../lib/sessions.js";
import { keep, take } from "../lib/shared.js";

// Tickets, for clients with no cookie (the phone app): random, good for 30 seconds, usable once
export async function createTicket(userId) {
    const ticket = crypto.randomBytes(24).toString("base64url");
    await keep(`ticket:${ticket}`, String(userId), 30);
    return ticket;
}

// Who is this? The session cookie, checked like every route: a session token only. Then the user from the database: the current role.
async function userFrom(req) {
    const asked = new URL(req.url, "http://localhost").searchParams.get("ticket");
    const ticketUser = asked && await take(`ticket:${asked}`);
    if (ticketUser) return prisma.user.findUnique({ where: { id: Number(ticketUser) }, select: { id: true, name: true, role: true } });
    const token = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];
    const id = (await sessionFrom(token))?.sub;
    if (!id) return null;
    return prisma.user.findUnique({ where: { id }, select: { id: true, name: true, role: true } });
}

// WebSockets on the same server and port as Express: requests that ask to upgrade, on /ws, come here
export function startSockets(server) {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
    // The door: every check happens on the handshake, before the line opens
    server.on("upgrade", async (req, socket, head) => {
        const refuse = (code, text) => { socket.write(`HTTP/1.1 ${code} ${text}\r\n\r\n`); socket.destroy(); };
        if (new URL(req.url, "http://localhost").pathname !== "/ws") return refuse(404, "Not Found");
        // a browser always says which site the page came from, and page scripts can't change it
        if (req.headers.origin && req.headers.origin !== config.CORS_ORIGIN) return refuse(403, "Forbidden");
        const user = await userFrom(req).catch(() => null);   // can't check who it is: refused, and the page tries again
        if (!user) return refuse(401, "Unauthorized");
        if (user.role !== "admin") return refuse(403, "Forbidden");
        wss.handleUpgrade(req, socket, head, ws => {
            ws.user = user;   // for the rest of this line's life, we know who's on the other end
            wss.emit("connection", ws);
        });
    });
    // every connected admin hears about orders: the noticeboard tells us, we tell them
    const broadcast = message => {
        const text = JSON.stringify(message);
        for (const client of wss.clients) if (client.readyState === client.OPEN) client.send(text);
    };
    live.on("order.created", broadcast);
    live.on("order.status", broadcast);
    live.on("order.refund", broadcast);
    // which orders someone has open right now, so two admins don't work on the same one
    const sendViewers = () => broadcast({ type: "viewers", orderIds: [...new Set([...wss.clients].map(c => c.viewing).filter(Boolean))] });
    // Every 30 seconds: close lines that didn't answer the last ping, and anyone who's no longer an admin
    setInterval(async () => {
        for (const socket of wss.clients) {
            if (!socket.alive) { socket.terminate(); continue; }
            socket.alive = false;
            socket.send(JSON.stringify({ type: "ping" }));
            const user = await prisma.user.findUnique({ where: { id: socket.user.id }, select: { role: true } });
            if (user?.role !== "admin") socket.close(4403, "No longer allowed");
        }
    }, 30_000).unref();
    wss.on("connection", socket => {
        socket.alive = true;
        socket.on("message", data => {
            // input from outside: only a message we know, with the shape we expect
            let message;
            try { message = JSON.parse(data); } catch { return; }
            if (message?.type === "pong") socket.alive = true;
            if (message?.type === "viewing" && (message.orderId === null || Number.isInteger(message.orderId))) {
                socket.viewing = message.orderId;
                sendViewers();
            }
        });
        socket.on("close", sendViewers);
        sendViewers();
    });
}
