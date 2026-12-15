import multer from "multer";

// Kept in memory, so we can look at the file before deciding to keep it.
// The limits are enforced while the file arrives: past 5 MB, multer stops reading.
export const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }
});
