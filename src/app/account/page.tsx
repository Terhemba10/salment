"use client";
import Image from "next/image";
import { useState } from "react";
import { useAccount } from "@/lib/store";
import { supabase } from "@/lib/supabase";

export default function AccountPage() {
  const { known, userId, email } = useAccount();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const details = { email: String(form.get("email")).trim(), password: String(form.get("password")) };
    setBusy(true);
    setProblem("");
    setNotice("");
    const { data, error } = creating
      ? await supabase.auth.signUp({ ...details, options: { emailRedirectTo: `${location.origin}/account` } })
      : await supabase.auth.signInWithPassword(details);
    setBusy(false);
    if (error) setProblem(error.message);
    else if (!data.session) setNotice("Check your email and open the link to confirm your account, then sign in here.");
  }

  if (!known) return <p className="muted">Loading…</p>;

  if (userId)
    return (
      <>
        <div className="head">
          <h1>Account</h1>
        </div>
        <section className="card auth">
          <p>
            Signed in as <strong>{email}</strong>
          </p>
          <p className="muted">Your customers, contacts, deals and chat history are saved in your account. Only you can see them.</p>
          <button onClick={() => void supabase.auth.signOut({ scope: "local" })}>Sign out</button>
        </section>
      </>
    );

  return (
    <>
      <div className="head">
        <h1>{creating ? "Create your account" : "Sign in"}</h1>
      </div>
      <Image className="auth-logo" src="/logo.svg" alt="" width={72} height={72} />
      <form className="card auth" onSubmit={submit}>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input name="password" type="password" required minLength={8} autoComplete={creating ? "new-password" : "current-password"} />
        </label>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : creating ? "Create account" : "Sign in"}
        </button>
        <button type="button" className="link" onClick={() => (setCreating(!creating), setProblem(""), setNotice(""))}>
          {creating ? "I already have an account" : "Create an account"}
        </button>
        <p className="muted">This is a demo. Do not store sensitive data. Without an account you can still try Salment in this browser.</p>
      </form>
    </>
  );
}
