import crypto from "node:crypto";
import { config } from "../config.js";

// AES-256-GCM with a key from the environment, never from the database.
// The random IV, the tag and the encrypted text travel together in one string.
const KEY = Buffer.from(config.TOTP_KEY, "hex");

export function encrypt(text) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
    const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    return [iv, cipher.getAuthTag(), data].map(b => b.toString("base64")).join(".");
}

export function decrypt(box) {
    const [iv, tag, data] = box.split(".").map(s => Buffer.from(s, "base64"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
