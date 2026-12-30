"use client";
import { RotateCcw, Trash2 } from "lucide-react";
import { resetChat } from "@/lib/agent-chat";
import { emptyData } from "@/lib/data";
import { exampleData } from "@/lib/examples";
import { setData, useData } from "@/lib/store";
import { CURRENCIES, Currency } from "@/lib/types";

export default function Settings() {
  const data = useData();
  if (!data) return <p className="muted">Loading…</p>;

  function replace(next: ReturnType<typeof emptyData>, question: string) {
    if (!confirm(question)) return;
    resetChat();
    setData(next);
  }

  return (
    <section className="card narrow">
      <h2>Settings and data</h2>
      <div className="row">
        <label className="inline">
          Currency
          <select value={data.currency} onChange={(e) => setData({ ...data, currency: e.target.value as Currency })}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button className="danger" onClick={() => replace(emptyData(data.currency), "Delete ALL customers, contacts and deals? This cannot be undone. Export CSV files first if you want a copy.")}>
          <Trash2 aria-hidden />
          Clear all records
        </button>
        <button onClick={() => replace({ ...exampleData(), currency: data.currency }, "Replace everything here with the example records? Your current records will be deleted.")}>
          <RotateCcw aria-hidden />
          Restore examples
        </button>
      </div>
      <p className="muted">Changing the currency changes how amounts are shown. It does not convert them.</p>
    </section>
  );
}
