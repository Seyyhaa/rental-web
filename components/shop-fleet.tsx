"use client";

import { useState, type FormEvent } from "react";
import { api, cambodiaInstant, json, localDate, money, type Member, type Place } from "@/lib/api";
import { useResource } from "@/lib/use-resource";
import { errorText, Loading, Message } from "./feedback";
import { useKind, usePreferences } from "./preferences";
import { Button } from "./ui/button";

type Branch = {id: string; name: string; address: string; place_code: string};
type Unit = { id: string; branch_id: string; name: string; registration: string; kind: string; daily_minor: number;
  deposit_minor: number; currency: string; terms: string; published: boolean; images: string[] };
type Block = { id: string; start_at: string; end_at: string; reason: string };
type Done = () => void;

function Changes({ children }: { children: (run: (action: () => Promise<void>) => void, busy: boolean) => React.ReactNode }) {
  const { t } = usePreferences();
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  async function run(action: () => Promise<void>) {
    setIssue(""); setNotice(""); setBusy(true);
    try { await action(); setNotice(t("Changes saved.", "បានរក្សាទុកការផ្លាស់ប្តូរ។")); } catch (e) { setIssue(errorText(e)); } finally { setBusy(false); }
  }
  return <div className="stack">{children(run, busy)}{issue && <Message error>{issue}</Message>}{notice && <Message>{notice}</Message>}</div>;
}

function BranchForm({ base, reload, branch }: { base: string; reload: Done; branch?: Branch }) {
  const { t, locale } = usePreferences();
  const [query, setQuery] = useState(branch?.place_code ?? "");
  const places = useResource<Place[]>(`fleet/places?q=${encodeURIComponent(query)}`);
  return <details className={branch ? undefined : "card panel"}><summary className="text-link">{branch ? t("Edit branch", "កែប្រែសាខា") : t("Add branch", "បន្ថែមសាខា")}</summary>
    <div className="mt-3"><Changes>{(run, busy) => <form className="form-stack" onSubmit={e => {
      e.preventDefault();
      const form = e.currentTarget;
      const fields = Object.fromEntries(new FormData(form));
      run(async () => {
        await api(`${base}/branches${branch ? "/" + branch.id : ""}`, json(fields, branch ? "PUT" : "POST"));
        if (!branch) { form.reset(); setQuery(""); }
        reload();
      });
    }}>
      <label>{t("Branch name", "ឈ្មោះសាខា")}<input name="name" required minLength={2} maxLength={100} defaultValue={branch?.name} /></label>
      <label>{t("Search administrative locations", "ស្វែងរកទីតាំងរដ្ឋបាល")}<input value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>{t("Location", "ទីតាំង")}<select name="place_code" defaultValue={branch?.place_code ?? ""} required><option value="">{t("Choose a location", "ជ្រើសទីតាំង")}</option>
        {branch && !places.data?.some(place => place.code === branch.place_code) && <option value={branch.place_code}>{branch.place_code}</option>}
        {places.data?.map(place => <option key={place.code} value={place.code}>{locale === "km" ? place.name_km : place.name_en} ({place.code}){place.fixture ? ` · ${t("demo", "សាកល្បង")}` : ""}</option>)}
      </select></label>
      <label>{t("Pickup address", "អាសយដ្ឋានទទួល")}<input name="address" required minLength={3} maxLength={240} defaultValue={branch?.address} /></label>
      <Button disabled={busy}>{t("Save branch", "រក្សាទុកសាខា")}</Button>
    </form>}</Changes></div>
  </details>;
}

function UnitForm({ base, branches, unit, done }: { base: string; branches: Branch[]; unit?: Unit; done: Done }) {
  const { t } = usePreferences();
  const kind = useKind();
  const [currency, setCurrency] = useState(unit?.currency ?? "USD");
  const fraction = currency === "USD" ? 100 : 1;
  const oldFraction = unit?.currency === "USD" ? 100 : 1;
  return <Changes>{(run, busy) => <form className="form-stack" onSubmit={(e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const payload = {
      name: fields.get("name"), branch_id: fields.get("branch"), registration: fields.get("registration"),
      kind: fields.get("kind"), daily_minor: Math.round(Number(fields.get("daily")) * fraction),
      deposit_minor: Math.round(Number(fields.get("deposit")) * fraction), currency, terms: fields.get("terms"),
      published: Boolean(fields.get("published")), images: unit?.images ?? [],
    };
    run(async () => {
      await api(`${base}/bikes${unit ? "/" + unit.id : ""}`, json(payload, unit ? "PUT" : "POST"));
      if (!unit) form.reset();
      done();
    });
  }}>
    <div className="field-grid">
      <label>{t("Vehicle name", "ឈ្មោះយានជំនិះ")}<input name="name" required minLength={2} maxLength={100} defaultValue={unit?.name} /></label>
      <label>{t("Registration or asset tag", "លេខចុះបញ្ជី ឬស្លាកទ្រព្យសកម្ម")}<input name="registration" required maxLength={40} defaultValue={unit?.registration} /></label>
      <label>{t("Branch", "សាខា")}<select name="branch" defaultValue={unit?.branch_id ?? ""} required><option value="">{t("Choose branch", "ជ្រើសសាខា")}</option>
        {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <label>{t("Vehicle type", "ប្រភេទយានជំនិះ")}<select name="kind" defaultValue={unit?.kind ?? "scooter"}>
        {["scooter", "motorbike", "bicycle"].map(k => <option key={k} value={k}>{kind(k)}</option>)}</select></label>
      <label>{t("Currency", "រូបិយប័ណ្ណ")}<select value={currency} onChange={e => setCurrency(e.target.value)}><option>USD</option><option>KHR</option></select></label>
      <label>{t("Daily rate", "តម្លៃក្នុងមួយថ្ងៃ")}<input name="daily" type="number" step={1 / fraction} min={1 / fraction} defaultValue={unit ? unit.daily_minor / oldFraction : undefined} required /></label>
      <label>{t("Security deposit", "ប្រាក់កក់")}<input name="deposit" type="number" step={1 / fraction} min="0" defaultValue={unit ? unit.deposit_minor / oldFraction : 0} required /></label>
    </div>
    <label>{t("Rental terms", "លក្ខខណ្ឌជួល")}<textarea name="terms" required minLength={5} maxLength={2000} defaultValue={unit?.terms} /></label>
    <label className="checkbox"><input name="published" type="checkbox" defaultChecked={unit?.published} />{t("Published in the marketplace", "បង្ហោះក្នុងទីផ្សារ")}</label>
    <Button disabled={busy}>{t("Save bike", "រក្សាទុកយានជំនិះ")}</Button>
  </form>}</Changes>;
}

function Maintenance({ base, unit }: { base: string; unit: Unit }) {
  const { t, locale } = usePreferences();
  const endpoint = `${base}/bikes/${unit.id}/maintenance`;
  const existing = useResource<Block[]>(endpoint);
  return <details><summary className="text-link">{t("Maintenance blocks", "រយៈពេលថែទាំ")}</summary>
    <div className="mt-3"><Changes>{(run, busy) => <>
      {existing.pending && <Loading />}{existing.error && <Message error>{errorText(existing.error)}</Message>}
      {existing.data?.map(block => <div className="row" key={block.id}><span>{localDate(block.start_at, locale)} – {localDate(block.end_at, locale)} · {block.reason}</span>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => { await api(`${endpoint}/${block.id}`, { method: "DELETE" }); existing.reload(); })}>{t("Remove block", "ដកពេលថែទាំ")}</Button></div>)}
      <form className="form-stack" onSubmit={e => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        run(async () => {
          await api(endpoint, json({ start: cambodiaInstant(String(data.get("start"))), end: cambodiaInstant(String(data.get("end"))), reason: data.get("reason"), key: crypto.randomUUID() }));
          form.reset(); existing.reload();
        });
      }}>
        <div className="field-grid">
          <label>{t("Starts in Cambodia time", "ចាប់ផ្តើមតាមម៉ោងកម្ពុជា")}<input type="datetime-local" name="start" required /></label>
          <label>{t("Ends in Cambodia time", "បញ្ចប់តាមម៉ោងកម្ពុជា")}<input type="datetime-local" name="end" required /></label>
        </div>
        <label>{t("Reason", "មូលហេតុ")}<input name="reason" required minLength={3} maxLength={300} /></label>
        <Button disabled={busy}>{t("Block dates", "រក្សាទុកកាលបរិច្ឆេទថែទាំ")}</Button>
      </form>
    </>}</Changes></div>
  </details>;
}

function ListingPhotos({ base, member, unit, done }: { base: string; member: Member; unit: Unit; done: Done }) {
  const { t } = usePreferences();
  return <details><summary className="text-link">{t("Listing photos", "រូបថតយានជំនិះ")}</summary>
    <div className="mt-3"><Changes>{(run, busy) => <>
      <div className="evidence">{unit.images.map(photo => <img key={photo} src={`/api/media/files/${photo}/view`} alt={unit.name} />)}</div>
      {unit.images.length < 6 && <form className="form-stack" onSubmit={e => {
        e.preventDefault();
        const form = e.currentTarget;
        const file = new FormData(form).get("photo");
        if (!(file instanceof File)) return;
        run(async () => {
          const result = await api<{ id: string }>(`media/shops/${member.tenant_id}/listing/${unit.id}`, {
            method: "POST", body: file, headers: { "Content-Type": file.type },
          });
          await api(`${base}/bikes/${unit.id}`, json({ ...unit, images: [...unit.images, result.id] }, "PUT"));
          form.reset(); done();
        });
      }}>
        <label>{t("Add listing photo", "បន្ថែមរូបថតយានជំនិះ")}<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required /></label>
        <Button disabled={busy}>{t("Upload photo", "ផ្ទុករូបថតឡើង")}</Button>
      </form>}
    </>}</Changes></div>
  </details>;
}

export function ShopFleet({ member }: { member: Member }) {
  const { t, locale } = usePreferences();
  const kind = useKind();
  const base = `fleet/shops/${member.tenant_id}`;
  const branches = useResource<Branch[]>(base + "/branches");
  const bikes = useResource<Unit[]>(base + "/bikes");
  const owner = member.role === "owner";
  return <div className="stack">
    {owner && <BranchForm base={base} reload={branches.reload} />}
    {branches.data && !!branches.data.length && <div className="row">{branches.data.map(branch => <div key={branch.id} className="card record"><strong>{branch.name}</strong><span className="muted">{branch.address}</span>{owner && <BranchForm base={base} branch={branch} reload={branches.reload} />}</div>)}</div>}
    {owner && branches.data && !!branches.data.length && <details className="card panel"><summary className="text-link">{t("Add bike", "បន្ថែមយានជំនិះ")}</summary>
      <div className="mt-3"><UnitForm base={base} branches={branches.data} done={bikes.reload} /></div></details>}
    {branches.pending || bikes.pending ? <Loading /> : null}
    {(branches.error || bikes.error) && <Message error>{errorText(branches.error || bikes.error)}</Message>}
    {bikes.data?.length === 0 && <Message>{t("No bikes in this shop yet.", "ហាងនេះមិនទាន់មានយានជំនិះទេ។")}</Message>}
    {bikes.data?.map(unit => <article className="card panel stack" key={unit.id}>
      <div className="panel-head"><h2>{unit.name}</h2><span className="status">{unit.published ? t("Published", "បានបង្ហោះ") : t("Draft", "សេចក្តីព្រាង")}</span></div>
      <p className="muted">{kind(unit.kind)} · {unit.registration} · {money(unit.daily_minor, unit.currency, locale)} {t("per day", "ក្នុងមួយថ្ងៃ")}</p>
      {owner && branches.data && <details><summary className="text-link">{t("Edit bike and rates", "កែប្រែយានជំនិះ និងតម្លៃ")}</summary>
        <div className="mt-3"><UnitForm base={base} branches={branches.data} unit={unit} done={bikes.reload} /></div></details>}
      {owner && <ListingPhotos base={base} member={member} unit={unit} done={bikes.reload} />}
      <Maintenance base={base} unit={unit} />
    </article>)}
  </div>;
}
