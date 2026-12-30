"use client";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { continueAsGuest, setRecovering, useAccount } from "@/lib/store";
import { supabase } from "@/lib/supabase";

type Mode = "signin" | "signup" | "forgot" | "new";
const TITLES = { signin: "Sign in", signup: "Create your account", forgot: "Reset your password", new: "Choose a new password" };
const ACTIONS = { signin: "Sign in", signup: "Create account", forgot: "Send reset link", new: "Save new password" };

/** A reset or confirmation link that no longer works sends the visitor back with the reason in the address. */
const linkProblem = () => new URLSearchParams(location.hash.slice(1)).get("error_description") ?? "";

export default function AuthScreen() {
  const { recovering } = useAccount();
  const path = usePathname();
  const router = useRouter();
  const [chosen, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(linkProblem); // this screen is only rendered in the browser
  const [notice, setNotice] = useState("");
  const mode: Mode = recovering ? "new" : chosen;

  function show(next: Mode) {
    setMode(next);
    setProblem("");
    setNotice("");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const back = `${location.origin}/account`;
    setBusy(true);
    setProblem("");
    setNotice("");
    if (mode === "new") {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setProblem(error.message);
      else {
        setRecovering(false);
        router.push("/");
      }
    } else if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: back });
      if (error) setProblem(error.message);
      else setNotice("If that email has an account, a reset link is on its way. Open it to choose a new password.");
    } else {
      const { data, error } =
        mode === "signup"
          ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: back } })
          : await supabase.auth.signInWithPassword({ email, password });
      if (error) setProblem(error.message);
      else if (!data.session) setNotice("Check your email and open the link to confirm your account, then sign in here.");
      else if (path === "/account") router.push("/");
    }
    setBusy(false);
  }

  return (
    <main className="signin">
      <Image src="/logo.svg" alt="" width={88} height={88} priority />
      <p className="signin-name">Salment</p>
      <form className="card auth" onSubmit={submit}>
        <h1>{TITLES[mode]}</h1>
        {mode !== "new" && (
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
        )}
        {mode !== "forgot" && (
          <label>
            {mode === "new" ? "New password" : "Password"}
            <input key={mode} name="password" type="password" required minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} />
          </label>
        )}
        {mode === "signin" && (
          <button type="button" className="link forgot" onClick={() => show("forgot")}>
            Forgot password?
          </button>
        )}
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : ACTIONS[mode]}
        </button>
        {mode !== "new" && (
          <button type="button" className="link swap" onClick={() => show(mode === "signin" ? "signup" : "signin")}>
            {mode === "signin" ? "Create an account" : mode === "signup" ? "I already have an account" : "Back to sign in"}
          </button>
        )}
      </form>
      {mode !== "new" && (
        <button
          type="button"
          className="link guest"
          onClick={() => {
            continueAsGuest();
            if (path === "/account") router.push("/");
          }}
        >
          Try it without an account
        </button>
      )}
      <p className="muted small">Demo app. Do not store sensitive data.</p>
    </main>
  );
}
