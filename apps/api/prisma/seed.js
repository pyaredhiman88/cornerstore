import { readFile } from "node:fs/promises";
import { prisma } from "../src/db.js";
import { seedOrder as placeOrder } from "../src/services/orderService.js";
import bcrypt from "bcrypt";
import { slugify } from "../src/lib/slug.js";

const read = async name => JSON.parse(await readFile(new URL(`../src/data/${name}`, import.meta.url), "utf8"));
const categories = await read("categories.json");
const products = await read("products.json");

const categoryId = {};
for (const c of categories) {
    const row = await prisma.category.upsert({ where: { slug: c.slug }, update: { name: c.name }, create: c });
    categoryId[c.slug] = row.id;
}

for (const p of products) {
    const data = {
        name: p.name, slug: slugify(p.name), description: p.description, priceCents: p.price, onSale: p.onSale,
        stock: p.stock, image: p.image, imageAlt: p.imageAlt, categoryId: categoryId[p.category]
    };
    await prisma.product.upsert({ where: { id: p.id }, update: data, create: { id: p.id, ...data } });
}

// A few hundred extra products, so paging is something you can see
const words = ["Canvas", "Travel", "Desk", "Garden", "Kitchen", "Studio", "Classic", "Compact"];
const things = ["Tote", "Lamp", "Bottle", "Notebook", "Planter", "Cushion", "Speaker", "Frame"];
const extra = await prisma.product.count({ where: { id: { gt: products.length } } });
if (extra === 0) {
    const data = [];
    for (let i = 0; i < 300; i++) {
        const name = `${words[i % 8]} ${things[(i * 3) % 8]} ${i + 1}`;
        data.push({ id: products.length + 1 + i, name, slug: slugify(name),
            priceCents: 500 + ((i * 737) % 20000), onSale: i % 10 === 0, stock: i % 15, categoryId: categoryId[categories[i % 3].slug],
            image: "/images/placeholder.svg" });
    }
    await prisma.product.createMany({ data });
}

// We chose the ids ourselves, so move the numbering past them: the next new product gets the next number
await prisma.$executeRaw`SELECT setval(pg_get_serial_sequence('products', 'id'), (SELECT MAX(id) FROM products))`;

console.log(`Seeded ${categories.length} categories and ${products.length} products`);

// Customers, their reviews and a few orders, so the next lessons have something to list
const customers = [
    { email: "maya@example.com", name: "Maya Patel" },
    { email: "ana@example.com", name: "Ana María García López" },
    { email: "raj@example.com", name: "Raj" },
    { email: "emma@example.com", name: "Emma van der Berg" },
    { email: "jack@example.com", name: "Jack O'Brien" },
    { email: "sam@example.com", name: "Sam Lee" },
    { email: "admin@cornerstore.example", name: "Store Admin" },
];
// Practice data only: every seeded customer gets the same made-up password
const passwordHash = await bcrypt.hash("sunshine1", 12);
const userId = {};
for (const c of customers) {
    const row = await prisma.user.upsert({
        where: { email: c.email }, update: { name: c.name, passwordHash }, create: { ...c, passwordHash }
    });
    userId[c.email.split("@")[0]] = row.id;
}

const day = 24 * 60 * 60 * 1000;
const reviews = [
    ["maya", 5, 5, "Keeps my coffee hot all morning.", 12],
    ["raj", 5, 4, "Big and heavy, in a good way.", 6],
    ["emma", 5, 5, "Bought a second one for work.", 2],
    ["jack", 1, 4, "Fast and light. The battery lasts all day.", 9],
    ["ana", 1, 5, "The best laptop I have owned.", 3],
    ["ana", 4, 4, "Warm light, good for reading.", 7],
    ["maya", 2, 3, "Comfortable, but the case feels cheap.", 5]
];
for (const [who, productId, rating, body, daysAgo] of reviews) {
    const data = { rating, body, createdAt: new Date(Date.now() - daysAgo * day) };
    const key = { userId: userId[who], productId };
    await prisma.review.upsert({
        where: { userId_productId: key }, update: data, create: { ...key, ...data }
    });
}

// Orders go through placeOrder, so prices are copied and stock goes down.
// Only once: an order is not safe to repeat
if (await prisma.order.count() === 0) {
    await placeOrder(userId.maya, [{ productId: 5, quantity: 2 }, { productId: 4, quantity: 1 }]);
    await placeOrder(userId.raj, [{ productId: 2, quantity: 1 }]);
    await placeOrder(userId.emma, [{ productId: 1, quantity: 1 }, { productId: 5, quantity: 1 }]);
    await placeOrder(userId.jack, [{ productId: 6, quantity: 1 }]);
}
const orders = await prisma.order.count();
console.log(`Seeded ${customers.length} customers, ${reviews.length} reviews and ${orders} orders`);

// Discount codes: two that work, one expired, one switched off
const discountCodes = [
    { code: "WELCOME10", percent: 10, isActive: true, expiresAt: null },
    { code: "HALF", percent: 50, isActive: true, expiresAt: null },
    { code: "OLD20", percent: 20, isActive: true, expiresAt: new Date("2026-01-01T00:00:00Z") },
    { code: "OFF15", percent: 15, isActive: false, expiresAt: null }
];
for (const d of discountCodes) {
    await prisma.discountCode.upsert({ where: { code: d.code }, update: d, create: d });
}
console.log(`Seeded ${discountCodes.length} discount codes`);
await prisma.$disconnect();
