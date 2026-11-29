import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { origin, sessionOptions, upstream } from "@/lib/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const browserSecret = (await cookies()).get("motokh_google")?.value;
  const target = new URL("/account", origin());
  let token: string | undefined;
  try {
    if (!state || !code || !browserSecret) throw new Error("missing OAuth state");
    const response = await upstream("identity", "google/finish", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state, code, browser_secret: browserSecret }),
    });
    if (response.ok) token = (await response.json()).token;
    else target.searchParams.set("google", response.status === 409 ? "link-required" : "failed");
  } catch {
    target.searchParams.set("google", "failed");
  }
  const redirect = NextResponse.redirect(target, 303);
  redirect.cookies.set("motokh_google", "", sessionOptions(0));
  if (token) redirect.cookies.set("motokh_session", token, sessionOptions());
  return redirect;
}
