"use client";
import { useEffect, useRef, useState } from "react";
import { answer, Item, resetChat, send, useChat } from "@/lib/agent-chat";
import { MAX_MESSAGE_LENGTH } from "@/lib/types";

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
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [items.length, busy]);

  function submit(message: string) {
    if (busy || !message.trim()) return;
    setText("");
    void send(message);
  }

  return (
    <div className="agent">
      <div className="head">
        <h1>Agent</h1>
        <button onClick={resetChat} disabled={!items.length}>
          New chat
        </button>
      </div>
      <p className="notice">
        <strong>Do not enter sensitive data.</strong> Your messages, and any records the agent looks up to answer them, are sent to Google’s Gemini API on its free tier, where Google may use them to improve its products. Nothing changes until you press Approve.
      </p>
      <div className="chat" aria-live="polite">
        {items.length === 0 && (
          <div className="suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => submit(s)}>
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
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_MESSAGE_LENGTH}
          rows={2}
          aria-label="Message"
          placeholder={waiting ? "Press Approve or Cancel above first" : "Ask about your customers and deals"}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit(text);
            }
          }}
        />
        <button className="primary" disabled={busy || !text.trim()}>
          Send
        </button>
        <span className="muted count">
          {text.length}/{MAX_MESSAGE_LENGTH}
          {text.length >= MAX_MESSAGE_LENGTH && " — that is the longest message allowed"}
        </span>
      </form>
    </div>
  );
}
