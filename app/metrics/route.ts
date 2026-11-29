import { telemetry } from "@/lib/telemetry";

export const dynamic = "force-dynamic";
export async function GET() {
  return new Response(await telemetry.registry.metrics(), {
    headers: { "Content-Type": telemetry.registry.contentType, "Cache-Control": "no-store" },
  });
}
