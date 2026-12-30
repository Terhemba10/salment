"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { answer, Item, resetChat, send, useChat } from "@/lib/agent-chat";
import { useAccount } from "@/lib/store";
import Composer from "./composer";
import History from "./history";

const SUGGESTIONS = ["Summarise the pipeline", "Which follow-ups are overdue?", "Add a customer called Example Print Shop with a contact Example Pat Lee"];

function ProposalCard({ item }: { item: Extract<Item, { type: "proposal" }> }) {
  const { proposal, status } = item;
  return (
    <div className={`card proposal${proposal.destructive ? " destructive" : ""}`}>
      <h2>{proposal.title}</h2>
      {proposal.sections.map((section) => (
        <div key={section.heading}>
          <p className="muted">{section.heading}</p>
          <dl>
            {section.fields.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>
                  {f.before !== undefined && (
                    <>
                      <del>{f.before}</del> →{" "}
                    </>
                  )}
                  {f.after}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      {status === "pending" ? (
        <div className="row">
          <button className={proposal.destructive ? "danger solid" : "primary"} onClick={() => answer(true)}>
            Approve
          </button>
          <button onClick={() => answer(false)}>Cancel</button>
        </div>
      ) : (
        <p className="status">{status === "saved" ? "✓ Approved and saved" : status === "cancelled" ? "Cancelled. Nothing changed." : "Records changed meanwhile. Nothing saved."}</p>
      )}
    </div>
  );
}

export default function Agent() {
  const { items, busy, waiting } = useChat();
  const end = useRef<HTMLDivElement>(null);
  const { known, userId } = useAccount();
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [items.length, busy]);

  return (
    <div className="agent">
      <div className="head">
        <h1>Agent</h1>
        <div className="row">
          {userId && <History key={userId} busy={busy} />}
          <button onClick={resetChat} disabled={!items.length}>
            New chat
          </button>
        </div>
      </div>
      <p className="notice">
        <strong>Do not enter sensitive data.</strong> Your messages, files, voice notes, and any records the agent looks up to answer them, are sent to Google’s Gemini API on its free tier, where Google may use them to improve its products. Nothing changes until you press Approve.
      </p>
      {known && !userId && (
        <p className="muted">
          <Link href="/account">Sign in</Link> to keep your records and chat history.
        </p>
      )}
      <div className="chat" aria-live="polite">
        {items.length === 0 && (
          <div className="suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => void send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {items.map((item, i) =>
          item.type === "proposal" ? (
            <ProposalCard key={i} item={item} />
          ) : (
            <p key={i} className={`bubble ${item.type}`}>
              {item.text}
            </p>
          ),
        )}
        {busy && !waiting && <p className="bubble agent muted">Working…</p>}
        <div ref={end} />
      </div>
      <Composer busy={busy} waiting={waiting} />
    </div>
  );
}
