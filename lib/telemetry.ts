import { Counter, Histogram, Registry } from "prom-client";

function createTelemetry() {
  const registry = new Registry();
  return {
    registry,
    requests: new Counter({
      name: "motokh_requests_total", help: "Browser API requests",
      labelNames: ["method", "operation", "status"], registers: [registry],
    }),
    latency: new Histogram({
      name: "motokh_request_duration_seconds", help: "Browser API duration",
      labelNames: ["operation"], registers: [registry],
    }),
  };
}

const shared = globalThis as typeof globalThis & { motokhTelemetry?: ReturnType<typeof createTelemetry> };
export const telemetry = shared.motokhTelemetry ??= createTelemetry();

export function observe(method: string, operation: string, status: number, duration: number, requestId: string) {
  telemetry.requests.labels(method, operation, String(status)).inc();
  telemetry.latency.labels(operation).observe(duration / 1000);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(), service: "web", severity: status >= 500 ? "error" : "info",
    operation, duration_ms: Math.round(duration * 100) / 100, outcome: status, request_id: requestId,
  }));
}
