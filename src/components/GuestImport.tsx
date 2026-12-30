"use client";
import { useState } from "react";
import { copyGuestRecords, skipGuestRecords, useGuestRecords } from "@/lib/store";

/** Offers to bring records added without an account into a new, empty account. */
export default function GuestImport() {
  const records = useGuestRecords();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!records) return null;
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  async function copy() {
    setBusy(true);
    setProblem("");
    if (!(await copyGuestRecords())) setProblem("They could not be copied. Check your connection and try again.");
    setBusy(false);
  }

  return (
    <section className="card">
      <h2>Bring your records into this account?</h2>
      <p>
        This browser has {count(records.customers.length, "customer")}, {count(records.contacts.length, "contact")} and {count(records.deals.length, "deal")} added without an account. Copy them only if they are yours.
      </p>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <div className="row">
        <button className="primary" disabled={busy} onClick={() => void copy()}>
          {busy ? "Copying…" : "Copy to my account"}
        </button>
        <button disabled={busy} onClick={skipGuestRecords}>
          No thanks
        </button>
      </div>
    </section>
  );
}
