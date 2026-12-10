import Stripe from "stripe";
import { config } from "../config.js";

// One Stripe client for the whole server, with the secret key from .env. Whoever holds that key can act as our shop.
export const stripe = new Stripe(config.STRIPE_SECRET_KEY);
