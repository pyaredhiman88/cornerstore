export function requestId(req, res, next) {
    req.id = crypto.randomUUID();
    next();
}
