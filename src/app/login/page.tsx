"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowRight, Loader2 } from "@/components/icons";
import { sb } from "@/lib/supabase";
import { Alert, Field } from "@/components/ui";

type Panel = "password" | "magic" | "forgot" | "reset";

export default function LoginPage() {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>("password");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  useEffect(() => {
    const recovery = window.location.hash.includes("type=recovery");
    const { data: sub } = sb.auth.onAuthStateChange((ev) => {
      if (ev === "PASSWORD_RECOVERY") setPanel("reset");
    });
    if (recovery) setPanel("reset");
    else sb.auth.getSession().then(({ data }) => { if (data.session) router.replace("/dashboard"); });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  const go = (p: Panel) => { setPanel(p); setErr(""); setOk(""); };

  async function run(fn: () => Promise<void>) {
    setBusy(true); setErr(""); setOk("");
    try { await fn(); } catch (e) { setErr((e as Error).message || "Something went wrong."); } finally { setBusy(false); }
  }

  const login = () => run(async () => {
    if (!email.trim() || !pw) throw new Error("Please enter your email and password.");
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) throw error;
    router.replace("/dashboard");
  });
  const magic = () => run(async () => {
    if (!email.trim()) throw new Error("Please enter your email address.");
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: location.origin + "/dashboard" } });
    if (error) throw error;
    setOk("Magic link sent to " + email.trim() + ". Check your inbox.");
  });
  const forgot = () => run(async () => {
    if (!email.trim()) throw new Error("Please enter your email address.");
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + "/login" });
    if (error) throw error;
    setOk("Password reset link sent to " + email.trim() + ". Check your inbox.");
  });
  const reset = () => run(async () => {
    if (pw.length < 6) throw new Error("Password must be at least 6 characters.");
    if (pw !== pw2) throw new Error("Passwords do not match.");
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) throw error;
    setOk("Password updated! Redirecting to your dashboard…");
    setTimeout(() => router.replace("/dashboard"), 1200);
  });

  const titles: Record<Panel, [string, string]> = {
    password: ["Sign in", "Welcome back to the Safari ASAP admin."],
    magic: ["Magic link", "We'll email you a one-click sign-in link."],
    forgot: ["Reset password", "Enter your email and we'll send you a reset link."],
    reset: ["New password", "Choose a new password for your account."],
  };
  const submit = { password: login, magic, forgot, reset }[panel];

  return (
    <div className="login">
      <div className="login-art">
        <img src="/logo.png" alt="Safari ASAP" />
        <div>
          <h2>Plan the safari.<br />Send it in minutes.</h2>
          <p style={{ opacity: .85, maxWidth: 420, lineHeight: 1.6 }}>Itineraries, invoices, costs and destination galleries — one place for the whole Safari ASAP team.</p>
        </div>
      </div>
      <div className="login-form">
        <form className="login-box" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <h1>{titles[panel][0]}</h1>
          <p>{titles[panel][1]}</p>
          {err && <Alert kind="error">{err}</Alert>}
          {ok && <Alert kind="success">{ok}</Alert>}
          {panel !== "reset" && (
            <Field label="Email"><input className="f-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@safariasap.com" /></Field>
          )}
          {(panel === "password" || panel === "reset") && (
            <Field label={panel === "reset" ? "New password" : "Password"}>
              <div className="pw">
                <input className="f-input" type={show ? "text" : "password"} autoComplete={panel === "reset" ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" />
                <button type="button" onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </div>
            </Field>
          )}
          {panel === "reset" && (
            <Field label="Confirm password"><input className="f-input" type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="••••••••" /></Field>
          )}
          <button className="btn btn-dark" style={{ width: "100%", justifyContent: "center", padding: 14 }} disabled={busy}>
            {busy ? <Loader2 size={16} className="spin" /> : null}
            {panel === "password" ? "Sign in" : panel === "magic" ? "Send magic link" : panel === "forgot" ? "Send reset link" : "Update password"}
            {!busy && <ArrowRight size={16} />}
          </button>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18 }}>
            {panel === "password" ? (
              <>
                <button type="button" className="linkbtn" onClick={() => go("forgot")}>Forgot password?</button>
                <button type="button" className="linkbtn" onClick={() => go("magic")}>Email me a magic link</button>
              </>
            ) : panel !== "reset" ? (
              <button type="button" className="linkbtn" onClick={() => go("password")}>Back to sign in</button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
