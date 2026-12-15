// npm run test:reset: the test database back to the seed, for the browser tests (Playwright runs it before they start)
import { resetDatabase } from "./helpers.js";
import { prisma } from "../src/db.js";

await resetDatabase();
await prisma.$disconnect();
console.log("test database reset");
