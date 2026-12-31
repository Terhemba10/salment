"use client";
import { PenLine, SearchX } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import DraftEditor from "@/components/DraftEditor";
import Empty from "@/components/Empty";
import { Channel, CHANNELS, Draft, draftRequest, requestDraft } from "@/lib/draft";
import { useData, useDetails } from "@/lib/store";

function DraftMessage() {
  const id = useSearchParams().get("deal") ?? "";
  const data = useData();
  const details = useDetails();
  const [channel, setChannel] = useState<Channel>("WhatsApp");
  const [result, setResult] = useState<{ channel: Channel; draft: Draft } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!data || !details) return <p className="muted">Loading…</p>;
  if (details.agentOff)
    return (
      <div className="card">
        <p>
          The AI is turned off, so messages cannot be drafted. You can turn it on in <Link href="/account">Account</Link>, Features.
        </p>
      </div>
    );
  const deal = data.deals.find((d) => d.id === id);
  if (!deal)
    return (
      <div className="card">
        <Empty icon={SearchX}>
          That deal was not found. <Link href="/deals">Back to deals</Link>
        </Empty>
      </div>
    );

  async function write() {
    const request = draftRequest(data!, id, channel);
    if (!request) return;
    setBusy(true);
    setProblem("");
    try {
      setResult({ channel, draft: await requestDraft(request) });
    } catch (e) {
      const message = (e as Error).message;
      setProblem(message.includes("still works") ? message : `${message} The rest of the app still works.`);
    }
    setBusy(false);
  }

  return (
    <>
      <div className="head">
        <h1>Draft message</h1>
        <Link href="/deals">Back to deals</Link>
      </div>
      <section className="card narrow">
        <h2>{deal.name}</h2>
        <p className="muted">
          Written by Google Gemini from this deal&apos;s details and the customer&apos;s latest notes, which are sent to Google. It may use them to improve its products.
        </p>
        <div className="row">
          <div className="tabs" role="group" aria-label="Kind of message">
            {CHANNELS.map((c) => (
              <button key={c} aria-pressed={channel === c} onClick={() => setChannel(c)}>
                {c}
              </button>
            ))}
          </div>
          <button className="primary" disabled={busy} onClick={() => void write()}>
            <PenLine aria-hidden />
            {busy ? "Writing…" : result ? "Write again" : "Write message"}
          </button>
        </div>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        {result && <DraftEditor dealId={id} channel={result.channel} draft={result.draft} onChange={(draft) => setResult({ ...result, draft })} />}
      </section>
    </>
  );
}

export default function DraftPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <DraftMessage />
    </Suspense>
  );
}
