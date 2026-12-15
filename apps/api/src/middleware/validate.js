import { z } from "zod";
import { HttpError } from "../lib/HttpError.js";
import { idSchema } from "../schemas/productSchemas.js";
import { securityEvent } from "../lib/securityEvent.js";

export function validate(schema, part = "body") {
    // A body may only hold the fields we asked for: anything extra is refused, not quietly dropped
    const check = part === "body" && schema instanceof z.ZodObject ? schema.strict() : schema;
    return function (req, res, next) {
        const result = check.safeParse(req[part]);
        if (!result.success) {
            // nobody sends "role" or "admin" by accident
            const extra = result.error.issues.find(i => i.code === "unrecognized_keys");
            if (extra) securityEvent(req, "unknown.fields", { fields: extra.keys });
            const { formErrors, fieldErrors } = z.flattenError(result.error);
            throw new HttpError(formErrors[0] ?? "Some fields are not valid", 422, "VALIDATION_FAILED", fieldErrors);
        }
        req.valid = result.data;
        next();
    };
}

// router.param("id", checkId): every :id in that router is checked before its route runs
export function checkId(req, res, next, value) {
    const id = idSchema.safeParse(value);
    if (!id.success) throw new HttpError("Id must be a positive whole number", 400, "INVALID_ID");
    req.params.id = id.data;
    next();
}
