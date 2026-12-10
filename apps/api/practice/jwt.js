import jwt from "jsonwebtoken";

// practice only: the real secret lives in .env
const SECRET = "a-long-random-value-nobody-could-guess-3f9a7c1e";

const token = jwt.sign({ sub: 42, role: "customer" }, SECRET, { expiresIn: "15m" });
console.log(token);

const payload = token.split(".")[1];
console.log(Buffer.from(payload, "base64url").toString());

const [header, , signature] = token.split(".");
const forged = Buffer.from(JSON.stringify({ sub: 42, role: "admin" })).toString("base64url");
try {
    jwt.verify(`${header}.${forged}.${signature}`, SECRET);
} catch (err) {
    console.log(err.message);
}

const old = jwt.sign({ sub: 42, exp: Math.floor(Date.now() / 1000) - 60 }, SECRET);
try {
    jwt.verify(old, SECRET);
} catch (err) {
    console.log(err.message);
}
