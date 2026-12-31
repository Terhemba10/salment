"use client";
import { LogIn, LogOut, Save } from "lucide-react";
import { useState } from "react";
import { Details } from "@/lib/details";
import { phoneError } from "@/lib/phone";
import { leaveGuest, saveDetails, signOut, useAccount } from "@/lib/store";
import ThemeSwitch from "./ThemeSwitch";

export const SAVED = {
  account: "Saved to your account.",
  browser: "Saved in this browser.",
  failed: "That could not be saved. Check your connection and try again.",
};

export default function ProfileSettings({ details }: { details: Details }) {
  const { userId, email } = useAccount();
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const phone = String(form.get("phone")).trim();
    setProblem(phoneError(phone));
    if (phoneError(phone)) return setMessage("");
    setMessage("Saving…");
    setMessage(SAVED[await saveDetails({ ...details, name: String(form.get("name")).trim(), phone })]);
  }

  return (
    <>
      <section className="card narrow account">
        {userId ? (
          <>
            <p>
              Signed in as <strong>{email}</strong>
            </p>
            <p className="muted">Your customers, contacts, deals and chat history are saved in your account. Only you can see them.</p>
            <button onClick={() => void signOut()}>
              <LogOut aria-hidden />
              Sign out
            </button>
          </>
        ) : (
          <>
            <p>You are using Salment without an account.</p>
            <p className="muted">Your records are saved only in this browser. Sign in to keep them in your account.</p>
            <button className="primary" onClick={leaveGuest}>
              <LogIn aria-hidden />
              Sign in or create an account
            </button>
          </>
        )}
      </section>
      <form className="card narrow fields" onSubmit={save}>
        <h2>Your profile</h2>
        <label>
          Name
          <input name="name" defaultValue={details.name} maxLength={100} autoComplete="name" />
        </label>
        <label>
          Phone
          <input name="phone" type="tel" defaultValue={details.phone} maxLength={50} autoComplete="tel" />
        </label>
        <button className="primary">
          <Save aria-hidden />
          Save profile
        </button>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        {message && <p role="status">{message}</p>}
      </form>
      <section className="card narrow">
        <h2>Appearance</h2>
        <div className="row">
          <ThemeSwitch />
          <span className="muted">Light or dark. This is remembered on each device.</span>
        </div>
      </section>
    </>
  );
}
