"use client";
import Image from "next/image";
import { useState } from "react";
import { checkCode, verifiedFactors } from "@/lib/mfa";
import { recheck } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { CodeField } from "./SecuritySettings";
import ThemeSwitch from "./ThemeSwitch";

/** Stands between a password (or reset link) and everything in the account. */
export default function CodeScreen({ failed }: { failed: boolean }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s/g, "");
    setBusy(true);
    setProblem("");
    try {
      const factors = await verifiedFactors();
      if (await checkCode(factors.map((f) => f.id), code)) await recheck();
      else setProblem("That code is wrong or has expired. Try the one showing now.");
    } catch {
      setProblem("The code could not be checked. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <main className="signin">
      <Image src="/logo.svg" alt="" width={88} height={88} priority />
      <p className="signin-name">Salment</p>
      {failed ? (
        <div className="card auth">
          <h1>Could not check your sign-in</h1>
          <p>Check your connection, then try again.</p>
          <button className="primary" onClick={() => void recheck()}>
            Try again
          </button>
          <button className="link swap" onClick={() => void supabase.auth.signOut({ scope: "local" })}>
            Sign out
          </button>
        </div>
      ) : (
        <form className="card auth" onSubmit={submit}>
          <h1>Enter your code</h1>
          <p>Open your authenticator app and type the code for Salment. A backup authenticator works too.</p>
          <CodeField />
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : "Continue"}
          </button>
          <button type="button" className="link swap" onClick={() => void supabase.auth.signOut({ scope: "local" })}>
            Sign out
          </button>
        </form>
      )}
      <ThemeSwitch />
    </main>
  );
}
