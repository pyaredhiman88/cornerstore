import { prisma } from "../db.js";

// One round of the relay: the oldest unsent rows, in order. Send each, wait for Kafka's receipt, then mark it sent.
// A crash between the send and the mark sends that row again next time: a repeat, never a loss.
export async function relayRound(producer, take = 100) {
    const rows = await prisma.outbox.findMany({ where: { publishedAt: null }, orderBy: { id: "asc" }, take });
    for (const row of rows) {
        await producer.send({ topic: row.topic, messages: [{ key: row.key, value: JSON.stringify(row.payload) }] });
        await prisma.outbox.update({ where: { id: row.id }, data: { publishedAt: new Date() } });
    }
    return rows.length;
}
