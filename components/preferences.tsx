"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

type Preferences = { locale: "en" | "km"; theme: "light" | "dark" | "system"; mode: "full" | "minimal" };
const defaults: Preferences = { locale: "en", theme: "system", mode: "full" };
const Context = createContext({ ...defaults, set: (_value: Partial<Preferences>) => {}, t: (english: string, _khmer: string) => english } as Preferences & {
  set: (value: Partial<Preferences>) => void; t: (english: string, khmer: string) => string;
});

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState(defaults);
  useEffect(() => {
    try {
      const saved: Partial<Preferences> = JSON.parse(localStorage.getItem("motokh-preferences") ?? "{}");
      setPrefs({
        locale: saved.locale === "km" ? "km" : "en",
        theme: saved.theme === "dark" || saved.theme === "light" ? saved.theme : "system",
        mode: saved.mode === "minimal" ? "minimal" : "full",
      });
    } catch { /* Defaults are available when storage is blocked. */ }
  }, []);
  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    function update() {
      document.documentElement.dataset.theme = prefs.theme === "system" ? (system.matches ? "dark" : "light") : prefs.theme;
      document.documentElement.dataset.mode = prefs.mode;
      document.documentElement.lang = prefs.locale;
    }
    update();
    system.addEventListener("change", update);
    return () => system.removeEventListener("change", update);
  }, [prefs]);
  const set = useCallback((value: Partial<Preferences>) => {
    setPrefs(previous => {
      const next = { ...previous, ...value };
      try { localStorage.setItem("motokh-preferences", JSON.stringify(next)); } catch { /* Optional persistence. */ }
      return next;
    });
  }, []);
  const t = useCallback((english: string, khmer: string) => prefs.locale === "km" ? khmer : english, [prefs.locale]);
  return <Context.Provider value={{ ...prefs, set, t }}>{children}</Context.Provider>;
}

export const usePreferences = () => useContext(Context);

const statuses: Record<string, [string, string]> = {
  pending: ["Pending", "កំពុងរង់ចាំ"], confirmed: ["Confirmed", "បានបញ្ជាក់"], picked_up: ["Picked up", "បានទទួលយក"],
  returned: ["Returned", "បានប្រគល់វិញ"], expired: ["Expired", "ផុតកំណត់"], cancelled: ["Cancelled", "បានលុបចោល"],
  approved: ["Approved", "បានអនុម័ត"], rejected: ["Rejected", "បានបដិសេធ"], missing: ["Awaiting acknowledgment", "រង់ចាំការទទួលស្គាល់"],
  accepted: ["Acknowledged", "បានទទួលស្គាល់"], disputed: ["Disputed", "មានវិវាទ"],
  reconciliation: ["Needs reconciliation", "ត្រូវផ្ទៀងផ្ទាត់"], creating: ["Creating checkout", "កំពុងបង្កើតការទូទាត់"],
  creation_unknown: ["Checkout needs review", "ត្រូវពិនិត្យការទូទាត់"], verified: ["Verified", "បានផ្ទៀងផ្ទាត់"],
  manual: ["Manual verification", "ការផ្ទៀងផ្ទាត់ដោយដៃ"], resolved: ["Resolved", "បានដោះស្រាយ"],
  reconciliation_resolved: ["Reconciled", "បានផ្ទៀងផ្ទាត់រួច"],
};

export function Status({ value }: { value: string }) {
  const { t } = usePreferences();
  const label = statuses[value];
  return <span className="status" data-status={value}><span aria-hidden="true" />{label ? t(...label) : value}</span>;
}

export function useKind() {
  const { t } = usePreferences();
  return (kind: string) => ({
    scooter: t("Scooter", "ម៉ូតូស្កូតឺ"), motorbike: t("Motorbike", "ម៉ូតូ"), bicycle: t("Bicycle", "កង់"),
  })[kind] ?? kind;
}
