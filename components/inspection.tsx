"use client";

import { useRef, useState, type FormEvent } from "react";
import { api, json, localDate, type Booking, type Inspection } from "@/lib/api";
import { errorText, Message } from "./feedback";
import { Status, usePreferences } from "./preferences";
import { Button } from "./ui/button";

export function Evidence({ record }: { record: Inspection }) {
  const { t, locale } = usePreferences();
  const { evidence } = record;
  return <div className="stack">
    <div className="row"><Status value={record.acknowledgment} />{record.resolution && <Status value="resolved" />}</div>
    <dl className="amounts">
      <div><dt>{t("Vehicle registration", "លេខសម្គាល់យានជំនិះ")}</dt><dd>{evidence.registration}</dd></div>
      <div><dt>{t("Fuel", "ប្រេងឥន្ធនៈ")}</dt><dd>{evidence.fuel_percent}%</dd></div>
      <div><dt>{t("Odometer", "ចម្ងាយសរុប")}</dt><dd>{evidence.odometer_km} km</dd></div>
      <div><dt>{t("Accessories", "គ្រឿងបន្ថែម")}</dt><dd>{evidence.accessories || "—"}</dd></div>
      <div><dt>{t("Recorded", "ពេលកត់ត្រា")}</dt><dd>{localDate(record.saved_at, locale)}</dd></div>
    </dl>
    <p><strong>{t("Condition", "ស្ថានភាព")}</strong> · {evidence.condition}</p>
    {record.resolution && <p><strong>{t("Resolution", "ដំណោះស្រាយ")}</strong> · {record.resolution}</p>}
    {!!evidence.photos.length && <div className="evidence">{evidence.photos.map((photo, index) => <a
      key={photo} href={`/api/media/files/${photo}/view`} target="_blank" rel="noreferrer"
      aria-label={`${t("Open inspection photo", "បើករូបថតត្រួតពិនិត្យ")} ${index + 1}`}>
      <img src={`/api/media/files/${photo}/view`} alt={`${t("Inspection photo", "រូបថតត្រួតពិនិត្យ")} ${index + 1}`} /></a>)}</div>}
  </div>;
}

export function InspectionForm({ booking, stage, onSave }: { booking: Booking; stage: "pickup" | "return"; onSave: () => void }) {
  const { t } = usePreferences();
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const uploads = useRef(new Map<string, string>());
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const files = data.getAll("photos").filter((item): item is File => item instanceof File && item.size > 0);
    setIssue("");
    if (files.length > 8) { setIssue(t("Choose at most eight photos.", "ជ្រើសរូបថតមិនលើសប្រាំបី។")); return; }
    setBusy(true);
    try {
      const photos: string[] = [];
      for (const file of files) {
        const key = [file.name, file.type, file.size, file.lastModified].join(":");
        let id = uploads.current.get(key);
        if (!id) {
          const result = await api<{ id: string }>(`media/shops/${booking.tenant_id}/${stage}/${booking.id}`, {
            method: "POST", body: file, headers: { "Content-Type": file.type },
          });
          id = result.id;
          uploads.current.set(key, id);
        }
        if (!photos.includes(id)) photos.push(id);
      }
      await api(`booking/bookings/${booking.id}/inspections/${stage}`, json({
        registration: data.get("registration"), fuel_percent: Number(data.get("fuel")),
        odometer_km: Number(data.get("odometer")), accessories: data.get("accessories"),
        condition: data.get("condition"), photos,
      }));
      onSave();
    } catch (error) { setIssue(errorText(error)); } finally { setBusy(false); }
  }
  return <section className="card panel"><h2>{stage === "pickup" ? t("Pickup inspection", "ត្រួតពិនិត្យពេលទទួល") : t("Return inspection", "ត្រួតពិនិត្យពេលប្រគល់")}</h2>
    <form className="form-stack" onSubmit={submit} key={stage}>
      <label>{t("Vehicle registration", "លេខសម្គាល់យានជំនិះ")}<input name="registration" defaultValue={booking.snapshot.registration} required maxLength={40} /></label>
      <div className="field-grid">
        <label>{t("Fuel (%)", "ប្រេងឥន្ធនៈ (%)")}<input name="fuel" type="number" min={0} max={100} required /></label>
        <label>{t("Odometer (km)", "ចម្ងាយសរុប (km)")}<input name="odometer" type="number" min={0} max={2_000_000} required /></label>
      </div>
      <label>{t("Accessories", "គ្រឿងបន្ថែម")}<input name="accessories" maxLength={500} /></label>
      <label>{t("Condition notes", "កំណត់សម្គាល់ស្ថានភាព")}<textarea name="condition" required maxLength={2000} /></label>
      <label>{t("Evidence photos", "រូបថតភស្តុតាង")}<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple />
        <small className="muted">{t("Up to eight JPEG, PNG or WebP photos, 5 MB each.", "រហូតដល់ ៨ រូបជា JPEG, PNG ឬ WebP ទំហំ ៥ MB ក្នុងមួយរូប។")}</small></label>
      {issue && <Message error>{issue}</Message>}
      <Button disabled={busy}>{stage === "pickup" ? t("Record pickup", "កត់ត្រាការទទួល") : t("Record return", "កត់ត្រាការប្រគល់")}</Button>
    </form>
  </section>;
}
