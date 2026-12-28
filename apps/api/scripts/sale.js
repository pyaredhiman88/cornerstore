// Before a flash sale: put the doorman on. After it: take him off.
//   npm run sale -- open <productId>       places = the product's stock now
//   npm run sale -- close <productId>
//   npm run sale -- show <productId>
import { prisma, pool } from "../src/db.js";
import { cacheRedis, stateRedis } from "../src/lib/redis.js";
import { openSale, closeSale, placesLeft } from "../src/lib/saleGate.js";

const [what, id] = process.argv.slice(2);
const productId = Number(id);
if (!["open", "close", "show"].includes(what) || !productId) {
    console.error("Use: npm run sale -- open|close|show <productId>");
    process.exit(1);
}
if (what === "open") {
    const { name, stock } = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    await openSale(productId, stock);
    console.log(`${name}: the door is open, ${stock} places`);
}
if (what === "close") {
    await closeSale(productId);
    console.log("the door is closed: orders go straight to the database");
}
if (what === "show") console.log(await placesLeft(productId) ?? "not on sale");
// close every line we opened (importing the store opens both Redis connections), or Node waits on them for ever
await Promise.all([stateRedis.quit(), cacheRedis?.quit()]);
await prisma.$disconnect();
await pool.end();
