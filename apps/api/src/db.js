import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { config } from "./config.js";

// One pool for everything: Prisma and our own SQL borrow from the same lines.
// Copies of the API, times this size, must stay under the database's max_connections.
export const pool = new pg.Pool({
    connectionString: config.DATABASE_URL,
    max: config.DB_POOL_SIZE,
    // nobody waits forever for a free line: after five seconds, an error
    connectionTimeoutMillis: 5000
});
const adapter = new PrismaPg(pool);
export const prisma = new PrismaClient({ adapter, log: [{ emit: "event", level: "query" }] });
