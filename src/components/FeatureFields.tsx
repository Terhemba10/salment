"use client";
import { Details } from "@/lib/details";
import { FEATURES, isOn } from "@/lib/features";

/** The first-time questions, also used on the Account page. */
export default function FeatureFields({ details }: { details: Details }) {
  return (
    <>
      <label>
        What business do you run?
        <input name="business" defaultValue={details.business} maxLength={100} placeholder="For example: IT support, bakery, salon" />
      </label>
      <fieldset>
        <legend>Show these</legend>
        <p className="muted">Customers and the dashboard are always shown. Hiding something never deletes it.</p>
        <div className="feature-list">
          {FEATURES.map(([key, label]) => (
            <label key={key} className="check">
              <input type="checkbox" name="show" value={key} defaultChecked={isOn(details, key)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

export function readFeatures(form: FormData): Pick<Details, "business" | "hidden" | "setupDone"> {
  const shown = form.getAll("show");
  return { business: String(form.get("business") ?? "").trim(), hidden: FEATURES.map(([k]) => k).filter((k) => !shown.includes(k)), setupDone: true };
}
