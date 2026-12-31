"use client";
/* eslint-disable @next/next/no-img-element -- the logo is a data URL, which next/image cannot improve */
import { Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { Details, MAX_LOGO, oldQuoteBusiness } from "@/lib/details";
import { phoneError } from "@/lib/phone";
import { getData, saveDetails, setData, useAccount } from "@/lib/store";
import { CURRENCIES, Currency, Data } from "@/lib/types";
import { SAVED } from "./ProfileSettings";

/** Shrinks a picture until it is small enough to save with the settings. */
async function smallLogo(file: File): Promise<string | null> {
  const image = await createImageBitmap(file);
  for (const size of [320, 200, 120]) {
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/png");
    if (url.length <= MAX_LOGO) return url;
  }
  return null;
}

export default function BusinessSettings({ data, details }: { data: Data; details: Details }) {
  const { userId } = useAccount();
  // Start from what was typed on quotes before, so that nothing has to be entered twice.
  const [old] = useState(() => oldQuoteBusiness(userId || "guest"));
  const [logo, setLogo] = useState(details.logo);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const blank = !details.businessName && !details.address && !details.email && !details.businessPhone;

  async function choose(file: File | undefined) {
    if (!file) return;
    setProblem("");
    try {
      const url = await smallLogo(file);
      if (url) setLogo(url);
      else setProblem("That picture is too detailed to use as a logo. Try a simpler one.");
    } catch {
      setProblem("That file could not be read as a picture. Use a PNG, JPEG or WebP.");
    }
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const target = get("target") === "" ? null : Number(get("target"));
    if (target !== null && !(target > 0)) return setProblem("The monthly target must be more than 0, or left empty.");
    const wrong = phoneError(get("businessPhone"));
    if (wrong) return setMessage(""), setProblem(wrong);
    setProblem("");
    setMessage("Saving…");
    const currency = get("currency") as Currency;
    if (currency !== getData().currency) setData({ ...getData(), currency });
    const where = await saveDetails({
      ...details,
      logo,
      target,
      businessName: get("businessName"),
      address: get("address"),
      email: get("email"),
      businessPhone: get("businessPhone"),
    });
    setMessage(where === "browser" && userId ? "Saved in this browser only, because the account database has not been updated for these details yet." : SAVED[where]);
  }

  return (
    <form className="card narrow fields" onSubmit={save}>
      <h2>Your business</h2>
      <p className="muted">Used on your quotes. The target is shown on Reports.</p>
      <label>
        Business name
        <input name="businessName" defaultValue={details.businessName || old.business} maxLength={100} autoComplete="organization" />
      </label>
      <div className="logo-field">
        <label>
          Logo
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void choose(e.target.files?.[0])} />
        </label>
        {logo && (
          <div className="row">
            <img className="logo-preview" src={logo} alt="Your logo" />
            <button type="button" onClick={() => setLogo("")}>
              <Trash2 aria-hidden />
              Remove logo
            </button>
          </div>
        )}
      </div>
      <label>
        Address
        <textarea name="address" rows={3} defaultValue={blank ? old.contact.slice(0, 200) : details.address} maxLength={200} />
      </label>
      <label>
        Email
        <input name="email" type="email" defaultValue={details.email} maxLength={100} />
      </label>
      <label>
        Phone
        <input name="businessPhone" type="tel" defaultValue={details.businessPhone} maxLength={50} />
      </label>
      <label>
        Currency
        <select name="currency" defaultValue={data.currency}>
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <p className="muted">Changing the currency changes how amounts are shown. It does not convert them.</p>
      <label>
        Monthly sales target
        <input name="target" type="number" min="0" step="any" defaultValue={details.target ?? ""} />
      </label>
      <button className="primary">
        <Save aria-hidden />
        Save business
      </button>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
