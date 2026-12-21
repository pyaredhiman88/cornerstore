import { UnrecoverableError } from "bullmq";
import { prisma } from "../db.js";
import { resizeProductImage } from "../services/imageService.js";

export async function resize(job) {
    try {
        await resizeProductImage(job.data.imageId);
    } catch (err) {
        // a missing original, or a picture sharp can't read: that won't change on the next try
        if (/missing|unsupported image format|Input buffer/i.test(err.message)) {
            await prisma.productImage.updateMany({ where: { id: job.data.imageId }, data: { status: "failed" } });
            throw new UnrecoverableError(err.message);
        }
        throw err;
    }
}
