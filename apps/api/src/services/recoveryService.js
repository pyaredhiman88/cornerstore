import crypto from "node:crypto";
import { prisma } from "../db.js";

// No 0 or O, no 1 or I: easy to read off a printed page
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const piece = () => Array.from(crypto.randomBytes(5), b => ALPHABET[b % 32]).join("");

// A hash, never the code. These are long and random, so SHA-256 is enough (short passwords need bcrypt).
const hash = code => crypto.createHash("sha256").update(code.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");

// Ten new codes, shown once. Making a new set cancels the old one.
export async function newRecoveryCodes(userId) {
    const codes = Array.from({ length: 10 }, () => `${piece()}-${piece()}`);
    await prisma.$transaction([
        prisma.recoveryCode.deleteMany({ where: { userId } }),
        prisma.recoveryCode.createMany({ data: codes.map(code => ({ userId, codeHash: hash(code) })) })
    ]);
    return codes;
}

// Use one: it must be this user's, and unused. Returns how many are left, or null if it didn't match.
export async function useRecoveryCode(userId, code) {
    const { count } = await prisma.recoveryCode.updateMany({
        where: { userId, codeHash: hash(code ?? ""), usedAt: null },
        data: { usedAt: new Date() }
    });
    if (count === 0) return null;
    return prisma.recoveryCode.count({ where: { userId, usedAt: null } });
}

export async function codesLeft(userId) {
    return prisma.recoveryCode.count({ where: { userId, usedAt: null } });
}
