import { readFile } from "node:fs/promises";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app } from "../src/app.js";
import { stateRedis } from "../src/lib/redis.js";

const seed = await readFile(new URL("./seed.sql", import.meta.url), "utf8");

// Every test that changes data starts from the same shop: empty every table, then load the seed again
export async function resetDatabase() {
    await stateRedis?.flushDb();
    const tables = await prisma.$queryRaw`
        SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    const list = tables.map(t => `"${t.tablename}"`).join(", ");
    await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
    for (const statement of seed.split(";").map(s => s.trim()).filter(Boolean)) {
        await prisma.$executeRawUnsafe(statement);
    }
}

// An agent is like one browser: it keeps the sign-in cookie between requests
export async function loginAs(email, password = "sunshine1") {
    const agent = request.agent(app);
    const res = await agent.post("/api/v1/auth/login").send({ email, password });
    if (res.status !== 200) throw new Error(`Couldn't sign in as ${email}: ${res.status}`);
    return agent;
}
