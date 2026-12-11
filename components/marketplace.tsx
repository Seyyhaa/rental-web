"use client";

import { Bike, CalendarDays, ChevronRight, MapPin, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, cambodiaInstant, money, type Listing, type Place } from "@/lib/api";
import { errorText, Loading, Message } from "./feedback";
import { ListingImage } from "./listing-image";
import { useKind, usePreferences } from "./preferences";
import { Button } from "./ui/button";

export function Marketplace() {
  const { t, locale, mode } = usePreferences();
  const label = useKind();
  const [category, setCategory] = useState("");
  const [destination, setDestination] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [issue, setIssue] = useState("");
  const [inputIssue, setInputIssue] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => api<Place[]>(`fleet/places?q=${encodeURIComponent(destination)}`, { signal: ctrl.signal }).then(setPlaces).catch(() => {}), 200);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [destination]);
  useEffect(() => {
    const ctrl = new AbortController();
    api<Listing[]>(`fleet/listings?${query}`, { signal: ctrl.signal }).then(data => {
      if (!ctrl.signal.aborted) { setListings(data); setIssue(""); }
    }).catch(error => { if (!ctrl.signal.aborted) setIssue(errorText(error)); });
    return () => ctrl.abort();
  }, [query, refresh]);

  function search(nextCategory: string, e?: FormEvent) {
    e?.preventDefault();
    if (Boolean(start) !== Boolean(end) || start && end <= start) {
      setInputIssue(t("Enter pickup and return dates in order.", "បញ្ចូលកាលបរិច្ឆេទទទួល និងប្រគល់ឱ្យត្រឹមត្រូវ។"));
      return;
    }
    setInputIssue("");
    setCategory(nextCategory);
    const params = new URLSearchParams({ destination, kind: nextCategory, currency });
    if (start && end) {
      params.set("start", cambodiaInstant(start + "T09:00"));
      params.set("end", cambodiaInstant(end + "T09:00"));
    }
    if (price) params.set("max_price", String(Math.round(Number(price) * (currency === "USD" ? 100 : 1))));
    setListings(null);
    setIssue("");
    setQuery(params.toString());
    setRefresh(value => value + 1);
  }

  const dates = new URLSearchParams();
  const applied = new URLSearchParams(query);
  if (applied.get("start") && applied.get("end")) {
    dates.set("start", applied.get("start")!);
    dates.set("end", applied.get("end")!);
  }

  return <div className="container marketplace">
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-content">
        <p className="hero-location"><MapPin size={16} aria-hidden />{t("Cambodia", "កម្ពុជា")}</p>
        <h1 id="hero-title">{mode === "minimal" ? t("Find a bike", "ស្វែងរកម៉ូតូ និងកង់") : t("Ride Cambodia on two wheels.", "ដំណើរកម្សាន្តនៅកម្ពុជា ដោយកង់ពីរ។")}</h1>
        {mode === "full" && <p>{t("Book scooters, motorbikes and bicycles from local rental shops.", "កក់ម៉ូតូស្កូតឺ ម៉ូតូ និងកង់ពីហាងជួលក្នុងតំបន់។")}</p>}
      </div>
    </section>
    <form className="search-bar card" onSubmit={e => search(category, e)} aria-label={t("Search rentals", "ស្វែងរកការជួល")}>
      <label className="search-destination"><span><MapPin size={17} aria-hidden />{t("Destination", "គោលដៅ")}</span><input value={destination} onChange={e => setDestination(e.target.value)} placeholder={t("Where are you going?", "តើអ្នកនឹងទៅទីណា?")} list="destinations" maxLength={100} /><datalist id="destinations">
        {places.map(place => <option key={place.code} value={locale === "km" ? place.name_km : place.name_en} />)}
      </datalist></label>
      <label><span><CalendarDays size={17} aria-hidden />{t("Pickup date", "ថ្ងៃទទួល")}</span><input aria-label={t("Pickup date", "ថ្ងៃទទួល")} type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
      <label><span><CalendarDays size={17} aria-hidden />{t("Return date", "ថ្ងៃប្រគល់")}</span><input aria-label={t("Return date", "ថ្ងៃប្រគល់")} type="date" value={end} onChange={e => setEnd(e.target.value)} min={start} /></label>
      <Button type="submit"><Search size={18} aria-hidden />{t("Find a ride", "ស្វែងរក")}</Button>
      {inputIssue && <Message error>{inputIssue}</Message>}
    </form>
    <section className="results" aria-labelledby="rides-title">
      <div className="section-head"><div><h2 id="rides-title">{t("Explore the fleet", "ស្វែងរកយានជំនិះ")}</h2>
        {listings && <p aria-live="polite">{listings.length} {t(listings.length === 1 ? "listing found" : "listings found", "យានជំនិះដែលបានរកឃើញ")}</p>}</div>
      <details className="filters">
        <summary className="button button-outline"><SlidersHorizontal size={17} aria-hidden />{t("Price filters", "តម្រងតម្លៃ")}</summary>
        <form className="card filter-pop form-stack" onSubmit={e => search(category, e)}>
          <label>{t("Currency", "រូបិយប័ណ្ណ")}<select value={currency} onChange={e => setCurrency(e.target.value)}><option>USD</option><option>KHR</option></select></label>
          <label>{t("Maximum daily price", "តម្លៃអតិបរមាក្នុងមួយថ្ងៃ")}<input type="number" min={currency === "USD" ? "0.01" : "1"} step={currency === "USD" ? "0.01" : "1"} value={price} onChange={e => setPrice(e.target.value)} /></label>
          <Button>{t("Apply filters", "អនុវត្តតម្រង")}</Button>
        </form>
      </details></div>
      <div className="categories" aria-label={t("Vehicle types", "ប្រភេទយានជំនិះ")}>
        {["", "scooter", "motorbike", "bicycle"].map(value => <button className="category" aria-pressed={category === value} key={value} onClick={() => search(value)}>
          {value === "" && <Bike size={17} aria-hidden />}{value ? label(value) : t("All rides", "យានទាំងអស់")}
        </button>)}
      </div>
      {listings?.some(listing => listing.place_fixture) && <p className="muted mb-3">{t("Location data includes demo entries.", "ទិន្នន័យទីតាំងរួមមានទិន្នន័យសាកល្បង។")}</p>}
      {issue ? <Message error>{issue} <Button variant="outline" onClick={() => setRefresh(value => value + 1)}>{t("Retry", "ព្យាយាមម្តងទៀត")}</Button></Message>
        : !listings ? <Loading /> : !listings.length ? <Message>{t("No rides match these filters. Try another destination or date.", "រកមិនឃើញលទ្ធផល។ សូមប្តូរគោលដៅ ឬកាលបរិច្ឆេទ។")}</Message>
        : <div className="listing-grid">{listings.map((listing, i) => <article key={listing.id} className="listing card">
          <Link className="listing-photo" href={`/listings/${listing.id}${dates.size ? "?" + dates : ""}`} aria-label={listing.name}>
            <ListingImage listing={listing} eager={i < 3} /><span className="image-badge">{label(listing.kind)}</span>
          </Link>
          <div className="listing-copy">
            <p className="place"><MapPin size={15} aria-hidden />{locale === "km" ? listing.place_km : listing.place_en}</p>
            <h3>{listing.name}</h3>
            <p className="muted listing-branch">{listing.branch}</p>
            <div className="listing-bottom"><span><strong>{money(listing.daily_minor, listing.currency, locale)}</strong><span className="muted"> {t("/ day", "/ ថ្ងៃ")}</span></span>
              <Link className="listing-link" href={`/listings/${listing.id}${dates.size ? "?" + dates : ""}`}>{t("View bike", "មើលលម្អិត")}<ChevronRight size={15} aria-hidden /></Link></div>
          </div>
        </article>)}</div>}
    </section>
  </div>;
}
