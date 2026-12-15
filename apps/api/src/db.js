import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { config } from "./config.js";

export const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const adapter = new PrismaPg({ connectionString: config.DATABASE_URL });
export const prisma = new PrismaClient({ adapter, log: [{ emit: "event", level: "query" }] });
