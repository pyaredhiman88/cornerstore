import { BullMQOtel } from "bullmq-otel";

// When tracing is on, the tracking number travels with each job: the worker's work joins the request that added it.
// BullMQ doesn't do this by itself; this add-on (bullmq-otel) gives it the OpenTelemetry side.
export const telemetry = process.env.OTEL_EXPORTER_OTLP_ENDPOINT ? new BullMQOtel({ tracerName: "cornerstore" }) : undefined;
