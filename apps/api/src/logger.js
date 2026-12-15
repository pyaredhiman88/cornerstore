import pino from "pino";
import { config } from "./config.js";

export const logger = pino({
    level: { production: "info", test: "silent" }[config.NODE_ENV] ?? "debug", base: null,
    // a safety net: if a whole body or the headers are ever logged, these never reach the log
    redact: {
        paths: ["password", "newPassword", "token", "*.password", "*.newPassword", "*.token", "*.headers.cookie", "*.headers.authorization"],
        censor: "[redacted]"
    }
});
