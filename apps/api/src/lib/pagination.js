import { HttpError } from "./HttpError.js";

// A cursor is the last row's date and id, packed into one piece of text the client passes back
export function encodeCursor(row) {
    return Buffer.from(JSON.stringify([row.createdAt, row.id])).toString("base64url");
}

export function decodeCursor(text) {
    try {
        const [createdAt, id] = JSON.parse(Buffer.from(text, "base64url").toString());
        const date = new Date(createdAt);
        if (Number.isNaN(date.getTime()) || !Number.isInteger(id)) throw new Error("bad cursor");
        return { createdAt: date, id };
    } catch {
        throw new HttpError("That cursor is not valid", 400, "INVALID_CURSOR");
    }
}

// rows: limit + 1 rows from the database. One extra means there's another page
export function cutPage(rows, limit) {
    const items = rows.slice(0, limit);
    const nextCursor = rows.length > limit ? encodeCursor(items.at(-1)) : null;
    return { items, nextCursor };
}
