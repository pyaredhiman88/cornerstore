import os from "node:os";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { requestId } from "./middleware/requestId.js";
import { logRequests } from "./middleware/logRequests.js";
import { measureRequests } from "./metrics.js";
import { notFound } from "./middleware/notFound.js";
import { handleErrors } from "./middleware/handleErrors.js";
import { generalLimit } from "./middleware/rateLimits.js";
import { productRouter } from "./routes/productRoutes.js";
import { categoryRouter } from "./routes/categoryRoutes.js";
import { orderRouter } from "./routes/orderRoutes.js";
import { authRouter } from "./routes/authRoutes.js";
import { meRouter } from "./routes/meRoutes.js";
import { adminRouter } from "./routes/adminRoutes.js";
import { cartRouter } from "./routes/cartRoutes.js";
import { wishlistRouter } from "./routes/wishlistRoutes.js";
import { stockAlertRouter } from "./routes/stockAlertRoutes.js";
import { checkoutRouter } from "./routes/checkoutRoutes.js";
import { vitalRouter } from "./routes/vitalRoutes.js";
import { consentRouter } from "./routes/consentRoutes.js";
import { eventRouter } from "./routes/eventRoutes.js";
import { webhookRouter } from "./routes/webhookRoutes.js";
import { read } from "./lib/storage.js";
import { queueBoard } from "./queues/board.js";
import { requireUser } from "./middleware/requireUser.js";
import { requireRole } from "./middleware/requireRole.js";
import { apiReference } from "@scalar/express-api-reference";
import { openapi } from "./docs/openapi.js";
import { createHandler } from "graphql-http/lib/use/express";
import { schema } from "./graphql/schema.js";
import { rootValue } from "./graphql/resolvers.js";
import { maxDepth } from "./graphql/depth.js";
import { createTicket } from "./realtime/socket.js";

export const app = express();

// The browser's own protections, switched on by response headers
app.use(helmet({
    // the API sends JSON: the policy for our pages is set where the pages are served (a strict one here blanked /docs)
    contentSecurityPolicy: false,
    // our two apps share a site: images and files may be loaded by either
    crossOriginResourcePolicy: { policy: "same-site" }
}));

// Behind Caddy, every request arrives from Caddy's address. Without this, every customer looks like one, and the rate
// limits are shared by the whole shop: ten wrong passwords from anyone, and nobody can sign in.
app.set("trust proxy", config.TRUST_PROXY);
app.use(requestId);
// which copy answered: its machine's name (in Kubernetes, the pod's name). Handy when there are many
const copy = os.hostname();
app.use((req, res, next) => { res.set("X-Copy", copy); next(); });

// The health checks come first, before the rate limit and the request log. Kubernetes asks every few seconds, every
// question from the same address: behind the rate limit, they were refused after a few minutes (429) and Kubernetes
// restarted healthy copies, again and again. A health check depends on nothing it doesn't need to.

// Is this process working at all? Nothing else: no database, no Redis. Kubernetes restarts a copy that fails this
// (the liveness probe), and a database's bad minute must never restart every copy at once.
app.get("/api/livez", (req, res) => res.json({ ok: true }));

// Is the API alive, and can it reach its database? For Docker's healthcheck, for Kubernetes' readiness probe (no
// requests until it passes), and for us.
app.get("/api/healthz", async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({ ok: true });
    } catch {
        res.status(503).json({ ok: false, error: "database unreachable" });
    }
});

app.use(logRequests);
app.use(measureRequests);
app.use(cors({ origin: config.CORS_ORIGIN, credentials: true }));
app.use(generalLimit);
// before express.json: the webhook needs its raw body
// Uploaded images: their own path, served as files, and the browser must never guess another type
// uploaded photos, from wherever storage keeps them
app.get("/uploads/:name", async (req, res) => {
    const file = await read(req.params.name);
    if (!file) return res.status(404).end();
    res.set({ "Content-Type": file.type, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" }).send(file.body);
});
app.use("/api/v1/webhooks", webhookRouter);
app.use(express.json());
app.use(cookieParser());

const v1 = express.Router();
v1.use("/products", productRouter);
v1.use("/categories", categoryRouter);
// Everything below here can depend on who's asking: no browser, proxy or CDN may keep a copy
v1.use((req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });
v1.use("/orders", orderRouter);
v1.use("/auth", authRouter);
v1.use("/me", meRouter);
v1.use("/cart", cartRouter);
v1.use("/wishlist", wishlistRouter);
v1.use("/stock-alerts", stockAlertRouter);
v1.use("/checkout", checkoutRouter);
v1.use("/vitals", vitalRouter);
v1.use("/consents", consentRouter);
v1.use("/events", eventRouter);
// the queue dashboard: only with a queue, and only for admins
const board = queueBoard();
if (board) v1.use("/admin/queues", requireUser, requireRole("admin"), board);
v1.use("/admin", requireUser, requireRole("admin"), adminRouter);
// a ticket for the live line, for clients that have no cookie (the phone app)
v1.post("/realtime/ticket", requireUser, async (req, res) => res.json({ ticket: await createTicket(req.user.id) }));
app.use("/api/v1", v1);

// which commit is running: after a deploy, the pipeline asks
app.get("/api/version", (req, res) => res.json({ commit: process.env.GIT_SHA ?? "dev" }));

// GraphQL: one read-only address for the catalogue, beside the REST routes
app.all("/graphql", createHandler({ schema, rootValue, validationRules: [maxDepth(5)] }));

// The description for tools and AI, and a reference page for people (without Scalar's own toolbar and chat)
app.get("/openapi.json", (req, res) => res.json(openapi));
app.use("/docs", apiReference({
    url: "/openapi.json", showDeveloperTools: "never", agent: { disabled: true }
}));

// The old addresses still work for now: they point to v1, and say they're going away
app.use("/api", (req, res, next) => {
    if (req.path.startsWith("/v1")) return next();
    res.set("Deprecation", "@1795737600");
    res.redirect(308, "/api/v1" + req.url);
});

app.use(notFound);
app.use(handleErrors);
