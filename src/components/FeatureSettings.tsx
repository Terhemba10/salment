"use client";
import { Save } from "lucide-react";
import { useState } from "react";
import { Details } from "@/lib/details";
import { saveDetails } from "@/lib/store";
import FeatureFields, { readFeatures } from "./FeatureFields";
import { SAVED } from "./ProfileSettings";

export default function FeatureSettings({ details }: { details: Details }) {
  const [message, setMessage] = useState("");
  async function save(next: Details) {
    setMessage("Saving…");
    setMessage(SAVED[await saveDetails(next)]);
  }
  return (
    <>
      <form
        className="card narrow fields"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ ...details, ...readFeatures(new FormData(e.currentTarget)) });
        }}
      >
        <h2>Features</h2>
        <FeatureFields details={details} />
        <button className="primary">
          <Save aria-hidden />
          Save features
        </button>
        {message && <p role="status">{message}</p>}
      </form>
      <section className="card narrow">
        <h2>AI agent</h2>
        <label className="check">
          <input type="checkbox" checked={!details.agentOff} onChange={(e) => void save({ ...details, agentOff: !e.target.checked, setupDone: true })} />
          Use the AI agent
        </label>
        <p className="muted">When off, the Agent page and message drafting are hidden and nothing is sent to the AI.</p>
      </section>
    </>
  );
}
