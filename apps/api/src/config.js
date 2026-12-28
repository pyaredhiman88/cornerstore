import { z } from "zod";

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3000),
    // the metrics page, for Prometheus: never published to the internet
    METRICS_PORT: z.coerce.number().int().positive().default(9464),
    // the worker's own page: on one laptop the API and a worker run side by side, and two programs can't share a port
    WORKER_METRICS_PORT: z.coerce.number().int().positive().default(9465),
    // how many proxies stand in front of us (Caddy in production: 1). Their X-Forwarded-For is believed, nobody else's.
    TRUST_PROXY: z.coerce.number().int().min(0).max(3).default(0),
    CORS_ORIGIN: z.url(),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    DATABASE_URL: z.url(),
    // a read replica: a copy that answers questions only. Left out: every read goes to DATABASE_URL, as before
    READ_DATABASE_URL: z.url().optional(),
    // how many connections this copy of the API keeps open to the database
    DB_POOL_SIZE: z.coerce.number().int().min(1).max(50).default(10),
    // the cache: copies of catalogue answers. Left out: every answer comes from the database
    REDIS_CACHE_URL: z.url().optional(),
    // what every copy of the API has to agree on: signed-out tokens, attempts, one-time codes. Left out: this copy remembers alone
    REDIS_STATE_URL: z.url().optional(),
    // where background jobs wait: a Redis that never throws anything away. Left out: each job runs at once, inside the request
    REDIS_JOBS_URL: z.url().optional(),
    // the event log: one broker address or several, comma separated. Left out: events are checked and not sent
    KAFKA_BROKERS: z.string().optional(),
    // the search engine. Left out: search runs in PostgreSQL, as it did before
    OPENSEARCH_URL: z.url().optional(),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    // a secret key (sk_) or a restricted key (rk_), test or live
    STRIPE_SECRET_KEY: z.string().regex(/^(sk|rk)_(test|live)_/, "STRIPE_SECRET_KEY must be an sk_ or rk_ key, test_ or live_"),
    // said on purpose: which kind of money this server takes
    PAYMENTS_MODE: z.enum(["test", "live"]).default("test"),
    // practice and load tests only: Stripe's own stand-in server (stripe-mock), so a crowd of pretend customers never
    // calls the real Stripe. Never set in the real shop
    STRIPE_API_URL: z.url().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_", "STRIPE_WEBHOOK_SECRET must start with whsec_"),
    GOOGLE_CLIENT_ID: z.string().endsWith(".apps.googleusercontent.com"),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    GOOGLE_REDIRECT_URI: z.url(),
    RP_NAME: z.string().default("Cornerstore"),
    RP_ID: z.string().default("localhost"),
    RP_ORIGIN: z.url().default("http://localhost:5173"),
    TOTP_KEY: z.string().regex(/^[0-9a-f]{64}$/, "TOTP_KEY must be 64 hex characters"),
    STOREFRONT_URL: z.url(),
    REVALIDATE_SECRET: z.string().min(32, "REVALIDATE_SECRET must be at least 32 characters"),
    FIREBASE_SERVICE_ACCOUNT: z.string().optional(),
    // photo storage: set on the server (Garage); left out on our laptops, where photos stay in the uploads folder
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().default("garage"),
    S3_BUCKET: z.string().default("photos"),
    S3_ACCESS_KEY: z.string().optional(),
    S3_SECRET_KEY: z.string().optional(),
    // invoices and other files only their owner may see: a second, private bucket (a folder on our laptops)
    S3_PRIVATE_BUCKET: z.string().default("private"),
    // who's selling, as it goes on every invoice: the business's legal name, address and tax number, if it has one
    SHOP_LEGAL_NAME: z.string().default("Cornerstore (course example, not a real business)"),
    SHOP_ADDRESS: z.string().default("100 Broadway, New York, NY 10005, United States"),
    SHOP_TAX_ID: z.string().optional(),
    // email: the service's SMTP address. On our laptops, Mailpit (a pretend inbox). Left out: nothing is sent.
    SMTP_URL: z.url().optional(),
    MAIL_FROM: z.string().default("Cornerstore <orders@mail.cornerstore.example>"),
    MAIL_REPLY_TO: z.string().default("help@cornerstore.example"),
    // days between "delete my account" and the deletion: time to change your mind, or for the real owner to stop it
    // the terms' version number, as at the top of apps/storefront/content/legal/terms.md (a test checks they match)
    TERMS_VERSION: z.coerce.number().int().positive().default(1),
    DELETION_WAIT_DAYS: z.coerce.number().int().min(0).default(7)
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
    console.error("Bad settings in .env:", z.flattenError(result.error).fieldErrors);
    process.exit(1);
}

export const config = result.data;

// Test money and real money never mix. The key must match the mode we've chosen, and real money only in production.
const keyMode = config.STRIPE_SECRET_KEY.includes("_live_") ? "live" : "test";
if (keyMode !== config.PAYMENTS_MODE) {
    console.error(`PAYMENTS_MODE is ${config.PAYMENTS_MODE}, but STRIPE_SECRET_KEY is a ${keyMode} key. Refusing to start.`);
    process.exit(1);
}
if (keyMode === "live" && config.NODE_ENV !== "production") {
    console.error("A live Stripe key outside production. Refusing to start: real cards would be charged.");
    process.exit(1);
}
// the stand-in takes any key and charges nothing: with a live key, the shop would think it's taking money and isn't
if (config.STRIPE_API_URL && keyMode === "live") {
    console.error("STRIPE_API_URL is set with a live Stripe key. Refusing to start: no real payment would be taken.");
    process.exit(1);
}
