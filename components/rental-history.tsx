"use client";

import Link from "next/link";
import { localDate, money, type Booking } from "@/lib/api";
import { useResource } from "@/lib/use-resource";
import { errorText, Loading, Message, SignInRequired } from "./feedback";
import { Status, usePreferences } from "./preferences";

export function RentalRows({ items, shop = false }: { items: Booking[]; shop?: boolean }) {
  const { t, locale } = usePreferences();
  if (!items.length) return <Message>{t("No rentals to show.", "មិនមានការជួលសម្រាប់បង្ហាញទេ។")}</Message>;
  return <div className="dashboard-rows">{items.map(item => <article className="card record" key={item.id}>
    <div className="panel-head"><h3><Link className="text-link" href={`/rentals/${item.id}${shop ? "?shop=1" : ""}`}>{item.snapshot.name}</Link></h3><Status value={item.status} /></div>
    <p className="muted">{item.snapshot.branch} · {localDate(item.start_at, locale)} – {localDate(item.end_at, locale)}</p>
    <p>{t("Rental amount", "ថ្លៃជួល")} {money(item.rental_minor, item.currency, locale)}</p>
  </article>)}</div>;
}

export function RentalHistory() {
  const { t } = usePreferences();
  const rentals = useResource<Booking[]>("booking/bookings");
  return <div className="container page stack">
    <div className="page-title"><h1>{t("My rentals", "ការជួលរបស់ខ្ញុំ")}</h1><p>{t("Review bookings, payment balances and return receipts.", "ពិនិត្យការកក់ សមតុល្យទូទាត់ និងបង្កាន់ដៃប្រគល់។")}</p></div>
    {rentals.unauthorized ? <SignInRequired next="/rentals" /> : rentals.error ? <Message error>{errorText(rentals.error)}</Message>
      : rentals.pending ? <Loading /> : <RentalRows items={rentals.data ?? []} />}
    <Link href="/" className="text-link">{t("Browse the marketplace", "ស្វែងរកក្នុងទីផ្សារ")}</Link>
  </div>;
}
