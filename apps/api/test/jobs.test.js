import { beforeEach, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import Stripe from "stripe";
import { UnrecoverableError } from "bullmq";

// These tests use a real queue: the test Redis, the same one the cache tests use. Set before the app loads its settings.
if (process.env.REDIS_CACHE_URL) process.env.REDIS_JOBS_URL ??= process.env.REDIS_CACHE_URL;
const { app } = await import("../src/app.js");
const { prisma } = await import("../src/db.js");
const { queue, closeQueues } = await import("../src/queues/queue.js");
const { handlerFor } = await import("../src/jobs/index.js");
const { enqueueOrderConfirmation } = await import("../src/queues/email.js");
const { resetDatabase, loginAs } = await import("./helpers.js");
const { readFile } = await import("node:fs/promises");

const paid = JSON.stringify({
    id: "evt_jobs_1", type: "checkout.session.completed",
    data: { object: { id: "cs_test_maya_order_1", metadata: { orderId: "1" }, payment_status: "paid", amount_total: 5000, currency: "usd" } }
});
const sendPaid = () => request(app).post("/api/v1/webhooks/stripe").set("Content-Type", "application/json")
    .set("Stripe-Signature", Stripe.webhooks.generateTestHeaderString({ payload: paid, secret: process.env.STRIPE_WEBHOOK_SECRET }))
    .send(paid);
// the webhook, then the payments job it queued: the whole of a payment, as the worker would do it
const payThenRun = async () => {
    await sendPaid().expect(200);
    const [job] = await queue("payments").getJobs(["waiting"]);
    await handlerFor("payments", "stripe event")(job);
};

describe.skipIf(!process.env.REDIS_JOBS_URL)("the email queue", () => {
    beforeEach(async () => {
        await resetDatabase();
        await queue("email").obliterate({ force: true });
        await queue("payments").obliterate({ force: true });
    });
    afterAll(closeQueues);

    it("the webhook stores the event, queues one job and answers: the order isn't touched yet", async () => {
        await sendPaid().expect(200);
        const [job] = await queue("payments").getJobs(["waiting"]);
        expect(job.data).toEqual({ eventId: "evt_jobs_1" });
        const stored = await prisma.webhookEvent.findUnique({ where: { id: "evt_jobs_1" } });
        expect(stored.payload.data.object.id).toBe("cs_test_maya_order_1");
        expect(stored.processedAt).toBeNull();
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("pending");
    });

    it("Stripe sending the same event twice: one row, one job", async () => {
        await sendPaid().expect(200);
        await sendPaid().expect(200);
        expect(await prisma.webhookEvent.count({ where: { id: "evt_jobs_1" } })).toBe(1);
        expect(await queue("payments").count()).toBe(1);
    });

    it("the payments job marks it paid and issues the invoice; a second run changes nothing", async () => {
        await payThenRun();
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("paid");
        expect((await prisma.webhookEvent.findUnique({ where: { id: "evt_jobs_1" } })).processedAt).not.toBeNull();
        // the job retried halfway, as if the first run died after "paid": the steps after still happen, once
        await prisma.webhookEvent.update({ where: { id: "evt_jobs_1" }, data: { processedAt: null } });
        await handlerFor("payments", "stripe event")({ data: { eventId: "evt_jobs_1" } });
        expect(await prisma.invoice.count({ where: { orderId: 1 } })).toBe(1);
        expect(await prisma.event.count({ where: { kind: "order_placed", page: "/orders/1" } })).toBe(1);
        // the confirmation email is no longer the payment's job: the order-emails reader queues it, from order.paid (27.6)
        expect(await queue("email").count()).toBe(0);
    });

    it("the job sends one confirmation, to the order's customer", async () => {
        await handlerFor("email", "order confirmation")({ data: { orderId: 1 } });
        const emails = await prisma.email.findMany({ where: { orderId: 1 } });
        expect(emails).toHaveLength(1);
        expect(emails[0]).toMatchObject({ kind: "order_confirmation", to: "maya@example.com" });
    });

    it("an order that doesn't exist fails loudly, and for good: no retries", async () => {
        const failing = handlerFor("email", "order confirmation")({ data: { orderId: 99999 } });
        await expect(failing).rejects.toThrow("Order 99999 not found");
        await expect(failing).rejects.toBeInstanceOf(UnrecoverableError);
    });

    it("email jobs try eight times, waiting longer each time", async () => {
        await enqueueOrderConfirmation(1);
        const [job] = await queue("email").getJobs(["waiting"]);
        expect(job.opts.attempts).toBe(8);
        expect(job.opts.backoff).toMatchObject({ type: "exponential", delay: 5000 });
    });

    it("a reset request puts only the customer's id on the queue: the link is made when the email goes", async () => {
        await request(app).post("/api/v1/auth/forgot-password").send({ email: "maya@example.com" }).expect(200);
        const [job] = await queue("email").getJobs(["waiting"]);
        expect(job.name).toBe("reset link");
        expect(Object.keys(job.data)).toEqual(["userId"]);
        expect(await prisma.passwordReset.count()).toBe(0);
    });

    it("a photo upload answers 'processing', and the product keeps its old picture until the job is done", async () => {
        await queue("images").obliterate({ force: true });
        const admin = await loginAs("admin@cornerstore.example");
        const before = (await prisma.product.findUnique({ where: { id: 1 } })).image;
        const res = await admin.post("/api/v1/admin/products/1/image")
            .attach("image", await readFile(new URL("../../../practice/uploads/phone-photo.jpg", import.meta.url)), "phone-photo.jpg").expect(201);
        expect(res.body.status).toBe("processing");
        expect((await prisma.product.findUnique({ where: { id: 1 } })).image).toBe(before);
        const [job] = await queue("images").getJobs(["waiting"]);
        expect(job.data).toEqual({ imageId: res.body.imageId });
        await handlerFor("images", "resize")(job);
        // twice: the same three files again, and nothing else changes
        await handlerFor("images", "resize")(job);
        const image = await prisma.productImage.findUnique({ where: { id: res.body.imageId } });
        expect(image.status).toBe("ready");
        expect((await prisma.product.findUnique({ where: { id: 1 } })).image).toBe(image.path);
        expect((await admin.get("/api/v1/admin/products/1")).body.imageStatus).toBe("ready");
    });

    it("a job run twice sends one email: do it twice, check it happened once", async () => {
        const job = { data: { orderId: 1, resend: false } };
        await handlerFor("email", "order confirmation")(job);
        await handlerFor("email", "order confirmation")(job);
        expect(await prisma.email.count({ where: { orderId: 1, kind: "order_confirmation" } })).toBe(1);
    });

    it("the same job added twice is one job", async () => {
        await payThenRun();
        const { enqueueOrderConfirmation } = await import("../src/queues/email.js");
        await enqueueOrderConfirmation(1);
        expect(await queue("email").count()).toBe(1);
    });

    it("the queue dashboard is for admins only", async () => {
        await request(app).get("/api/v1/admin/queues").expect(401);
        await (await loginAs("maya@example.com")).get("/api/v1/admin/queues").expect(403);
        const page = await (await loginAs("admin@cornerstore.example")).get("/api/v1/admin/queues").expect(200);
        expect(page.text).toContain("<html");
        const api = await (await loginAs("admin@cornerstore.example")).get("/api/v1/admin/queues/api/queues").expect(200);
        expect(api.body.queues.map(q => q.name).sort()).toEqual(["email", "images", "maintenance", "payments", "search"]);
    });

    it("three workers starting means six schedules, not eighteen", async () => {
        const { startSchedules } = await import("../src/queues/schedules.js");
        await queue("maintenance").obliterate({ force: true });
        await Promise.all([startSchedules(), startSchedules(), startSchedules()]);
        expect(await queue("maintenance").getJobSchedulersCount()).toBe(6);
    });

    it("an event whose job was lost is queued again, and only an old one", async () => {
        await sendPaid().expect(200);
        await queue("payments").obliterate({ force: true });     // Redis lost it
        const { requeueStuckEvents } = await import("../src/services/webhookService.js");
        expect(await requeueStuckEvents()).toEqual({ requeued: 0 });   // a minute old: its job may still be on its way
        await prisma.webhookEvent.update({ where: { id: "evt_jobs_1" }, data: { receivedAt: new Date(Date.now() - 10 * 60 * 1000) } });
        expect(await requeueStuckEvents()).toEqual({ requeued: 1 });
        const [job] = await queue("payments").getJobs(["waiting"]);
        await handlerFor("payments", "stripe event")(job);
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("paid");
    });
});
