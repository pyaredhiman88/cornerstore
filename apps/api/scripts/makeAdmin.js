// Usage: node --env-file=.env scripts/makeAdmin.js someone@example.com
// Only people with access to the server and the database can run this. Never the register endpoint.
import { prisma } from "../src/db.js";

const email = process.argv[2];
if (!email) {
    console.error("Usage: node --env-file=.env scripts/makeAdmin.js <email>");
    process.exit(1);
}
const { count } = await prisma.user.updateMany({ where: { email }, data: { role: "admin" } });
console.log(count ? `${email} is now an admin` : `No user with the email ${email}`);
await prisma.$disconnect();
