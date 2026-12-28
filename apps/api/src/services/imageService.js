import sharp from "sharp";
import crypto from "node:crypto";
import { save, remove, savePrivate, readPrivate } from "../lib/storage.js";
import { enqueueResize } from "../queues/images.js";
export { UPLOADS } from "../lib/storage.js";   // the upload tests read the saved files from here
import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { forgetProduct } from "../lib/cache.js";

const ALLOWED = ["jpeg", "png", "webp"];
// at most 25 megapixels: a small file can claim a huge picture, and opening it costs us memory and time
const MAX_PIXELS = 25_000_000;
const NOT_AN_IMAGE = () => new HttpError("That file isn't an image we can use", 400, "NOT_AN_IMAGE");

// Steps 1 and 2 for any uploaded image: is it a file, and is it really an image we can use? Fast: only the header is read
async function checkImage(file) {
    // 1. a file at all?
    if (!file) throw new HttpError("Choose an image file to upload", 400, "NO_FILE");
    // 2. a real image? Not its name, not the browser's type: open it
    let meta;
    try {
        meta = await sharp(file.buffer).metadata();
    } catch {
        throw NOT_AN_IMAGE();
    }
    if (!ALLOWED.includes(meta.format)) throw NOT_AN_IMAGE();
    if (meta.width * meta.height > MAX_PIXELS) {
        throw new HttpError("That image is too large: at most 25 megapixels", 400, "IMAGE_TOO_LARGE");
    }
    return meta;
}

// Steps 1 to 5, all at once: a review's photo is small, and it's one size
async function storeImage(file) {
    await checkImage(file);
    // 3. re-save it: at most 1200 pixels, as WebP. A new file, made by us, without the hidden data
    // (a phone photo's location goes with it)
    const { data, info } = await sharp(file.buffer, { limitInputPixels: MAX_PIXELS })
        .rotate()
        .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
    // 4. our name, our extension. 5. into storage
    const name = crypto.randomUUID() + ".webp";
    await save(name, data, "image/webp");
    return { name, info };
}

// A review's photo: the same checks as a product image. Returns its path, and a way to take it back
export async function storeReviewPhoto(file) {
    const { name } = await storeImage(file);
    return { path: "/uploads/" + name, remove: () => remove(name) };
}

// The admin's upload: only the checks happen now, because the admin needs that answer now. The three sizes are a job.
export async function saveProductImage(productId, file, alt, byUserId) {
    const meta = await checkImage(file);
    if (!(await prisma.product.findUnique({ where: { id: productId } }))) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    // the file exactly as it arrived is never served to anyone: it waits in private storage, as raw material for the worker
    const name = crypto.randomUUID();
    await savePrivate(`originals/${name}`, file.buffer, `image/${meta.format}`);
    const row = await prisma.productImage.create({
        data: { productId, path: `/uploads/${name}-1200.webp`, width: 0, height: 0, byUserId, alt, status: "processing" }
    });
    await enqueueResize(row.id);
    // with a queue, still processing. Without one, the sizes were made just now
    const now = await prisma.productImage.findUnique({ where: { id: row.id } });
    return { imageId: row.id, status: now.status, image: now.status === "ready" ? now.path : undefined, imageAlt: alt };
}

// The job: three sizes, each a new file made by us. Files first, then the row: "ready" only once every file exists
export const SIZES = [400, 800, 1200];
export async function resizeProductImage(imageId) {
    const image = await prisma.productImage.findUnique({ where: { id: imageId } });
    if (!image || image.status === "ready") return;
    const name = image.path.slice("/uploads/".length, -"-1200.webp".length);
    const original = await readPrivate(`originals/${name}`);
    if (!original) throw new Error(`Image ${imageId}: its original is missing, when making its sizes`);
    let info;
    for (const width of SIZES) {
        const out = await sharp(original, { limitInputPixels: MAX_PIXELS })
            .rotate()
            .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer({ resolveWithObject: true });
        await save(`${name}-${width}.webp`, out.data, "image/webp");
        info = out.info;
    }
    // now the product shows it. The old image is only marked: a clean-up job removes old files later
    await prisma.$transaction(async (tx) => {
        await tx.productImage.updateMany({ where: { productId: image.productId, replacedAt: null, id: { not: image.id } }, data: { replacedAt: new Date() } });
        await tx.productImage.update({ where: { id: image.id }, data: { status: "ready", width: info.width, height: info.height } });
        await tx.product.update({ where: { id: image.productId }, data: { image: image.path, imageAlt: image.alt } });
    });
    await forgetProduct(image.productId);
}
