"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, json, type User } from "@/lib/api";
import { errorText, Loading, Message } from "./feedback";
import { Status, usePreferences } from "./preferences";
import { Button } from "./ui/button";

type Stage = "login" | "register" | "reset-request" | "verify-request";

export function Account({ query }: { query: Record<string, string | undefined> }) {
  const { t } = usePreferences();
  const router = useRouter();
  const [user, setUser] = useState<User | null | undefined>();
  const [stage, setStage] = useState<Stage>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [linkUsed, setLinkUsed] = useState(false);
  const next = query.next && /^\/(?!\/)[a-zA-Z0-9/?&=%_-]+$/.test(query.next) ? query.next : null;

  useEffect(() => {
    api<User>("identity/me").then(setUser).catch(error => {
      setUser(null);
      if (!(error instanceof ApiError) || error.status !== 401) setFailure(errorText(error));
    });
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFailure("");
    setMessage("");
    try { await action(); } catch (error) { setFailure(errorText(error)); } finally { setBusy(false); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      if (stage === "login") {
        await api("identity/login", json({ email, password }));
        setUser(await api<User>("identity/me"));
        setPassword("");
        if (next && query.action !== "invite") router.push(next);
      } else if (stage === "register") {
        await api("identity/register", json({ email, password }));
        setPassword("");
        setStage("login");
        setMessage(t("Check your mailbox for the verification link. You can sign in now.", "សូមពិនិត្យអ៊ីមែលដើម្បីផ្ទៀងផ្ទាត់។ អ្នកអាចចូលគណនីឥឡូវនេះ។"));
      } else {
        await api(`identity/${stage === "reset-request" ? "reset" : "verify"}/request`, json({ email }));
        setMessage(t("If an eligible account exists, a link will arrive by email.", "ប្រសិនបើគណនីមានសិទ្ធិ អ្នកនឹងទទួលតំណតាមអ៊ីមែល។"));
      }
    });
  }
  function google(link: boolean) {
    void run(async () => {
      const result = await api<{ url: string }>("identity/google/start", json({ link }));
      window.location.assign(result.url);
    });
  }
  const token = typeof query.token === "string" ? query.token : "";
  const action = query.action;
  const hasLink = !linkUsed && token && (action === "verify" || action === "invite" || action === "reset");

  return <div className="page page-narrow stack">
    <div className="page-title"><h1>{t("Your account", "គណនីរបស់អ្នក")}</h1><p>{t("Manage your sign-in, rentals and shop access.", "គ្រប់គ្រងការចូលគណនី ការជួល និងសិទ្ធិចូលហាង។")}</p></div>
    {query.google && <Message error>{query.google === "link-required"
      ? t("Sign in to your existing account first, then choose Link Google.", "ចូលគណនីដែលមានស្រាប់ជាមុន រួចភ្ជាប់ Google។")
      : t("Google sign-in could not be completed.", "មិនអាចចូលគណនី Google បានទេ។")}</Message>}
    {failure && <Message error>{failure}</Message>}{message && <Message>{message}</Message>}
    {hasLink && <section className="card panel"><h2>{action === "verify" ? t("Verify email", "ផ្ទៀងផ្ទាត់អ៊ីមែល")
      : action === "reset" ? t("Set a new password", "កំណត់ពាក្យសម្ងាត់ថ្មី") : t("Accept shop invitation", "ទទួលការអញ្ជើញពីហាង")}</h2>
      <form className="form-stack" onSubmit={e => {
        e.preventDefault();
        const values = new FormData(e.currentTarget);
        void run(async () => {
          await api(`identity/${action}`, json({ token, ...(action === "reset" ? { password: values.get("new_password") } : {}) }));
          setLinkUsed(true);
          router.replace("/account");
          const fresh = await api<User>("identity/me").catch(() => null);
          setUser(fresh);
          setMessage(t("Request completed.", "សំណើត្រូវបានបញ្ចប់។"));
        });
      }}>
        {action === "reset" && <label>{t("New password", "ពាក្យសម្ងាត់ថ្មី")}<input name="new_password" type="password" minLength={10} maxLength={128} autoComplete="new-password" required /></label>}
        {action === "invite" && !user ? <p>{t("Sign in with the invited email below.", "ចូលគណនីដោយអ៊ីមែលដែលបានអញ្ជើញ។")}</p> : <Button disabled={busy}>{t("Continue", "បន្ត")}</Button>}
      </form>
    </section>}
    {user === undefined ? <Loading /> : user ? <section className="card panel stack">
      <div><h2>{user.email}</h2><p className="muted">{user.verified ? t("Email verified", "អ៊ីមែលបានផ្ទៀងផ្ទាត់") : t("Email verification required", "ត្រូវផ្ទៀងផ្ទាត់អ៊ីមែល")}</p></div>
      {!user.verified && <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
        await api("identity/verify/request", json({ email: user.email }));
        setMessage(t("Check your mailbox for the verification link.", "សូមពិនិត្យអ៊ីមែលដើម្បីផ្ទៀងផ្ទាត់។"));
      })}>{t("Send verification email", "ផ្ញើអ៊ីមែលផ្ទៀងផ្ទាត់")}</Button>}
      {next && <Link className="text-link" href={next}>{t("Continue where you left off", "បន្តពីកន្លែងដែលអ្នកឈប់")}</Link>}
      {user.memberships.map(member => <div className="row" key={member.tenant_id}><strong>{member.name}</strong><Status value={member.status} /></div>)}
      <nav className="row"><Link className="button button-outline" href="/rentals">{t("My rentals", "ការជួលរបស់ខ្ញុំ")}</Link><Link className="button button-outline" href="/shop">{t("Shop dashboard", "ផ្ទាំងគ្រប់គ្រងហាង")}</Link>
        {user.is_admin && <Link className="button button-outline" href="/platform">{t("Platform dashboard", "ផ្ទាំងគ្រប់គ្រងវេទិកា")}</Link>}</nav>
      <div className="row"><Button variant="outline" disabled={busy} onClick={() => google(true)}>{t("Link Google", "ភ្ជាប់ Google")}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => void run(async () => { await api("identity/logout", json({})); setUser(null); })}>{t("Sign out", "ចាកចេញ")}</Button></div>
    </section> : <section className="card panel">
      <h2>{({ login: t("Sign in", "ចូលគណនី"), register: t("Create an account", "បង្កើតគណនី"),
        "reset-request": t("Reset password", "កំណត់ពាក្យសម្ងាត់ឡើងវិញ"), "verify-request": t("Verify email", "ផ្ទៀងផ្ទាត់អ៊ីមែល") })[stage]}</h2>
      <form className="form-stack" onSubmit={submit}>
        <label>{t("Email", "អ៊ីមែល")}<input autoComplete="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        {(stage === "login" || stage === "register") && <label>{t("Password", "ពាក្យសម្ងាត់")}<input type="password" required minLength={10} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} autoComplete={stage === "login" ? "current-password" : "new-password"} /></label>}
        <Button disabled={busy}>{stage === "login" ? t("Sign in", "ចូលគណនី") : stage === "register" ? t("Register", "ចុះឈ្មោះ") : t("Send email", "ផ្ញើអ៊ីមែល")}</Button>
      </form>
      <div className="row mt-4">
        {stage === "login" ? <><Button variant="outline" onClick={() => google(false)} disabled={busy}>{t("Continue with Google", "បន្តជាមួយ Google")}</Button>
          <Button variant="ghost" onClick={() => setStage("register")}>{t("Create an account", "បង្កើតគណនី")}</Button>
          <Button variant="ghost" onClick={() => setStage("reset-request")}>{t("Forgot password?", "ភ្លេចពាក្យសម្ងាត់?")}</Button>
          <Button variant="ghost" onClick={() => setStage("verify-request")}>{t("Resend verification", "ផ្ញើការផ្ទៀងផ្ទាត់ម្តងទៀត")}</Button></>
          : <Button variant="ghost" onClick={() => setStage("login")}>{t("Back to sign in", "ត្រឡប់ទៅការចូលគណនី")}</Button>}
      </div>
    </section>}
  </div>;
}
