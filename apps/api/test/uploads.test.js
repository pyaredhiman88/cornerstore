import { beforeAll, describe, expect, it } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { UPLOADS } from "../src/services/imageService.js";
import { loginAs, resetDatabase } from "./helpers.js";

// The five practice files, each posted as the admin, each with the answer it must get
const file = name => new URL("../../../practice/uploads/" + name, import.meta.url);
let admin;
beforeAll(async () => {
    await resetDatabase();
    admin = await loginAs("admin@cornerstore.example");
});
// a file part needs a name, or it arrives as a plain field: the file's own, unless a test sends another
const send = async (name, options = {}) => admin.post("/api/v1/admin/products/1/image")
    .attach("image", await readFile(file(name)), { filename: name, ...options });

describe("uploads", () => {
    it("refuses a text file, whatever its name and label say", async () => {
        const res = await send("not-an-image.jpg", { filename: "photo.jpg", contentType: "image/jpeg" });
        expect(res.status).toBe(400);
    });

    it("never uses the client's file name", async () => {
        const res = await send("mug-photo.jpg", { filename: "../../app.js" });
        expect(res.status).toBe(201);
        expect(res.body.image).toMatch(/^\/uploads\/[0-9a-f-]{36}-1200\.webp$/);
    });

    it("refuses an SVG", async () => {
        const res = await send("logo.svg", { contentType: "image/svg+xml" });
        expect(res.status).toBe(400);
    });

    it("refuses an image with too many pixels", async () => {
        const res = await send("bomb.png");
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe("IMAGE_TOO_LARGE");
    });

    it("stores a new WebP without the photo's hidden data", async () => {
        const res = await send("phone-photo.jpg");
        expect(res.status).toBe(201);
        const stored = await sharp(path.join(UPLOADS, path.basename(res.body.image))).metadata();
        expect(stored.format).toBe("webp");
        expect(stored.exif).toBeUndefined();
    });

    it("makes three sizes, and never serves the file as it arrived", async () => {
        const res = await send("phone-photo.jpg");
        const base = path.basename(res.body.image, "-1200.webp");
        for (const width of [400, 800, 1200]) {
            const size = await sharp(path.join(UPLOADS, `${base}-${width}.webp`)).metadata();
            expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(width);
        }
        expect((await readdir(UPLOADS)).filter(f => f.startsWith(base))).toHaveLength(3);
        await admin.get(`/uploads/${base}`).expect(404);
    });
});
