"use client";
import { Download, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { resetChat } from "@/lib/agent-chat";
import { emptyData, todayISO } from "@/lib/data";
import { Details } from "@/lib/details";
import { exampleData } from "@/lib/examples";
import { saved, setData } from "@/lib/store";
import { Data } from "@/lib/types";

const CLEAR_WARNING =
  "Delete ALL customers and their notes, contacts, deals, tasks, products, invoices and expenses? This cannot be undone. Download your records first if you want a copy.\n\nYour business details and settings are kept.";

export default function DataSettings({ data, details }: { data: Data; details: Details }) {
  const [message, setMessage] = useState("");

  async function replace(next: Data, question: string, done: string) {
    if (!confirm(question)) return;
    setMessage("");
    resetChat();
    // A save that fails says so itself, so only success is announced here.
    if (setData(next) && (await saved())) setMessage(done);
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
        <p className="muted">All your customers, contacts, deals, tasks, products, invoices, expenses, notes and business details in one file. For a spreadsheet, use Export CSV on each list.</p>
        <button onClick={download}>
          <Download aria-hidden />
          Download all records
        </button>
      </section>
      <section className="card narrow">
        <h2>Start again</h2>
        <div className="row">
          <button className="danger" onClick={() => void replace(emptyData(data.currency), CLEAR_WARNING, "All records were deleted.")}>
            <Trash2 aria-hidden />
            Clear all records
          </button>
          <button onClick={() => void replace({ ...exampleData(), currency: data.currency }, "Replace everything here with the example records? Your current records will be deleted.", "The example records are back.")}>
            <RotateCcw aria-hidden />
            Restore examples
          </button>
        </div>
        {message && <p role="status">{message}</p>}
      </section>
    </>
  );
}
