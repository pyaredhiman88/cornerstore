import { HttpError } from "../lib/HttpError.js";

export function notFound(req, res) {
    throw new HttpError("Not found", 404, "ROUTE_NOT_FOUND");
}
