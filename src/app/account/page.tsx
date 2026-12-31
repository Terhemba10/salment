"use client";
import { useState } from "react";
import BusinessSettings from "@/components/BusinessSettings";
import DataSettings from "@/components/DataSettings";
import FeatureSettings from "@/components/FeatureSettings";
import ProfileSettings from "@/components/ProfileSettings";
import SecuritySettings from "@/components/SecuritySettings";
import { useAccount, useData, useDetails } from "@/lib/store";

export default function AccountPage() {
  const { userId } = useAccount();
  const data = useData();
  const details = useDetails();
  const [tab, setTab] = useState("Profile");
  const tabs = ["Profile", "Business", "Features", ...(userId ? ["Security"] : []), "Data"];
  const shown = tabs.includes(tab) ? tab : "Profile";
  return (
    <>
      <div className="head">
        <h1>Account</h1>
      </div>
      <div className="tabs account-tabs" role="group" aria-label="Settings">
        {tabs.map((t) => (
          <button key={t} aria-pressed={t === shown} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {shown === "Security" ? (
        <SecuritySettings />
      ) : !data || !details ? (
        <p className="muted">Loading…</p>
      ) : shown === "Profile" ? (
        <ProfileSettings details={details} />
      ) : shown === "Business" ? (
        <BusinessSettings data={data} details={details} />
      ) : shown === "Features" ? (
        <FeatureSettings details={details} />
      ) : (
        <DataSettings data={data} details={details} />
      )}
    </>
  );
}
