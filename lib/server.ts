import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const services = {
  identity: "IDENTITY_URL", fleet: "FLEET_URL", booking: "BOOKING_URL",
  payments: "PAYMENTS_URL", media: "MEDIA_URL",
} as const;
export type Service = keyof typeof services;
const localPorts = { identity: 8001, fleet: 8002, booking: 8003, payments: 8004, media: 8005 };

export function origin() {
  return process.env.APP_ORIGIN ?? "http://localhost:3000";
}

export function sessionOptions(maxAge = 43200) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.SESSION_SECURE !== "false", path: "/", maxAge };
}

export async function upstream(service: Service, path: string, init: RequestInit = {}) {
  const jar = await cookies();
  const token = jar.get("motokh_session")?.value;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const base = process.env[services[service]] ?? `http://localhost:${localPorts[service]}`;
  return fetch(`${base}/v1/${path}`, {
    ...init, headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(18000),
  });
}

export function error(detail: string, status: number) {
  return NextResponse.json({ detail }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function setSession(response: Response) {
  if (!response.ok) return forward(response);
  const { token } = await response.json();
  if (typeof token !== "string") return error("Session is unavailable", 502);
  const result = NextResponse.json({ signedIn: true }, { headers: { "Cache-Control": "private, no-store" } });
  result.cookies.set("motokh_session", token, sessionOptions());
  return result;
}

export function forward(response: Response) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const name of ["Content-Type", "X-Request-ID", "Location", "X-Content-Type-Options"]) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(response.body, { status: response.status, headers });
}
