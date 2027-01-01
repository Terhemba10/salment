"use client";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { continueAsGuest, setRecovering, useAccount } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { authMessage, isNetworkError, NO_CONNECTION } from "@/lib/write-rules";
import ThemeSwitch from "./ThemeSwitch";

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
  const [pending, setPending] = useState(""); // email that still has to be confirmed
  const mode: Mode = recovering ? "new" : chosen;
  const confirming = !recovering && !!pending;

  function show(next: Mode) {
    setMode(next);
    setPending("");
    setProblem("");
    setNotice("");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const back = `${location.origin}/account`;
    if ((mode === "signup" || mode === "new") && password !== String(form.get("confirm"))) {
      setProblem("The two passwords do not match.");
      return;
    }
    setBusy(true);
    setProblem("");
    setNotice("");
    if (mode === "new") {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setProblem(authMessage(error));
      else {
        setRecovering(false);
        router.push("/");
      }
    } else if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: back });
      if (error) setProblem(authMessage(error));
      else setNotice("If that email has an account, a reset link is on its way. Open it to choose a new password.");
    } else {
      const { data, error } =
        mode === "signup"
          ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: back } })
          : await supabase.auth.signInWithPassword({ email, password });
      if (error?.code === "email_not_confirmed") setPending(email);
      else if (error) setProblem(authMessage(error));
      else if (!data.session) setPending(email);
      else if (path === "/account") router.push("/");
    }
    setBusy(false);
  }

  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    setBusy(true);
    setProblem("");
    setNotice("");
    const { error } = await supabase.auth.verifyOtp({ email: pending, token, type: "email" });
    if (error) setProblem(isNetworkError(error) ? NO_CONNECTION : "That code is wrong or has expired. Check it, or send a new email.");
    else if (path === "/account") router.push("/");
    setBusy(false);
  }

  async function resend() {
    setBusy(true);
    setProblem("");
    setNotice("");
    const { error } = await supabase.auth.resend({ type: "signup", email: pending, options: { emailRedirectTo: `${location.origin}/account` } });
    if (error) setProblem(authMessage(error));
    else setNotice("We sent a new email.");
    setBusy(false);
  }

  const messages = (
    <>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </>
  );

  if (confirming)
    return (
      <main className="signin">
        <Image src="/logo.svg" alt="" width={88} height={88} priority />
        <p className="signin-name">Salment</p>
        <form key="confirm" className="card auth" onSubmit={verify}>
          <h1>Confirm your email</h1>
          <p>
            We emailed <strong>{pending}</strong>. Type the code from that email. If it has a link instead of a code, open the link.
          </p>
          <p className="muted">
            Nothing arrived? You may already have an account.{" "}
            <button type="button" className="link" onClick={() => show("forgot")}>
              Reset your password
            </button>{" "}
            or go back and sign in.
          </p>
          <label>
            Code
            <input name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" maxLength={12} />
          </label>
          {messages}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : "Confirm"}
          </button>
          <button type="button" className="link swap" disabled={busy} onClick={() => void resend()}>
            Send the email again
          </button>
          <button type="button" className="link swap" onClick={() => show("signin")}>
            Back to sign in
          </button>
        </form>
        <ThemeSwitch />
      </main>
    );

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
        {(mode === "signup" || mode === "new") && (
          <label>
            Confirm password
            <input key={mode} name="confirm" type="password" required minLength={8} autoComplete="new-password" />
          </label>
        )}
        {mode === "signin" && (
          <button type="button" className="link forgot" onClick={() => show("forgot")}>
            Forgot password?
          </button>
        )}
        {messages}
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
      <ThemeSwitch />
    </main>
  );
}
