"use client";

import { useState, type FormEvent } from "react";
import { api, json, money, localDate, type Attempt, type Balance, type Booking } from "@/lib/api";
import { errorText, Message } from "./feedback";
import { Status, usePreferences } from "./preferences";
import { Button } from "./ui/button";

export function PaymentPanel({ item, balance, renter, operational, finance, refresh }: {
  item: Booking; balance: Balance; renter: boolean; operational: boolean; finance: boolean; refresh: () => void;
}) {
  const { t, locale } = usePreferences();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [entry, setEntry] = useState("cash");
  const endpoint = `payments/bookings/${item.id}`;
  const active = ["confirmed", "picked_up", "returned"].includes(item.status);
  const adjust = entry === "refund" || entry === "correction";
  const manual = entry === "manual";
  const assessment = entry === "assessment";
  const showForm = (operational && active) || (finance && (balance.receipts.length > 0 || balance.attempt?.method === "merchant_link"));
  const amount = (value: number) => money(value, balance.currency, locale);

  async function run(action: () => Promise<void>) {
    setError(""); setSuccess(""); setBusy(true);
    try { await action(); refresh(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const data = {
      amount_minor: Math.round(Number(fields.get("amount")) * (balance.currency === "USD" ? 100 : 1)),
      currency: balance.currency, category: assessment ? "damage" : fields.get("category"), receipt: fields.get("receipt"),
      note: fields.get("note") || "",
    };
    const original = fields.get("original") || undefined;
    void run(async () => {
      const path = adjust ? "adjustments" : manual ? "manual" : assessment ? "damage-assessments" : "cash";
      await api(`${endpoint}/${path}`, json(adjust ? { ...data, kind: entry, original_id: original } : data));
      form.reset();
      setSuccess(t("Payment record saved.", "បានរក្សាទុកកំណត់ត្រាទូទាត់។"));
    });
  }

  return <section className="card panel stack">
    <div className="panel-head"><h2>{t("Payments", "ការទូទាត់")}</h2>{balance.attempt && <Status value={balance.attempt.state} />}</div>
    <dl className="amounts">
      <div><dt>{t("Rental due", "ថ្លៃជួលនៅសល់")}</dt><dd>{amount(balance.rental_due_minor)}</dd></div>
      <div><dt>{t("Rental paid", "ថ្លៃជួលបានបង់")}</dt><dd>{amount(balance.rental_paid_minor)}</dd></div>
      <div><dt>{t("Security deposit required", "ប្រាក់កក់ដែលត្រូវការ")}</dt><dd>{amount(balance.deposit_required_minor)}</dd></div>
      <div><dt>{t("Security deposit held", "ប្រាក់កក់ដែលកំពុងកាន់")}</dt><dd>{amount(balance.deposit_held_minor)}</dd></div>
      {!!balance.damage_collected_minor && <div><dt>{t("Damage charges collected", "ថ្លៃខូចខាតដែលបានបង់")}</dt><dd>{amount(balance.damage_collected_minor)}</dd></div>}
      {!!balance.damage_due_minor && <div><dt>{t("Damage charges due", "ថ្លៃខូចខាតនៅសល់")}</dt><dd>{amount(balance.damage_due_minor)}</dd></div>}
    </dl>
    {item.payment_method === "cash" && <p className="muted">{t("Cash at pickup", "សាច់ប្រាក់ពេលទទួល")}</p>}
    {item.payment_method === "merchant_link" && <p className="muted">{t("The shop verifies merchant-link payments manually.", "ហាងផ្ទៀងផ្ទាត់ការទូទាត់តាមតំណដោយដៃ។")}</p>}
    {error && <Message error>{error}</Message>}{success && <Message>{success}</Message>}
    {renter && item.status === "pending" && <div className="row">
      {balance.attempt?.checkout_url ? <a className="button button-primary" href={balance.attempt.checkout_url}>{t("Open checkout", "បើកការទូទាត់")}</a>
        : !balance.attempt && <Button disabled={busy} onClick={() => void run(async () => {
          const attempt = await api<Attempt>(`${endpoint}/checkout`, json({}));
          if (attempt.checkout_url) window.location.assign(attempt.checkout_url);
        })}>{t("Start online checkout", "ចាប់ផ្តើមទូទាត់តាមអ៊ីនធឺណិត")}</Button>}
      <Button variant="outline" onClick={refresh}>{t("Refresh payment status", "ធ្វើបច្ចុប្បន្នភាពស្ថានភាពទូទាត់")}</Button>
    </div>}
    {!!balance.damage_assessments?.length && <details><summary className="text-link">{t("Damage assessments", "ការវាយតម្លៃការខូចខាត")}</summary>
      <ul className="stack mt-3">{balance.damage_assessments.map(record => <li key={record.id} className="card record">
        <strong>{record.receipt} · {amount(record.amount_minor)}</strong><p>{record.note}</p>
      </li>)}</ul>
    </details>}
    {!!balance.receipts.length && <details><summary className="text-link">{t("Receipt history", "ប្រវត្តិបង្កាន់ដៃ")}</summary>
      <ul className="stack mt-3">{balance.receipts.map(record => <li key={record.id} className="card record">
        <strong>{record.receipt} · {amount(record.amount_minor)}</strong><span className="muted">{localDate(record.recorded_at, locale)} · {record.method}</span>{record.note && <p>{record.note}</p>}
      </li>)}</ul>
    </details>}
    {showForm && <details>
      <summary className="text-link">{t("Record a payment or adjustment", "កត់ត្រាការទូទាត់ ឬការកែតម្រូវ")}</summary>
      <form className="form-stack mt-3" onSubmit={save}>
        <label>{t("Record type", "ប្រភេទកំណត់ត្រា")}<select value={entry} onChange={e => setEntry(e.target.value)}>
          <option value="cash">{t("Cash receipt", "បង្កាន់ដៃសាច់ប្រាក់")}</option>
          {finance && <><option value="refund">{t("Refund record", "កំណត់ត្រាប្រាក់សងវិញ")}</option><option value="correction">{t("Reverse cash receipt", "កែតម្រូវបង្កាន់ដៃសាច់ប្រាក់")}</option>
            {item.status === "returned" && <option value="assessment">{t("Assess damage charge", "វាយតម្លៃថ្លៃខូចខាត")}</option>}
            {balance.attempt?.method === "merchant_link" && <option value="manual">{t("Manually verify merchant link", "ផ្ទៀងផ្ទាត់តំណទូទាត់ដោយដៃ")}</option>}</>}
        </select></label>
        <div className="field-grid">
          {!assessment && <label>{t("Category", "ប្រភេទ")}<select name="category" key={entry}>
            <option value="rental">{t("Rental", "ថ្លៃជួល")}</option>
            {!manual && <><option value="deposit">{t("Security deposit", "ប្រាក់កក់")}</option><option value="damage">{t("Damage", "ថ្លៃខូចខាត")}</option></>}
          </select></label>}
          <label>{t("Amount", "ចំនួនទឹកប្រាក់")} ({balance.currency})<input name="amount" type="number" min={balance.currency === "USD" ? ".01" : "1"} step={balance.currency === "USD" ? ".01" : "1"} required /></label>
        </div>
        <label>{t("Receipt reference", "លេខយោងបង្កាន់ដៃ")}<input name="receipt" required minLength={3} maxLength={100} /></label>
        {entry === "correction" && <label>{t("Original cash receipt", "បង្កាន់ដៃសាច់ប្រាក់ដើម")}<select name="original" required>
          <option value="">{t("Choose a receipt", "ជ្រើសបង្កាន់ដៃ")}</option>
          {balance.receipts.filter(record => record.method === "cash" && record.amount_minor > 0).map(record => <option key={record.id} value={record.id}>{record.receipt} · {amount(record.amount_minor)}</option>)}
        </select></label>}
        <label>{t("Notes", "កំណត់សម្គាល់")}<textarea name="note" maxLength={1000} required={adjust || manual || assessment} /></label>
        <Button disabled={busy}>{t("Save payment record", "រក្សាទុកការទូទាត់")}</Button>
      </form>
    </details>}
  </section>;
}
