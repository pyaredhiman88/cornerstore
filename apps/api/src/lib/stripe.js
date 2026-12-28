import Stripe from "stripe";
import { config } from "../config.js";

// One Stripe client for the whole server, with the secret key from .env. Whoever holds that key can act as our shop.
// With STRIPE_API_URL (practice only), the same calls go to Stripe's stand-in server instead.
const standIn = config.STRIPE_API_URL ? new URL(config.STRIPE_API_URL) : null;
export const stripe = new Stripe(config.STRIPE_SECRET_KEY, standIn
    ? { host: standIn.hostname, port: Number(standIn.port), protocol: standIn.protocol.replace(":", "") }
    : undefined);
