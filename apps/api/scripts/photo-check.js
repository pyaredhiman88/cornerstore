// Saves a small test photo through our storage. Run it inside the api container, then fetch /uploads/check.webp
import sharp from "sharp";
import { save } from "../src/lib/storage.js";

const photo = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#1f6f4a" } }).webp().toBuffer();
await save("check.webp", photo, "image/webp");
console.log("Saved check.webp");
