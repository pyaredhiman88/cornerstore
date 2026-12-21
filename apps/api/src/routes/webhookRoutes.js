import express from "express";
import { config } from "../config.js";
import { stripe } from "../lib/stripe.js";
import { securityEvent } from "../lib/securityEvent.js";
import { receiveStripeEvent } from "../services/webhookService.js";

export const webhookRouter = express.Router();

// express.raw, not express.json: the signature was made from these exact bytes
webhookRouter.post("/stripe", express.raw({ type: "application/json" }), async (req, res) => {
    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, req.get("stripe-signature"), config.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
        securityEvent(req, "webhook.bad_signature", { reason: err.message });
        return res.status(400).json({ error: { code: "BAD_SIGNATURE", message: "Webhook signature is not valid" } });
    }
    // stored and queued: that's all Stripe needs to hear about
    await receiveStripeEvent(event);
    res.json({ received: true });
});
