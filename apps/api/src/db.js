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
    connectionTimeoutMillis: 5000,
    // every session in UTC: Prisma's adapter reads times as if the database spoke UTC, so a database set to another zone
    // (Postgres.app takes the computer's) would shift every date by that zone's offset. This makes it right on any server.
    options: "-c TimeZone=UTC"
});
const adapter = new PrismaPg(pool);
export const prisma = new PrismaClient({ adapter, log: [{ emit: "event", level: "query" }] });

// The read replica: reads that may be a moment old. No replica set: the same pool and client as above, so nothing changes.
export const readPool = config.READ_DATABASE_URL
    ? new pg.Pool({ connectionString: config.READ_DATABASE_URL, max: config.DB_POOL_SIZE, connectionTimeoutMillis: 5000, options: "-c TimeZone=UTC" })
    : pool;
export const prismaRead = readPool === pool ? prisma : new PrismaClient({ adapter: new PrismaPg(readPool), log: [{ emit: "event", level: "query" }] });
