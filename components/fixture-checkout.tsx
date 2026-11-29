"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, json } from "@/lib/api";
import { errorText, Message } from "./feedback";
import { usePreferences } from "./preferences";
import { Button } from "./ui/button";

export function FixtureCheckout({ reference }: { reference: string }) {
  const { t } = usePreferences();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <div className="page page-narrow stack">
    <h1>{t("Demo checkout", "ការទូទាត់សាកល្បង")}</h1>
    <Message>{t("Uses the MotoKh test gateway. No funds are collected.", "ប្រើប្រព័ន្ធសាកល្បង MotoKh។ គ្មានការប្រមូលប្រាក់ទេ។")}</Message>
    {error && <Message error>{error}</Message>}
    <Button disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const result = await api<{booking_id: string}>(`payments/fixture/${reference}`, json({}));
        router.replace(`/rentals/${result.booking_id}`);
      } catch (problem) { setError(errorText(problem)); } finally { setBusy(false); }
    }}>{t("Simulate successful payment", "សាកល្បងការទូទាត់ជោគជ័យ")}</Button>
  </div>;
}
