// What Stripe says about the newest checkout session (test mode): run with node --env-file=.env
import { stripe } from "../src/lib/stripe.js";

const [session] = (await stripe.checkout.sessions.list({ limit: 1 })).data;
console.log("order", session.metadata.orderId, "·", session.payment_status, "·", session.amount_total, session.currency);
