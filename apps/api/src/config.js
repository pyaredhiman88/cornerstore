import { z } from "zod";

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3000),
    CORS_ORIGIN: z.url(),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    DATABASE_URL: z.url(),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    STRIPE_SECRET_KEY: z.string().startsWith("sk_", "STRIPE_SECRET_KEY must start with sk_"),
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
    // the search service, coming soon
    SEARCH_API_KEY: z.string(),
    S3_ACCESS_KEY: z.string().optional(),
    S3_SECRET_KEY: z.string().optional()
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
    console.error("Bad settings in .env:", z.flattenError(result.error).fieldErrors);
    process.exit(1);
}

export const config = result.data;
