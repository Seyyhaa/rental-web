"use client";

import { useState, type FormEvent } from "react";
import { api, cambodiaInstant, dayInCambodia, json, money, type Booking, type Member, type User } from "@/lib/api";
import { useResource } from "@/lib/use-resource";
import { errorText, Loading, Message, SignInRequired } from "./feedback";
import { Status, usePreferences } from "./preferences";
import { RentalRows } from "./rental-history";
import { ShopFleet } from "./shop-fleet";
import { ShopSettings, WalkIn } from "./shop-settings";
import { Button } from "./ui/button";

function dayOf(value: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}

function Overview({ member }: { member: Member }) {
  const { t, mode, locale } = usePreferences();
  const rentals = useResource<Booking[]>(`booking/bookings?tenant=${member.tenant_id}`);
  const [date, setDate] = useState("");
  const [filter, setFilter] = useState("");
  const today = dayInCambodia();
  const selected = date || (mode === "minimal" ? today : "");
  const dates = Array.from({ length: 7 }, (_, i) => dayInCambodia(i));
  const items = rentals.data ?? [];
  const filtered = items.filter(item => (!selected || selected === "*" || dayOf(item.start_at) === selected || dayOf(item.end_at) === selected)
    && (!filter || item.status === filter));
  const tally = (date: string) => items.filter(item => (dayOf(item.start_at) === date && item.status === "confirmed")
    || (dayOf(item.end_at) === date && item.status === "picked_up")).length;
  const report = ["USD", "KHR"].map(currency => ({
    currency, volume: items.filter(item => item.currency === currency && item.status === "returned")
      .reduce((sum, item) => sum + item.rental_minor, 0),
  }));
  return <div className="stack">
    {member.role !== "finance" && <WalkIn member={member} done={rentals.reload} />}
    <section className="panel card stack">
      <div className="panel-head"><h2>{mode === "minimal" && selected === today ? t("Today's pickups and returns", "ការទទួល និងប្រគល់ថ្ងៃនេះ") : t("Rental schedule", "កាលវិភាគជួល")}</h2>
        <Button variant="outline" onClick={() => setDate(date === "*" ? today : "*")}>{date === "*" ? t("Today", "ថ្ងៃនេះ") : t("All dates", "គ្រប់កាលបរិច្ឆេទ")}</Button></div>
      {mode === "full" && <div className="today">{dates.map(day => <button key={day} type="button" aria-pressed={selected === day} onClick={() => setDate(day)}>
        <strong>{new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en", { timeZone: "Asia/Phnom_Penh", weekday: "short", day: "numeric" }).format(new Date(cambodiaInstant(day + "T09:00")))}</strong>
        <span>{tally(day)} {t("due", "ត្រូវធ្វើ")}</span>
      </button>)}</div>}
      <div className="field-grid">
        <label>{t("Filter by date", "ច្រោះតាមថ្ងៃ")}<input type="date" value={selected === "*" ? "" : selected} onChange={e => setDate(e.target.value || "*")} /></label>
        <label>{t("Filter by status", "ច្រោះតាមស្ថានភាព")}<select value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">{t("All statuses", "គ្រប់ស្ថានភាព")}</option>
          <option value="confirmed">{t("Confirmed", "បានបញ្ជាក់")}</option>
          <option value="picked_up">{t("Picked up", "បានទទួលយក")}</option>
          <option value="returned">{t("Returned", "បានប្រគល់វិញ")}</option>
          <option value="pending">{t("Pending", "កំពុងរង់ចាំ")}</option>
          <option value="cancelled">{t("Cancelled", "បានលុបចោល")}</option>
          <option value="expired">{t("Expired", "ផុតកំណត់")}</option>
        </select></label>
      </div>
      {rentals.error ? <Message error>{errorText(rentals.error)}</Message> : rentals.pending ? <Loading /> : <RentalRows items={filtered} shop />}
    </section>
    <details className="card panel" open={mode === "full" ? true : undefined}>
      <summary className="text-link">{t("Rental report", "របាយការណ៍ជួល")}</summary>
      <p className="muted mt-2">{t("Booked rental value for returned bikes in the latest 200 records.", "តម្លៃកក់សម្រាប់យានដែលបានប្រគល់ក្នុងកំណត់ត្រា ២០០ ចុងក្រោយ។")}</p>
      <dl className="amounts mt-2">{report.map(row => <div key={row.currency}><dt>{row.currency}</dt><dd>{money(row.volume, row.currency, locale)}</dd></div>)}</dl>
    </details>
  </div>;
}

export function ShopDashboard() {
  const { t } = usePreferences();
  const account = useResource<User>("identity/me");
  const [selected, setSelected] = useState("");
  const [section, setSection] = useState("rentals");
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const user = account.data;
  const member = user?.memberships.find(m => m.tenant_id === selected) ?? user?.memberships[0];
  const owner = member?.role === "owner";
  const canManage = owner || member?.role === "staff";
  async function onboard(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    setIssue(""); setNotice(""); setBusy(true);
    try {
      const shop = await api<{id: string}>("identity/shops", json({ name: fields.get("shop") }));
      setSelected(shop.id);
      account.reload();
      form.reset();
      setNotice(t("Shop submitted for platform approval.", "ហាងបានដាក់ស្នើដើម្បីសុំការអនុម័តពីវេទិកា។"));
    } catch (problem) { setIssue(errorText(problem)); } finally { setBusy(false); }
  }
  const tabs = [["rentals", t("Rentals", "ការជួល")],
    ...(canManage ? [["fleet", t("Fleet & maintenance", "យានជំនិះ និងថែទាំ")]] : []),
    ...(owner ? [["settings", t("Shop settings", "ការកំណត់ហាង")]] : [])];
  const current = tabs.some(([value]) => section === value) ? section : "rentals";
  return <div className="container page stack">
    <div className="page-title"><h1>{t("Shop dashboard", "ផ្ទាំងគ្រប់គ្រងហាង")}</h1><p>{t("Manage your fleet, staff and rentals.", "គ្រប់គ្រងយានជំនិះ បុគ្គលិក និងការជួល។")}</p></div>
    {account.unauthorized ? <SignInRequired next="/shop" /> : account.error ? <Message error>{errorText(account.error)}</Message>
      : !user ? <Loading /> : <>
        {member && <section className="card panel panel-head">
          <label>{t("Current shop", "ហាងបច្ចុប្បន្ន")}<select value={member.tenant_id} onChange={e => { setSelected(e.target.value); setSection("rentals"); }}>
            {user.memberships.map(m => <option value={m.tenant_id} key={m.tenant_id}>{m.name}</option>)}
          </select></label><Status value={member.status} />
        </section>}
        {member?.status === "approved" && <div key={member.tenant_id}>
          <nav className="dashboard-tabs" aria-label={t("Shop views", "ទិដ្ឋភាពហាង")}>
            {tabs.map(([value, label]) => <Button key={value} variant="outline" aria-pressed={current === value} onClick={() => setSection(value)}>{label}</Button>)}
          </nav>
          {current === "fleet" ? <ShopFleet member={member} /> : current === "settings" ? <ShopSettings member={member} /> : <Overview member={member} />}
        </div>}
        {member && member.status !== "approved" && <Message>{member.status === "pending"
          ? t("Your shop is awaiting platform approval.", "ហាងរបស់អ្នកកំពុងរង់ចាំការអនុម័តពីវេទិកា។")
          : t("The platform rejected this shop application.", "វេទិកាបានបដិសេធពាក្យសុំហាងនេះ។")}</Message>}
        <details className="card panel" open={member ? undefined : true}>
          <summary className="text-link">{t("Register a shop", "ចុះឈ្មោះហាង")}</summary>
          <form className="form-stack mt-3" onSubmit={onboard}>
            {!user.verified && <Message>{t("Verify your email in your account before submitting a shop.", "សូមផ្ទៀងផ្ទាត់អ៊ីមែលមុនដាក់ស្នើហាង។")}</Message>}
            <label>{t("Shop name", "ឈ្មោះហាង")}<input required name="shop" minLength={2} maxLength={100} disabled={!user.verified} /></label>
            {issue && <Message error>{issue}</Message>}{notice && <Message>{notice}</Message>}
            <Button disabled={!user.verified || busy}>{t("Submit for approval", "ដាក់ស្នើសុំការអនុម័ត")}</Button>
          </form>
        </details>
      </>}
  </div>;
}
