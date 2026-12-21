import { enqueue } from "./queue.js";

export const enqueueResize = imageId => enqueue("images", "resize", { imageId });
