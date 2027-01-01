"use client";
/* eslint-disable @next/next/no-img-element -- the QR code is a data URL */
import type { Factor } from "@supabase/supabase-js";
import { KeyRound, MonitorX, ShieldCheck, ShieldOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { checkCode, verifiedFactors } from "@/lib/mfa";
import { supabase } from "@/lib/supabase";
import { authMessage, isNetworkError, NO_CONNECTION } from "@/lib/write-rules";

const codeOf = (form: HTMLFormElement) => String(new FormData(form).get("code")).replace(/\s/g, "");

export function CodeField() {
  return (
    <label>
      6-digit code
      <input name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} />
    </label>
  );
}

type Setup = { id: string; qr: string; secret: string };

function TwoFactor() {
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(
    () =>
      verifiedFactors().then(setFactors, (error) => setProblem(isNetworkError(error) ? NO_CONNECTION : "Two-factor sign-in could not be checked. Reload the page to try again.")),
    [],
  );
  useEffect(() => void load(), [load]);

  const start = () => {
    setProblem("");
    setNotice("");
    setTurningOff(false);
  };

  async function begin() {
    start();
    setBusy(true);
    // A setup that was never finished would block a new one.
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of list?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator ${new Date().toISOString()}` });
    if (error) setProblem(authMessage(error));
    else setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    setBusy(false);
  }

  async function cancel() {
    if (setup) await supabase.auth.mfa.unenroll({ factorId: setup.id });
    setSetup(null);
    start();
  }

  async function confirmSetup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!setup) return;
    start();
    setBusy(true);
    try {
      if (await checkCode([setup.id], codeOf(e.currentTarget))) {
        setNotice(factors?.length ? "Backup authenticator added." : "Two-factor sign-in is on. Add a backup authenticator in case you lose this one.");
        setSetup(null);
        await load();
      } else setProblem("That code is wrong or has expired. Try the one showing now.");
    } catch {
      setProblem(NO_CONNECTION);
    }
    setBusy(false);
  }

  async function turnOff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!factors) return;
    setProblem("");
    setBusy(true);
    let good: boolean;
    try {
      good = await checkCode(factors.map((f) => f.id), codeOf(e.currentTarget));
    } catch {
      setProblem(NO_CONNECTION);
      setBusy(false);
      return;
    }
    if (!good) setProblem("That code is wrong or has expired. Try the one showing now.");
    else {
      let failed = "";
      for (const f of factors) {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
        if (error) failed = authMessage(error);
      }
      await supabase.auth.refreshSession();
      await load();
      setTurningOff(false);
      if (failed) setProblem(failed);
      else setNotice("Two-factor sign-in is off.");
    }
    setBusy(false);
  }

  const on = !!factors?.length;
  return (
    <section className="card narrow fields">
      <h2>Two-factor sign-in</h2>
      {!factors ? (
        !problem && <p className="muted">Checking…</p>
      ) : (
        <p>
          <strong>{on ? "On." : "Off."}</strong>{" "}
          {on ? "Signing in asks for a code from your authenticator app." : "Add a second step: a code from an authenticator app on your phone."}
        </p>
      )}
      {on && (
        <ul>
          {factors.map((f, i) => (
            <li key={f.id}>
              {i === 0 ? "Authenticator" : "Backup authenticator"}, added {new Date(f.created_at).toLocaleDateString("en-US", { dateStyle: "medium" })}
            </li>
          ))}
        </ul>
      )}

      {setup ? (
        <form className="fields" onSubmit={confirmSetup}>
          <p>Scan this with your authenticator app, then type the code it shows.</p>
          <img className="qr" src={setup.qr} alt="QR code for your authenticator app" />
          <p>
            Cannot scan it? Enter this secret in the app instead: <code className="secret">{setup.secret}</code>
          </p>
          <CodeField />
          <div className="row">
            <button className="primary" disabled={busy}>
              Verify
            </button>
            <button type="button" onClick={() => void cancel()}>
              Cancel
            </button>
          </div>
        </form>
      ) : turningOff ? (
        <form className="fields" onSubmit={turnOff}>
          <p>Type a current code to turn two-factor sign-in off.</p>
          <CodeField />
          <div className="row">
            <button className="danger" disabled={busy}>
              Turn off
            </button>
            <button type="button" onClick={start}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        factors && (
          <div className="row">
            {factors.length < 2 && (
              <button className={on ? "" : "primary"} disabled={busy} onClick={() => void begin()}>
                <ShieldCheck aria-hidden />
                {on ? "Add a backup authenticator" : "Turn on"}
              </button>
            )}
            {on && (
              <button
                onClick={() => {
                  start();
                  setTurningOff(true);
                }}
              >
                <ShieldOff aria-hidden />
                Turn off
              </button>
            )}
          </div>
        )
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}

export default function SecuritySettings() {
  const [password, setPassword] = useState({ message: "", bad: false });
  const [others, setOthers] = useState("");

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const element = e.currentTarget;
    const form = new FormData(element);
    const next = String(form.get("password"));
    if (next !== String(form.get("confirm"))) return setPassword({ message: "The two passwords do not match.", bad: true });
    const { error } = await supabase.auth.updateUser({ password: next });
    if (!error) element.reset();
    setPassword(error ? { message: authMessage(error), bad: true } : { message: "Your password was changed.", bad: false });
  }

  return (
    <>
      <form className="card narrow fields" onSubmit={changePassword}>
        <h2>Password</h2>
        <label>
          New password
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <label>
          Confirm new password
          <input name="confirm" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <button>
          <KeyRound aria-hidden />
          Change password
        </button>
        {password.message && (
          <p className={password.bad ? "error" : ""} role="status">
            {password.message}
          </p>
        )}
      </form>
      <TwoFactor />
      <section className="card narrow">
        <h2>Other devices</h2>
        <p className="muted">Signs you out everywhere except here. An open page elsewhere can keep working for up to an hour.</p>
        <button
          onClick={async () => {
            const { error } = await supabase.auth.signOut({ scope: "others" });
            setOthers(error ? (isNetworkError(error) ? NO_CONNECTION : "That did not work. Try again.") : "Your other devices are signed out.");
          }}
        >
          <MonitorX aria-hidden />
          Sign out other devices
        </button>
        {others && <p role="status">{others}</p>}
      </section>
    </>
  );
}
