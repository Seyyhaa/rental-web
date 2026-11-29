"use client";

import { Bike, Globe2, LayoutTemplate, Settings2, SunMoon, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { PreferencesProvider, usePreferences } from "./preferences";

function Header() {
  const { locale, theme, mode, t, set } = usePreferences();
  const pathname = usePathname();
  const preferences = useRef<HTMLDetailsElement>(null);
  useEffect(() => { preferences.current?.removeAttribute("open"); }, [pathname]);
  const nav = [
    ["/", t("Explore", "ស្វែងរក")],
    ["/rentals", t("My rentals", "ការជួលរបស់ខ្ញុំ")],
    ["/shop", t("For shops", "សម្រាប់ហាង")],
  ];
  return <header className="header">
    <div className="nav-wrap">
      <Link href="/" className="brand" aria-label="MotoKh"><span className="brand-mark"><Bike size={23} aria-hidden /></span><span>Moto<span className="brand-accent">Kh</span></span></Link>
      <nav aria-label={t("Main navigation", "ម៉ឺនុយមេ")} className="main-nav">
        {nav.map(([href, label]) => {
          const current = href === "/" ? pathname === "/" || pathname.startsWith("/listings") : pathname.startsWith(href);
          return <Link key={href} href={href} aria-current={current ? "page" : undefined}>{label}</Link>;
        })}
      </nav>
      <div className="nav-actions">
        <details ref={preferences} className="settings" onKeyDown={event => { if (event.key === "Escape") preferences.current?.removeAttribute("open"); }}>
          <summary aria-label={t("Display preferences", "ការកំណត់ការបង្ហាញ")}><Settings2 size={19} aria-hidden /><span className="nav-small">{locale === "en" ? "EN" : "ខ្មែរ"}</span></summary>
          <div className="settings-pop card">
            <label><Globe2 size={16} aria-hidden /> {t("Language", "ភាសា")}<select aria-label={t("Language", "ភាសា")} value={locale} onChange={e => set({ locale: e.target.value as typeof locale })}><option value="en">English</option><option value="km">ខ្មែរ</option></select></label>
            <label><SunMoon size={16} aria-hidden /> {t("Theme", "រូបរាង")}<select aria-label={t("Theme", "រូបរាង")} value={theme} onChange={e => set({ theme: e.target.value as typeof theme })}><option value="system">{t("System", "តាមប្រព័ន្ធ")}</option><option value="light">{t("Light", "ភ្លឺ")}</option><option value="dark">{t("Dark", "ងងឹត")}</option></select></label>
            <label><LayoutTemplate size={16} aria-hidden /> {t("Display mode", "របៀបបង្ហាញ")}<select aria-label={t("Display mode", "របៀបបង្ហាញ")} value={mode} onChange={e => set({ mode: e.target.value as typeof mode })}><option value="full">{t("Full", "ពេញលេញ")}</option><option value="minimal">{t("Minimal", "សាមញ្ញ")}</option></select></label>
          </div>
        </details>
        <Link href="/account" className="button button-outline account-link"><UserRound size={17} aria-hidden /><span>{t("Account", "គណនី")}</span></Link>
      </div>
    </div>
  </header>;
}

function Footer() {
  const { t } = usePreferences();
  return <footer className="footer"><div className="container"><span className="brand footer-brand">Moto<span className="brand-accent">Kh</span></span><a href="https://data.mef.gov.kh/datasets/pd_66a8603900604c000123e146">{t("Location data by MLMUPC and MEF DataEF", "ទិន្នន័យទីតាំងដោយ ក្រសួងរៀបចំដែនដី និង MEF DataEF")}</a><Link href="/account">{t("Account & support", "គណនី និងជំនួយ")}</Link></div></footer>;
}

function Content({ children }: { children: React.ReactNode }) {
  const { t } = usePreferences();
  return <><a className="skip" href="#main">{t("Skip to content", "រំលងទៅមាតិកា")}</a><Header /><main id="main">{children}</main><Footer /></>;
}

export function Shell({ children }: { children: React.ReactNode }) {
  return <PreferencesProvider><Content>{children}</Content></PreferencesProvider>;
}
