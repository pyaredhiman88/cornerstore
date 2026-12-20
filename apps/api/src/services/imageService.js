import sharp from "sharp";
import crypto from "node:crypto";
import { save, remove } from "../lib/storage.js";
export { UPLOADS } from "../lib/storage.js";   // the upload tests read the saved files from here
import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { forgetProduct } from "../lib/cache.js";

const ALLOWED = ["jpeg", "png", "webp"];
// at most 25 megapixels: a small file can claim a huge picture, and opening it costs us memory and time
const MAX_PIXELS = 25_000_000;
const NOT_AN_IMAGE = () => new HttpError("That file isn't an image we can use", 400, "NOT_AN_IMAGE");

// Steps 1 to 5 for any uploaded image: check it, re-save it, store it under our own name
async function storeImage(file) {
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

export async function saveProductImage(productId, file, alt, byUserId) {
    const { name, info } = await storeImage(file);
    // 6. record it, in one transaction. The old image is only marked: if this rolled back,
    // we mustn't have deleted a file that's still in use. A clean-up job removes it later.
    const image = "/uploads/" + name;
    await prisma.$transaction(async (tx) => {
        const product = await tx.product.findUnique({ where: { id: productId } });
        if (!product) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
        await tx.productImage.updateMany({ where: { productId, replacedAt: null }, data: { replacedAt: new Date() } });
        await tx.productImage.create({ data: { productId, path: image, width: info.width, height: info.height, byUserId } });
        await tx.product.update({ where: { id: productId }, data: { image, imageAlt: alt } });
    });
    await forgetProduct(productId);
    return { image, imageAlt: alt, width: info.width, height: info.height };
}
