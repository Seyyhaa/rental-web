"use client";

import { useRef, useState, type FormEvent } from "react";
import { api, cambodiaInstant, dayInCambodia, json, type Listing, type Member } from "@/lib/api";
import { uploadInit } from "@/lib/image";
import { useResource } from "@/lib/use-resource";
import { errorText, Message } from "./feedback";
import { usePreferences } from "./preferences";
import { Button } from "./ui/button";

export function WalkIn({ member, done }: { member: Member; done: () => void }) {
  const { t } = usePreferences();
  const fleet = useResource<(Listing & { published: boolean })[]>(`fleet/shops/${member.tenant_id}/bikes`);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  const request = useRef<{body: string; key: string} | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setIssue(""); setNotice(""); setBusy(true);
    try {
      const body = {
        bike_id: data.get("bike"), renter_email: data.get("renter"), payment_method: "cash",
        start: cambodiaInstant(String(data.get("start"))), end: cambodiaInstant(String(data.get("end"))),
      };
      const serialized = JSON.stringify(body);
      if (request.current?.body !== serialized) request.current = { body: serialized, key: crypto.randomUUID() };
      await api("booking/bookings", json(body, "POST", { "Idempotency-Key": request.current.key }));
      request.current = null;
      setNotice(t("Walk-in booking recorded.", "បានកត់ត្រាការកក់ផ្ទាល់។"));
      form.reset();
      done();
    } catch (error) { setIssue(errorText(error)); } finally { setBusy(false); }
  }
  return <details className="card panel"><summary className="text-link">{t("Create walk-in booking", "បង្កើតការកក់ផ្ទាល់")}</summary>
    <form className="form-stack mt-3" onSubmit={submit}>
      <label>{t("Bike", "យានជំនិះ")}<select name="bike" required>
        <option value="">{t("Choose a published bike", "ជ្រើសយានដែលបានបង្ហោះ")}</option>
        {fleet.data?.filter(bike => bike.published).map(bike => <option key={bike.id} value={bike.id}>{bike.name}</option>)}
      </select></label>
      <label>{t("Verified renter email", "អ៊ីមែលដែលបានផ្ទៀងផ្ទាត់របស់អ្នកជួល")}<input name="renter" type="email" required /></label>
      <div className="field-grid">
        <label>{t("Pickup (Cambodia time)", "ទទួល (ម៉ោងកម្ពុជា)")}<input type="datetime-local" name="start" defaultValue={dayInCambodia(1) + "T09:00"} required /></label>
        <label>{t("Return (Cambodia time)", "ប្រគល់ (ម៉ោងកម្ពុជា)")}<input type="datetime-local" name="end" defaultValue={dayInCambodia(2) + "T09:00"} required /></label>
      </div>
      {(issue || fleet.error) && <Message error>{issue || errorText(fleet.error)}</Message>}
      {notice && <Message>{notice}</Message>}
      <Button disabled={busy}>{t("Book with cash at pickup", "កក់ដោយបង់សាច់ប្រាក់ពេលទទួល")}</Button>
    </form>
  </details>;
}

export function ShopSettings({ member }: { member: Member }) {
  const { t } = usePreferences();
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  const logo = useResource<{ id: string | null }>(`media/shops/${member.tenant_id}/logo`);
  const merchantPath = `payments/shops/${member.tenant_id}/merchant-link`;
  const merchant = useResource<{ url: string; settlement_currency: "booking" | "KHR" }>(merchantPath);

  async function submit(e: FormEvent<HTMLFormElement>, action: (data: FormData) => Promise<unknown>, message: string) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true); setIssue(""); setNotice("");
    try { await action(new FormData(form)); form.reset(); setNotice(message); } catch (error) {
      setIssue(errorText(error));
    } finally { setBusy(false); }
  }

  return <div className="stack">
    {issue && <Message error>{issue}</Message>}{notice && <Message>{notice}</Message>}
    <section className="card panel"><h2>{t("Invite staff", "អញ្ជើញបុគ្គលិក")}</h2>
      <form className="form-stack" onSubmit={e => void submit(e, data => api(
        `identity/shops/${member.tenant_id}/invite`, json(Object.fromEntries(data))
      ), t("Invitation request saved.", "បានរក្សាទុកសំណើអញ្ជើញ។"))}>
        <label>{t("Staff email", "អ៊ីមែលបុគ្គលិក")}<input name="email" type="email" required /></label>
        <label>{t("Role", "តួនាទី")}<select name="role"><option value="staff">{t("Operations", "ប្រតិបត្តិការ")}</option>
          <option value="finance">{t("Finance", "ហិរញ្ញវត្ថុ")}</option></select></label>
        <Button disabled={busy}>{t("Send invitation", "ផ្ញើការអញ្ជើញ")}</Button>
      </form>
    </section>
    <section className="card panel"><h2>{t("ABA Merchant Link", "តំណពាណិជ្ជករ ABA")}</h2>
      <p className="muted mb-3">{t("The shop must check receipts manually for payments through this link.", "ហាងត្រូវត្រួតពិនិត្យបង្កាន់ដៃដោយដៃសម្រាប់ការទូទាត់តាមតំណនេះ។")}</p>
      {merchant.error && <Message error>{errorText(merchant.error)}</Message>}
      {merchant.data && <form key={JSON.stringify(merchant.data)} className="form-stack" onSubmit={e => void submit(e, async data => {
        await api(merchantPath, json(Object.fromEntries(data), "PUT"));
        merchant.reload();
      }, t("Merchant link saved.", "បានរក្សាទុកតំណទូទាត់។"))}>
        <label>{t("Merchant checkout URL", "តំណទូទាត់របស់ហាង")}<input name="url" type="url" required maxLength={400} defaultValue={merchant.data.url} /></label>
        <label>{t("ABA payment currency", "រូបិយប័ណ្ណទូទាត់ ABA")}<select name="settlement_currency" defaultValue={merchant.data.settlement_currency}>
          <option value="booking">{t("Booking currency", "រូបិយប័ណ្ណកក់")}</option>
          <option value="KHR">{t("Cambodian riel (KHR)", "ប្រាក់រៀល (KHR)")}</option>
        </select></label>
        <Button disabled={busy}>{t("Save merchant link", "រក្សាទុកតំណទូទាត់")}</Button>
      </form>}
    </section>
    <section className="card panel"><h2>{t("Shop logo", "និមិត្តសញ្ញាហាង")}</h2>
      {logo.data?.id ? <div className="evidence"><img src={`/api/media/files/${logo.data.id}/view`} alt={member.name} /></div>
        : logo.data && <form className="form-stack" onSubmit={e => void submit(e, async data => {
          const file = data.get("logo");
          if (!(file instanceof File)) return;
          await api(`media/shops/${member.tenant_id}/logo/${member.tenant_id}`, await uploadInit(file, 2 * 1024 * 1024));
          logo.reload();
        }, t("Logo uploaded.", "បានផ្ទុកនិមិត្តសញ្ញា។"))}>
          <label>{t("Choose a logo (up to 2 MB)", "ជ្រើសនិមិត្តសញ្ញា (រហូតដល់ ២ MB)")}<input type="file" name="logo" accept="image/jpeg,image/png,image/webp" required /></label>
          <Button disabled={busy}>{t("Upload logo", "ផ្ទុកនិមិត្តសញ្ញា")}</Button>
        </form>}
      {logo.error && <Message error>{errorText(logo.error)}</Message>}
    </section>
  </div>;
}
