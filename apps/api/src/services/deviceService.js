import { prisma } from "../db.js";

// One row per phone. If the token's already here under someone else, it moves: a phone belongs to whoever's signed in on it now
export async function saveDevice(userId, token, platform) {
    await prisma.deviceToken.upsert({ where: { token }, update: { userId, platform }, create: { userId, token, platform } });
}

// Only this customer's row: nobody can sign someone else's phone out
export async function removeDevice(userId, token) {
    await prisma.deviceToken.deleteMany({ where: { userId, token } });
}

// The customer's two switches, kept on the server: the server's what sends
export async function getSwitches(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { notifyOrderUpdates: true, notifyOffers: true } });
    return { orderUpdates: user.notifyOrderUpdates, offers: user.notifyOffers };
}

export async function setSwitches(userId, { orderUpdates, offers }) {
    await prisma.user.update({ where: { id: userId }, data: { notifyOrderUpdates: orderUpdates, notifyOffers: offers } });
    return getSwitches(userId);
}
