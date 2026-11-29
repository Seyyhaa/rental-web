"use client";

import Link from "next/link";
import { useState } from "react";
import { api, json, money, type User } from "@/lib/api";
import { useResource } from "@/lib/use-resource";
import { errorText, Loading, Message, SignInRequired } from "./feedback";
import { Status, usePreferences } from "./preferences";
import { Button } from "./ui/button";

type Shop = { id: string; name: string; status: string };
type Dispute = { booking_id: string; stage: string; resolution: string | null; tenant_id: string };
type Reconciliation = { reference: string; booking_id: string; state: string; amount_minor: number; currency: string; resolution: string | null };

function PlatformOperations() {
  const { t, locale } = usePreferences();
  const shops = useResource<Shop[]>("identity/admin/shops");
  const disputes = useResource<Dispute[]>("booking/admin/disputes");
  const payments = useResource<Reconciliation[]>("payments/admin/reconciliation");
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>) {
    setIssue(""); setNotice(""); setBusy(true);
    try { await action(); setNotice(t("Decision recorded.", "បានកត់ត្រាការសម្រេចចិត្ត។")); }
    catch (error) { setIssue(errorText(error)); } finally { setBusy(false); }
  }
  const problem = issue || shops.error || disputes.error || payments.error;
  return <div className="stack">
    {Boolean(problem) && <Message error>{typeof problem === "string" ? problem : errorText(problem)}</Message>}
    {notice && <Message>{notice}</Message>}
    <section className="card panel stack"><h2>{t("Shop approvals", "ការអនុម័តហាង")}</h2>
      {shops.pending ? <Loading /> : shops.data?.length === 0 ? <Message>{t("No shop applications.", "គ្មានពាក្យសុំហាង។")}</Message> : shops.data?.map(shop =>
        <article className="card record" key={shop.id}><div className="panel-head"><h3>{shop.name}</h3><Status value={shop.status} /></div>
          <div className="row">{(["approved", "rejected"] as const).filter(status => status !== shop.status).map(status =>
            <Button key={status} variant={status === "approved" ? "outline" : "danger"} disabled={busy}
              onClick={() => void run(async () => { await api(`identity/admin/shops/${shop.id}`, json({ status }, "PUT")); shops.reload(); })}>
              {status === "approved" ? t("Approve", "អនុម័ត") : t("Reject", "បដិសេធ")}</Button>)}</div>
        </article>)}
    </section>
    <section className="card panel stack"><h2>{t("Inspection disputes", "វិវាទការត្រួតពិនិត្យ")}</h2>
      {disputes.pending ? <Loading /> : disputes.data?.length === 0 ? <Message>{t("No disputes to review.", "គ្មានវិវាទត្រូវពិនិត្យ។")}</Message> : disputes.data?.map(dispute =>
        <article className="card record" key={`${dispute.booking_id}-${dispute.stage}`}>
          <div className="panel-head"><Link className="text-link" href={`/rentals/${dispute.booking_id}`}>{t("View evidence", "មើលភស្តុតាង")} · {dispute.booking_id.slice(0, 8).toUpperCase()}</Link>
          <Status value={dispute.resolution ? "resolved" : "disputed"} /></div>
          <p>{dispute.stage === "return" ? t("Return inspection", "ត្រួតពិនិត្យពេលប្រគល់") : t("Pickup inspection", "ត្រួតពិនិត្យពេលទទួល")}</p>
          {dispute.resolution ? <p>{dispute.resolution}</p> : <form className="form-stack" onSubmit={e => {
            e.preventDefault();
            const note = new FormData(e.currentTarget).get("note");
            void run(async () => { await api(`booking/admin/disputes/${dispute.booking_id}/${dispute.stage}`, json({ note }, "PUT")); disputes.reload(); });
          }}>
          <label>{t("Resolution note", "កំណត់សម្គាល់ដំណោះស្រាយ")}<textarea name="note" required minLength={3} maxLength={2000} /></label>
          <Button disabled={busy}>{t("Record resolution", "កត់ត្រាដំណោះស្រាយ")}</Button></form>}
        </article>)}
    </section>
    <section className="card panel stack"><h2>{t("Payment reconciliation", "ការផ្ទៀងផ្ទាត់ការទូទាត់")}</h2>
      {payments.pending ? <Loading /> : payments.data?.length === 0 ? <Message>{t("No payments awaiting review.", "គ្មានការទូទាត់រង់ចាំការពិនិត្យ។")}</Message> : payments.data?.map(payment =>
        <article className="card record" key={payment.reference}><div className="panel-head">
          <Link className="text-link" href={`/rentals/${payment.booking_id}`}>{payment.reference.slice(0, 8).toUpperCase()} · {money(payment.amount_minor, payment.currency, locale)}</Link>
          <Status value={payment.state} /></div>
          {payment.resolution && <p>{payment.resolution}</p>}
          {payment.state === "reconciliation" && <form className="form-stack mt-2" onSubmit={e => {
            e.preventDefault();
            const note = new FormData(e.currentTarget).get("note");
            void run(async () => {
              await api(`payments/admin/reconciliation/${payment.reference}`, json({ note }, "PUT"));
              payments.reload();
            });
          }}>
            <label>{t("Reconciliation decision", "សេចក្តីសម្រេចការផ្ទៀងផ្ទាត់")}<textarea name="note" required minLength={3} maxLength={2000} /></label>
            <Button disabled={busy}>{t("Record decision", "កត់ត្រាការសម្រេច")}</Button>
          </form>}
        </article>)}
    </section>
  </div>;
}

export function PlatformDashboard() {
  const { t } = usePreferences();
  const account = useResource<User>("identity/me");
  return <div className="container page stack">
    <div className="page-title"><h1>{t("Platform dashboard", "ផ្ទាំងគ្រប់គ្រងវេទិកា")}</h1><p>{t("Review shops, disputes and payment exceptions.", "ពិនិត្យហាង វិវាទ និងបញ្ហាការទូទាត់។")}</p></div>
    {account.unauthorized ? <SignInRequired next="/platform" /> : account.error ? <Message error>{errorText(account.error)}</Message> : account.pending ? <Loading />
      : !account.data?.is_admin ? <Message error>{t("Platform administrator access is required.", "ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រងវេទិកា។")}</Message> : <PlatformOperations />}
  </div>;
}
