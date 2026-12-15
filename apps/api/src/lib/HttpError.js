export class HttpError extends Error {
    constructor(message, status, code, fields, extra) {
        super(message);
        this.status = status;
        this.code = code;
        this.fields = fields;
        this.extra = extra;   // more for programs, such as the product that sold out
    }
}
