"use client";
import { Download, RotateCcw, Trash2 } from "lucide-react";
import { resetChat } from "@/lib/agent-chat";
import { emptyData, todayISO } from "@/lib/data";
import { Details } from "@/lib/details";
import { exampleData } from "@/lib/examples";
import { setData } from "@/lib/store";
import { Data } from "@/lib/types";

export default function DataSettings({ data, details }: { data: Data; details: Details }) {
  function replace(next: Data, question: string) {
    if (!confirm(question)) return;
    resetChat();
    setData(next);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...data, details }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `salment-records-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <section className="card narrow">
        <h2>Download</h2>
        <p className="muted">All your customers, contacts, deals, notes and business details in one file. For a spreadsheet, use Export CSV on each list.</p>
        <button onClick={download}>
          <Download aria-hidden />
          Download all records
        </button>
      </section>
      <section className="card narrow">
        <h2>Start again</h2>
        <div className="row">
          <button className="danger" onClick={() => replace(emptyData(data.currency), "Delete ALL customers, contacts and deals? This cannot be undone. Download your records first if you want a copy.")}>
            <Trash2 aria-hidden />
            Clear all records
          </button>
          <button onClick={() => replace({ ...exampleData(), currency: data.currency }, "Replace everything here with the example records? Your current records will be deleted.")}>
            <RotateCcw aria-hidden />
            Restore examples
          </button>
        </div>
      </section>
    </>
  );
}
