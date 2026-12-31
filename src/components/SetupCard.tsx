"use client";
import { saveDetails, useData, useDetails } from "@/lib/store";
import { hasDetails } from "@/lib/details";
import { hasRecords, ownRecords } from "@/lib/data";
import FeatureFields, { readFeatures } from "./FeatureFields";

/** Offered only to someone who has added nothing yet. It can be skipped. */
export default function SetupCard() {
  const data = useData();
  const details = useDetails();
  if (!data || !details || details.setupDone || hasDetails(details) || hasRecords(ownRecords(data))) return null;
  return (
    <form
      className="card setup fields"
      onSubmit={(e) => {
        e.preventDefault();
        void saveDetails({ ...details, ...readFeatures(new FormData(e.currentTarget)) });
      }}
    >
      <h2>Set up Salment</h2>
      <FeatureFields details={details} />
      <div className="row">
        <button className="primary">Save</button>
        <button type="button" onClick={() => void saveDetails({ ...details, setupDone: true })}>
          Skip
        </button>
        <span className="muted">You can change this later in Account.</span>
      </div>
    </form>
  );
}
