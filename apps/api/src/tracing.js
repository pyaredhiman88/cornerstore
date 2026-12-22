// Tracing: every request gets a tracking number, and each part it touches notes how long its piece took.
// Loaded BEFORE anything else (node --import ./src/tracing.js): it works by wrapping Express, pg and Redis as they're
// imported, so if they were already loaded it would be too late.
import { register } from "import-in-the-middle/register-hooks.mjs";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";

// No collector address: no tracing, and nothing changes
if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
    // our code is ES modules (import, not require): this hook lets the instrumentations wrap packages as they're imported
    register();
    const sdk = new NodeSDK({
        // which program this is: cornerstore-api or cornerstore-worker (OTEL_SERVICE_NAME)
        serviceName: process.env.OTEL_SERVICE_NAME ?? "cornerstore-api",
        traceExporter: new OTLPTraceExporter(),
        instrumentations: [getNodeAutoInstrumentations({
            // the file system and DNS make thousands of tiny spans that tell us nothing
            "@opentelemetry/instrumentation-fs": { enabled: false },
            "@opentelemetry/instrumentation-dns": { enabled: false },
            "@opentelemetry/instrumentation-net": { enabled: false },
            // queries and Redis calls only when they're part of something (a request, a job): the replica check every
            // two seconds would otherwise be a trace of its own, thousands an hour, burying the real ones
            "@opentelemetry/instrumentation-pg": { requireParentSpan: true },
            "@opentelemetry/instrumentation-redis": { requireParentSpan: true },
            // the health checks every few seconds aren't customers
            "@opentelemetry/instrumentation-http": { ignoreIncomingRequestHook: req => req.url?.startsWith("/api/livez") || req.url?.startsWith("/api/healthz") || req.url === "/metrics" }
        })]
    });
    sdk.start();
    // send what's left before the process ends
    process.on("SIGTERM", () => sdk.shutdown());
}
