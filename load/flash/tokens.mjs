// Sessions for the pretend crowd, signed with the PRACTICE secret: signing in 5,100 people through the real login would
// spend about 20 minutes of processor on bcrypt before the test starts. Writes load/flash/tokens.mjson (not in Git).
//   node --env-file=load/practice.env load/flash/tokens.mjs
import crypto from "node:crypto";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const need = createRequire(new URL("../../apps/api/package.json", import.meta.url));
const jwt = need("jsonwebtoken"), pg = need("pg");
const db = new pg.Client({ connectionString: process.env.FLASH_DATABASE_URL ?? "postgresql://cornerstore:practice@127.0.0.1:5440/cornerstore" });
await db.connect();
const { rows } = await db.query(`
    SELECT u.id, u.role, substring(u.email from '[0-9]+')::int AS n, (SELECT min(a.id) FROM addresses a WHERE a.user_id = u.id) AS address
    FROM users u
    WHERE u.email ~ '^customer[0-9]+@shop\\.example$' AND substring(u.email from '[0-9]+')::int <= 5100 ORDER BY n`);
await db.end();
const sign = u => jwt.sign({ sub: u.id, role: u.role, jti: crypto.randomUUID(), purpose: "session" }, process.env.JWT_SECRET, { expiresIn: "2h" });
const people = rows.map(u => ({ token: sign(u), address: u.address, n: u.n }));
writeFileSync(new URL("tokens.json", import.meta.url), JSON.stringify({
    buyers: people.filter(p => p.n <= 5000), bystanders: people.filter(p => p.n > 5000)
}));
console.log(`${people.length} sessions written`);
