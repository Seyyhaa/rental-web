"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, cambodiaInstant, dayInCambodia, json, money, type Booking, type Listing } from "@/lib/api";
import { useResource } from "@/lib/use-resource";
import { errorText, Loading, Message, SignInRequired } from "./feedback";
import { ListingImage } from "./listing-image";
import { useKind, usePreferences } from "./preferences";
import { Button } from "./ui/button";

function initial(value: string | undefined, fallback: string) {
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? new Date(time + 7 * 3600000).toISOString().slice(0, 16) : fallback;
}

export function ListingDetail({ id, dates }: { id: string; dates: { start?: string; end?: string } }) {
  const router = useRouter();
  const { t, locale } = usePreferences();
  const kind = useKind();
  const [listing, setListing] = useState<Listing>();
  const paymentOptions = useResource<{khqr: boolean; khqr_gateway?: string; merchant_link: boolean}>(listing ? `payments/shops/${listing.tenant_id}/options` : null);
  const [selected, setSelected] = useState<string>();
  const [start, setStart] = useState(() => initial(dates.start, dayInCambodia(1) + "T09:00"));
  const [end, setEnd] = useState(() => initial(dates.end, dayInCambodia(2) + "T09:00"));
  const [method, setMethod] = useState("cash");
  const [issue, setIssue] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const idempotency = useRef<{ fingerprint: string; key: string } | null>(null);
  useEffect(() => {
    api<Listing>(`fleet/listings/${id}`).then(setListing).catch(error => setIssue(errorText(error)));
  }, [id]);

  async function book(e: FormEvent) {
    e.preventDefault();
    setIssue("");
    setSignIn(false);
    if (end <= start) {
      setIssue(t("Return must follow pickup.", "ពេលប្រគល់ត្រូវតែនៅក្រោយពេលទទួល។"));
      return;
    }
    setBusy(true);
    try {
      const body = { bike_id: id, start: cambodiaInstant(start), end: cambodiaInstant(end), payment_method: method };
      const fingerprint = JSON.stringify(body);
      if (idempotency.current?.fingerprint !== fingerprint) idempotency.current = { fingerprint, key: crypto.randomUUID() };
      const booking = await api<Booking>("booking/bookings", json(body, "POST", { "Idempotency-Key": idempotency.current.key }));
      if (booking.status === "pending" && (booking.payment_method === "merchant_link" ||
        (booking.payment_method === "khqr" && paymentOptions.data?.khqr_gateway === "khqrpay"))) {
        // The reservation page lets the renter retry if preparing checkout fails.
        await api(`payments/bookings/${booking.id}/checkout`, json({})).catch(() => undefined);
      }
      router.push(`/rentals/${booking.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setSignIn(true);
      else if (error instanceof ApiError && error.status === 409) setIssue(t("This bike is no longer available for those dates. Try a different time.", "យាននេះមិនទំនេរសម្រាប់កាលបរិច្ឆេទនេះទេ។ សូមសាកល្បងពេលផ្សេង។"));
      else setIssue(errorText(error));
    } finally { setBusy(false); }
  }
  const days = Math.max(0, Math.ceil((Date.parse(end + "+07:00") - Date.parse(start + "+07:00")) / 86400000)) || 0;
  return <div className="container page">
    <Link href="/" className="page-back">{t("Browse bikes", "មើលយានជំនិះ")}</Link>
    {!listing ? issue ? <Message error>{issue}</Message> : <Loading /> : <>
      <div className="page-title"><p className="place"><MapPin size={16} aria-hidden />{locale === "km" ? listing.place_km : listing.place_en} · {kind(listing.kind)}</p>
        <h1>{listing.name}</h1></div>
      <div className="split">
        <section className="stack" aria-label={t("Listing details", "ព័ត៌មានយានជំនិះ")}>
          <div><div className="card detail-image"><ListingImage listing={listing} selected={selected} eager /></div>
            {listing.images.length > 1 && <div className="thumbnails">{listing.images.map((image, index) =>
              <button key={image} type="button" aria-pressed={(selected ?? listing.images[0]) === image} aria-label={`${t("Photo", "រូបថត")} ${index + 1}`} onClick={() => setSelected(image)}><img alt="" src={`/api/media/files/${image}/view`} /></button>
            )}</div>}</div>
          <div className="card panel"><h2>{t("Pickup location", "ទីតាំងទទួល")}</h2><p><strong>{listing.branch}</strong></p><p className="muted">{listing.address}</p></div>
          <div className="card panel"><h2>{t("Rental terms", "លក្ខខណ្ឌជួល")}</h2><p>{listing.terms}</p></div>
        </section>
        <section className="card panel stack">
          <div><h2>{t("Reserve this bike", "កក់យាននេះ")}</h2><p className="muted">{t("Pickup and return times are in Cambodia (UTC+7).", "ម៉ោងទទួល និងប្រគល់ គិតតាមម៉ោងកម្ពុជា (UTC+7)។")}</p></div>
          {issue && <Message error>{issue}</Message>}{signIn && <SignInRequired next={`/listings/${id}`} />}
          <form className="form-stack" onSubmit={book}>
            <label>{t("Pickup", "ទទួល")}<input required type="datetime-local" value={start} onChange={e => setStart(e.target.value)} /></label>
            <label>{t("Return", "ប្រគល់")}<input required type="datetime-local" min={start} value={end} onChange={e => setEnd(e.target.value)} /></label>
            <label>{t("Payment method", "វិធីទូទាត់")}<select value={method} onChange={e => setMethod(e.target.value)}>
              <option value="cash">{t("Cash at pickup", "សាច់ប្រាក់ពេលទទួល")}</option>
              {paymentOptions.data?.khqr && <option value="khqr">{paymentOptions.data.khqr_gateway === "khqrpay"
                ? t("KHQR · Automatic confirmation", "KHQR · បញ្ជាក់ដោយស្វ័យប្រវត្តិ")
                : t("ABA PayWay · KHQR", "ABA PayWay · KHQR")}</option>}
              {paymentOptions.data?.merchant_link && <option value="merchant_link">{t("Shop merchant link · manual verification", "តំណទូទាត់របស់ហាង · ផ្ទៀងផ្ទាត់ដោយដៃ")}</option>}
            </select></label>
            <dl className="amounts">
              <div><dt>{t("Daily rate", "តម្លៃក្នុងមួយថ្ងៃ")}</dt><dd>{money(listing.daily_minor, listing.currency, locale)}</dd></div>
              <div><dt>{t("Rental amount", "ថ្លៃជួល")} {days > 0 && `· ${days} ${t("day(s)", "ថ្ងៃ")}`}</dt><dd>{money(listing.daily_minor * days, listing.currency, locale)}</dd></div>
              <div><dt>{t("Refundable security deposit", "ប្រាក់កក់ដែលអាចសងវិញ")}</dt><dd>{money(listing.deposit_minor, listing.currency, locale)}</dd></div>
            </dl>
            <Button disabled={busy}>{t("Reserve bike", "កក់យានជំនិះ")}</Button>
          </form>
        </section>
      </div>
    </>}
  </div>;
}
