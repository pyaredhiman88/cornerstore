import { resizeProductImage } from "../services/imageService.js";

export async function resize(job) {
    await resizeProductImage(job.data.imageId);
}
