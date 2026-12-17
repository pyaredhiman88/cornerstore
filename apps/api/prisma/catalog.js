// The shop's real catalog for production: categories and products only.
// Never seed.js: its practice accounts share one known password.
import { readFile } from "node:fs/promises";
import { prisma } from "../src/db.js";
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
// we chose the ids ourselves: move the numbering past them
await prisma.$executeRaw`SELECT setval(pg_get_serial_sequence('products', 'id'), (SELECT MAX(id) FROM products))`;
console.log(`Catalog: ${categories.length} categories, ${products.length} products`);
await prisma.$disconnect();
