export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

const fallback: Record<number, string> = {
  413: "The file is too large. Choose an image under 5 MB.",
  429: "Too many attempts. Wait a minute and try again.",
  502: "The service is restarting. Try again in a moment.",
  503: "The service is temporarily unavailable. Try again in a moment.",
  504: "The service took too long to respond. Try again.",
};

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/" + path, { cache: "no-store", ...init });
  } catch (problem) {
    // The browser reports dropped connections as a bare "Failed to fetch" TypeError.
    if (init.signal?.aborted || (problem instanceof DOMException && problem.name === "AbortError")) throw problem;
    throw new ApiError("Connection lost. Check your internet connection and try again.", 0);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const message = typeof data.detail === "string" ? data.detail : data.detail?.[0]?.msg
      || fallback[response.status] || "Please try again.";
    throw new ApiError(message, response.status);
  }
  return response.json();
}

export function json(body: unknown, method = "POST", headers: Record<string, string> = {}): RequestInit {
  return { method, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) };
}

export type Member = { tenant_id: string; name: string; status: string; role: string };
export type User = { id: string; email: string; verified: boolean; is_admin: boolean; memberships: Member[] };
export type Place = { code: string; name_en: string; name_km: string; fixture: boolean };
export type Listing = {
  id: string; tenant_id: string; name: string; kind: string; daily_minor: number; deposit_minor: number;
  currency: string; terms: string; images: string[]; branch: string; address: string;
  place_en: string; place_km: string; place_fixture?: boolean;
};
export type Booking = {
  id: string; tenant_id: string; renter_id: string; bike_id: string; start_at: string; end_at: string;
  expires_at: string | null; status: string; payment_method: string; rental_minor: number; deposit_minor: number;
  currency: string; snapshot: {
    name: string; branch: string; address: string; registration: string; daily_minor: number;
    terms: string; billable_days: number
  };
};
export type Attempt = {
  reference: string; state: string; method: string; checkout_url: string | null;
  settlement_minor?: number | null; settlement_currency?: string | null;
  exchange_rate?: number | null; exchange_rate_date?: string | null;
  gateway?: string; qr_string?: string | null; provider_expires_at?: string | null; qr_expired?: boolean;
  test_payment?: boolean;
};
export type Receipt = { id: string; category: string; amount_minor: number; method: string; receipt: string; recorded_at: string; note: string };
export type Balance = {
  currency: string; rental_amount_minor: number; rental_paid_minor: number; rental_due_minor: number;
  deposit_required_minor: number; deposit_held_minor: number; damage_collected_minor: number; damage_due_minor: number;
  damage_assessments: { id: string; amount_minor: number; receipt: string; note: string; recorded_at: string }[];
  attempt: Attempt | null; receipts: Receipt[];
};
export type Inspection = {
  stage: "pickup" | "return"; acknowledgment: string; resolution?: string; saved_at: string; actor_id: string;
  evidence: { registration: string; fuel_percent: number; odometer_km: number; accessories: string; condition: string; photos: string[] };
};
export function money(minor: number, currency: string, locale = "en") {
  return new Intl.NumberFormat(locale === "km" ? "km-KH" : "en-US", {
    style: "currency", currency, minimumFractionDigits: currency === "KHR" ? 0 : 2,
    maximumFractionDigits: currency === "KHR" ? 0 : 2,
  }).format(minor / (currency === "USD" ? 100 : 1));
}
export function localDate(value: string, locale = "en") {
  return new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Phnom_Penh",
  }).format(new Date(value));
}
export function cambodiaInstant(value: string) {
  return new Date(value + ":00+07:00").toISOString();
}
export function dayInCambodia(offset = 0) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(Date.now() + offset * 86400000);
}
