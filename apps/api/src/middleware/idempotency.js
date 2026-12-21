import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";

// Idempotency-Key: the client makes one random key per thing it means to do, and sends it with every try.
// The first request with a key does the work and keeps its answer; a repeat gets that answer back, and nothing is done twice.
export async function idempotent(req, res, next) {
    const key = req.get("Idempotency-Key");
    if (!key) return next();
    if (key.length > 100) throw new HttpError("Idempotency-Key is too long", 400, "BAD_IDEMPOTENCY_KEY");
    const where = { userId_key: { userId: req.user.id, key } };
    try {
        // the unique constraint is the judge: of two requests racing with one key, only one can write this row
        await prisma.idempotencyKey.create({ data: { userId: req.user.id, key } });
    } catch (err) {
        if (err.code !== "P2002") throw err;
        const first = await prisma.idempotencyKey.findUnique({ where });
        if (first?.status == null) throw new HttpError("That request is still being worked on", 409, "IN_PROGRESS");
        return res.status(first.status).json(first.body);
    }
    // keep the answer we're about to give. A failure on our side (5xx) is forgotten, so the client may try again
    const json = res.json.bind(res);
    res.json = body => {
        const saved = res.statusCode >= 500
            ? prisma.idempotencyKey.delete({ where })
            : prisma.idempotencyKey.update({ where, data: { status: res.statusCode, body } });
        saved.catch(() => {}).finally(() => json(body));
        return res;
    };
    next();
}
