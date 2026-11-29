import { error, forward, origin, services, sessionOptions, setSession, upstream, type Service } from "@/lib/server";
import { observe } from "@/lib/telemetry";
import { NextResponse } from "next/server";
import { randomBytes, randomUUID } from "node:crypto";

const routes: Record<Service, readonly string[]> = {
  identity: ["register", "login", "logout", "me", "verify", "reset", "shops", "invite", "admin", "google"],
  fleet: ["listings", "places", "shops"],
  booking: ["bookings", "admin"],
  payments: ["bookings", "shops", "fixture", "admin"],
  media: ["shops", "files"],
};

async function handle(request: Request, service: string, path: string[], requestId: string) {
  if (!Object.hasOwn(services, service) || path.some((segment) => !/^[a-zA-Z0-9_-]{1,128}$/.test(segment))) {
    return error("Route unavailable", 404);
  }
  const target = service as Service;
  if (!routes[target].includes(path[0])) return error("Route unavailable", 404);
  const name = path.join("/");
  const read = request.method === "GET";
  if (!read && request.headers.get("origin") !== origin()) return error("Request origin rejected", 403);

  try {
    if (target === "identity" && path[0] === "google") {
      if (name !== "google/start" || request.method !== "POST") return error("Route unavailable", 404);
      const data = await request.json();
      const browserSecret = randomBytes(32).toString("base64url");
      const response = await upstream("identity", name, {
        method: "POST", headers: { "Content-Type": "application/json", "X-Request-ID": requestId },
        body: JSON.stringify({ browser_secret: browserSecret, link: data.link === true }),
      });
      if (!response.ok) return forward(response);
      const result = NextResponse.json(await response.json());
      result.cookies.set("motokh_google", browserSecret, sessionOptions(600));
      return result;
    }

    const headers = new Headers({ "X-Request-ID": requestId });
    for (const name of ["Content-Type", "Idempotency-Key"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const mediaUpload = target === "media" && request.method === "POST";
    const limit = mediaUpload ? 5 * 1024 * 1024 : 64 * 1024;
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > limit) return error("Request is too large", 413);
    const init: RequestInit & {duplex?: "half"} = { method: request.method, headers };
    if (!read && request.body) {
      let received = 0;
      init.body = request.body.pipeThrough(new TransformStream({
        transform(chunk: Uint8Array, controller) {
          received += chunk.byteLength;
          if (received > limit) controller.error(new Error("body-limit"));
          else controller.enqueue(chunk);
        },
      }));
      init.duplex = "half";
    }
    const response = await upstream(target, name + new URL(request.url).search, init);
    if (target === "identity" && name === "login" && request.method === "POST") return setSession(response);
    if (target === "identity" && name === "logout" && request.method === "POST" &&
        (response.ok || response.status === 401)) {
      const result = NextResponse.json({ signedOut: true });
      result.cookies.set("motokh_session", "", sessionOptions(0));
      return result;
    }
    return forward(response);
  } catch (exception) {
    if (exception instanceof Error && String(exception.cause).includes("body-limit")) {
      return error("Request is too large", 413);
    }
    return error("Service temporarily unavailable", 503);
  }
}

async function proxy(request: Request, context: {params: Promise<{service: string; path: string[]}>}) {
  const started = performance.now();
  const { service, path } = await context.params;
  const target = service as Service;
  const operation = Object.hasOwn(routes, target) && routes[target].includes(path[0])
    ? `${target}.${path[0]}` : "unmatched";
  const incoming = request.headers.get("x-request-id");
  const requestId = incoming && /^[a-fA-F0-9-]{32,36}$/.test(incoming)
    ? incoming.replaceAll("-", "").toLowerCase() : randomUUID().replaceAll("-", "");
  const response = await handle(request, service, path, requestId);
  const correlation = response.headers.get("x-request-id") || requestId;
  response.headers.set("X-Request-ID", correlation);
  observe(request.method, operation, response.status, performance.now() - started, correlation);
  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
