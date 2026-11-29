"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { usePreferences } from "./preferences";

export function Message({ error, children }: { error?: boolean; children: React.ReactNode }) {
  return <div className={`message ${error ? "message-error" : ""}`} role={error ? "alert" : "status"}>{error && <CircleAlert size={18} aria-hidden />}{children}</div>;
}

export function Loading() {
  const { t } = usePreferences();
  return <div className="loading" role="status"><LoaderCircle size={20} aria-hidden />{t("Loading…", "កំពុងផ្ទុក…")}</div>;
}

export function SignInRequired({ next }: { next: string }) {
  const { t } = usePreferences();
  return <Message>{t("Sign in to continue.", "សូមចូលគណនីដើម្បីបន្ត។")} <Link href={`/account?next=${encodeURIComponent(next)}`}>{t("Sign in", "ចូលគណនី")}</Link></Message>;
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Please try again.";
}
