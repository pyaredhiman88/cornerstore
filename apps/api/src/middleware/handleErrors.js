import { HttpError } from "../lib/HttpError.js";
import { logger } from "../logger.js";

export function handleErrors(err, req, res, next) {
    if (err instanceof HttpError) {
        const error = { code: err.code, message: err.message };
        if (err.fields) error.fields = err.fields;
        Object.assign(error, err.extra);
        return res.status(err.status).json({ error });
    }
    if (err.status === 400 && err.type === "entity.parse.failed") {
        return res.status(400).json({ error: { code: "INVALID_JSON", message: "Invalid JSON" } });
    }
    // multer's limits: a file that's too big, or more than one
    if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: { code: "FILE_TOO_LARGE", message: "That file is too large. The limit is 5 MB." } });
    }
    if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
        return res.status(400).json({ error: { code: "BAD_UPLOAD", message: "Send one file, in a field called image" } });
    }
    logger.error({ id: req.id, err }, "unexpected error");
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } });
}
