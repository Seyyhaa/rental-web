"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, json, localDate, type Balance, type Booking, type Inspection, type User } from "@/lib/api";
import { useResource } from "@/lib/use-resource";
import { errorText, Loading, Message, SignInRequired } from "./feedback";
import { Evidence, InspectionForm } from "./inspection";
import { PaymentPanel } from "./payment-panel";
import { Status, usePreferences } from "./preferences";
import { Button } from "./ui/button";

export function RentalDetail({ id }: { id: string }) {
  const { t, locale } = usePreferences();
  const item = useResource<Booking>(`booking/bookings/${id}`);
  const user = useResource<User>("identity/me");
  const payment = useResource<Balance>(item.data ? `payments/bookings/${id}` : null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const booking = item.data;
  const membership = user.data?.memberships.find(member => member.tenant_id === booking?.tenant_id && member.status === "approved");
  const operational = membership?.role === "owner" || membership?.role === "staff";
  const finance = membership?.role === "owner" || membership?.role === "finance";
  const renter = Boolean(user.data && user.data.id === booking?.renter_id);
  const inspections = useResource<Inspection[]>(booking && (operational || renter || user.data?.is_admin)
    ? `booking/bookings/${id}/inspections` : null);
  const paymentState = payment.data?.attempt?.state;
  const watchCheckout = renter && booking?.payment_method !== "cash" && (
    booking?.status === "pending" ||
    (booking?.status === "confirmed" && ["manual", "pending", "verified"].includes(paymentState ?? ""))
  );
  const { reload: reloadBooking } = item;
  const { reload: reloadPayment } = payment;
  useEffect(() => {
    if (!watchCheckout) return;
    function refreshVisibleCheckout() {
      if (!document.hidden) {
        reloadBooking();
        reloadPayment();
      }
    }
    const interval = window.setInterval(refreshVisibleCheckout, 4000);
    document.addEventListener("visibilitychange", refreshVisibleCheckout);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshVisibleCheckout);
    };
  }, [watchCheckout, reloadBooking, reloadPayment]);

  function refresh() { item.reload(); inspections.reload(); payment.reload(); }

  async function update(path: string, body: unknown, method?: string, message?: string) {
    setError(""); setNotice(""); setBusy(true);
    try {
      await api(`booking/bookings/${id}/${path}`, json(body, method));
      if (message) setNotice(message);
      refresh();
    } catch (problem) { setError(errorText(problem)); } finally { setBusy(false); }
  }

  return <div className="container page stack">
    <Link href={membership ? "/shop" : "/rentals"} className="page-back">{membership ? t("Shop dashboard", "ផ្ទាំងគ្រប់គ្រងហាង") : t("My rentals", "ការជួលរបស់ខ្ញុំ")}</Link>
    {item.unauthorized ? <SignInRequired next={`/rentals/${id}`} /> : item.error ? <Message error>{errorText(item.error)}</Message>
      : !booking ? <Loading /> : <>
      <div className="page-title"><h1>{booking.snapshot.name}</h1>
        <p>{t("Reservation", "ការកក់")} · {booking.id.slice(0, 8).toUpperCase()}</p></div>
      {error && <Message error>{error}</Message>}{notice && <Message>{notice}</Message>}
      <div className="split">
        <div className="stack">
          <section className="card panel stack">
            <div className="panel-head"><h2>{t("Booking", "ការកក់")}</h2><Status value={booking.status} /></div>
            <dl className="amounts">
              <div><dt>{t("Pickup", "ទទួល")}</dt><dd>{localDate(booking.start_at, locale)}</dd></div>
              <div><dt>{t("Return", "ប្រគល់")}</dt><dd>{localDate(booking.end_at, locale)}</dd></div>
              <div><dt>{t("Pickup branch", "សាខាទទួល")}</dt><dd>{booking.snapshot.branch}</dd></div>
              {booking.status === "pending" && booking.expires_at && <div><dt>{t("Hold expires", "ការរក្សាទុកផុតកំណត់")}</dt><dd>{localDate(booking.expires_at, locale)}</dd></div>}
            </dl>
            <p>{booking.snapshot.address}</p>
            <details><summary className="text-link">{t("Rental terms", "លក្ខខណ្ឌជួល")}</summary><p>{booking.snapshot.terms}</p></details>
            {booking.status === "returned" && (renter || operational || user.data?.is_admin) && <Link className="text-link" href={`/rentals/${id}/receipt`}>{t("View return receipt", "មើលបង្កាន់ដៃប្រគល់")}</Link>}
            {(renter || operational) && (booking.status === "confirmed" || booking.status === "pending") && <div><Button variant="outline" disabled={busy} onClick={() => {
              if (window.confirm(t("Cancel this reservation?", "លុបចោលការកក់នេះ?"))) void update("cancel", {}, "POST", t("Reservation cancelled.", "បានលុបចោលការកក់។"));
            }}>{t("Cancel booking", "លុបចោលការកក់")}</Button></div>}
          </section>
          {inspections.error && <Message error>{errorText(inspections.error)}</Message>}
          {inspections.pending && <Loading />}
          {inspections.data?.map(record => <section key={record.stage} className="card panel stack">
            <h2>{record.stage === "pickup" ? t("Pickup inspection", "ត្រួតពិនិត្យពេលទទួល") : t("Return inspection", "ត្រួតពិនិត្យពេលប្រគល់")}</h2>
            <Evidence record={record} />
            {renter && !record.resolution && <div className="row">
              <Button disabled={busy} variant="outline" onClick={() => void update(`inspections/${record.stage}/acknowledgment`, { value: "accepted" }, "PUT")}>{t("Acknowledge", "ទទួលស្គាល់")}</Button>
              <Button disabled={busy} variant="danger" onClick={() => void update(`inspections/${record.stage}/acknowledgment`, { value: "disputed" }, "PUT")}>{t("Open dispute", "បើកវិវាទ")}</Button>
            </div>}
          </section>)}
          {operational && (booking.status === "confirmed" || booking.status === "picked_up") && <InspectionForm
            key={booking.status} booking={booking} stage={booking.status === "confirmed" ? "pickup" : "return"} onSave={refresh} />}
        </div>
        {payment.data ? <PaymentPanel item={booking} balance={payment.data} renter={renter} operational={operational || finance} finance={finance} refresh={refresh} />
          : payment.error ? <Message error>{errorText(payment.error)}</Message> : <Loading />}
      </div>
    </>}
  </div>;
}

export function ReturnReceipt({ id }: { id: string }) {
  const { t } = usePreferences();
  const result = useResource<{reference: string; booking: Booking; return: Inspection}>(`booking/bookings/${id}/receipt`);
  return <div className="page page-narrow stack">
    <Link className="page-back" href={`/rentals/${id}`}>{t("Booking details", "ព័ត៌មានការកក់")}</Link>
    <h1>{t("Return receipt", "បង្កាន់ដៃប្រគល់")}</h1>
    {result.unauthorized ? <SignInRequired next={`/rentals/${id}/receipt`} />
      : result.error ? <Message error>{errorText(result.error)}</Message>
      : result.data ? <section className="card panel stack">
        <h2>{result.data.booking.snapshot.name}</h2><p className="muted overflow-wrap-anywhere">{result.data.reference}</p>
        <Evidence record={result.data.return} />
        <Button variant="outline" onClick={() => window.print()}>{t("Print receipt", "បោះពុម្ពបង្កាន់ដៃ")}</Button>
      </section> : <Loading />}
  </div>;
}
