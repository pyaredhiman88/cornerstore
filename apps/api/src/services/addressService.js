import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";

const notFound = () => new HttpError("No such address", 404, "ADDRESS_NOT_FOUND");

export function toPublicAddress(a) {
    const { userId, ...rest } = a;
    return rest;
}

export async function listAddresses(userId) {
    const rows = await prisma.address.findMany({
        where: { userId }, orderBy: [{ isDefault: "desc" }, { id: "asc" }]
    });
    return rows.map(toPublicAddress);
}

// Only one default: switching it on for one address switches it off for the others, in the same transaction
export async function addAddress(userId, data) {
    return prisma.$transaction(async (tx) => {
        if (data.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
        return toPublicAddress(await tx.address.create({ data: { ...data, userId } }));
    });
}

// The owner is part of the condition: someone else's address id matches nothing, and nothing changes
export async function updateAddress(userId, id, changes) {
    return prisma.$transaction(async (tx) => {
        const { count } = await tx.address.updateMany({ where: { id, userId }, data: changes });
        if (count === 0) throw notFound();
        if (changes.isDefault) {
            await tx.address.updateMany({ where: { userId, id: { not: id } }, data: { isDefault: false } });
        }
        return toPublicAddress(await tx.address.findUnique({ where: { id } }));
    });
}

export async function deleteAddress(userId, id) {
    const { count } = await prisma.address.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
}
