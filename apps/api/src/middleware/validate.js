import { z } from "zod";
import { HttpError } from "../lib/HttpError.js";

export function validate(schema, part = "body") {
    return function (req, res, next) {
        const result = schema.safeParse(req[part]);
        if (!result.success) {
            const fields = z.flattenError(result.error).fieldErrors;
            throw new HttpError("Some fields are not valid", 422, "VALIDATION_FAILED", fields);
        }
        req.valid = result.data;
        next();
    };
}
