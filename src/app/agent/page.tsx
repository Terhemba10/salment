"use client";
import { CalendarClock, ChartColumn, Check, ListTodo, Package, Receipt, SquarePen, UserPlus, Wallet, X } from "lucide-react";
import Image from "next/image";
import { Fragment, useEffect } from "react";
import DraftEditor from "@/components/DraftEditor";
import TableCard from "@/components/TableCard";
import { answer, editDraft, Item, resetChat, useChat } from "@/lib/agent-chat";
import { isOn } from "@/lib/features";
import { leaveGuest, useAccount, useDetails } from "@/lib/store";
import Link from "next/link";
import { dayLabel, timeLabel } from "@/lib/when";
import Composer, { FILL_EVENT } from "./composer";
import History from "./history";

// Tapping one puts it in the message box, to be changed or sent.
const SUGGESTIONS = [
  ["Who owes me money?", Wallet, "invoices"],
  ["What must I do today?", CalendarClock, "tasks"],
  ["Remind me to call Ahmed on Sunday", ListTodo, "tasks"],
  ["How much did I sell this month?", ChartColumn, "deals"],
  ["What is running out of stock?", Package, "products"],
  ["Add an expense of 20 for transport", Receipt, "expenses"],
  ["Add a customer called Example Print Shop", UserPlus, null],
] as const;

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
            <Check aria-hidden />
            Approve
          </button>
          <button onClick={() => answer(false)}>
            <X aria-hidden />
            Cancel
          </button>
        </div>
      ) : (
        <p className="status">
          {status === "saved" && <Check aria-hidden />}
          {status === "saved" ? "Approved and saved" : status === "cancelled" ? "Cancelled. Nothing changed." : "Records changed meanwhile. Nothing saved."}</p>
      )}
    </div>
  );
}

export default function Agent() {
  const { items, busy, waiting } = useChat();
  const { known, userId } = useAccount();
  const details = useDetails();
  useEffect(() => {
    // The very bottom of the page, so the message bar never covers the newest message or its buttons.
    if (items.length) window.scrollTo(0, document.documentElement.scrollHeight);
  }, [items.length, busy, waiting]);

  if (!details) return <p className="muted">Loading…</p>;
  if (details.agentOff)
    return (
      <div className="card">
        <p>
          The AI agent is turned off, and nothing is sent to it. You can turn it on in <Link href="/account">Account</Link>, Features. The rest of the app works as usual.
        </p>
      </div>
    );
  return (
    <div className="agent">
      <div className="head">
        <h1>Agent</h1>
        <div className="row">
          {userId && <History key={userId} busy={busy} />}
          <button onClick={resetChat} disabled={!items.length}>
            <SquarePen aria-hidden />
            New chat
          </button>
        </div>
      </div>
      <p className="muted ai-note">AI answers come from Google Gemini. Nothing changes until you press Approve.</p>
      {known && !userId && (
        <p className="muted">
          <button type="button" className="link" onClick={leaveGuest}>
            Sign in
          </button>{" "}
          to keep your records and chat history.
        </p>
      )}
      <div className="chat" aria-live="polite">
        {items.length === 0 && (
          <div className="welcome">
            <Image src="/logo.svg" alt="" width={64} height={64} />
            <p>Ask me about your business, or tell me what to add or change. Tap an example to start. I show every change for your approval first.</p>
            <div className="suggestions">
              {SUGGESTIONS.filter(([, , feature]) => !feature || isOn(details, feature)).map(([s, Icon]) => (
                <button key={s} onClick={() => window.dispatchEvent(new CustomEvent(FILL_EVENT, { detail: s }))}>
                  <Icon aria-hidden />
                  <span>{s}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {items.map((item, i) => {
          const day = item.at && dayLabel(item.at);
          const before = items[i - 1]?.at;
          return (
            <Fragment key={i}>
              {day && (!before || dayLabel(before) !== day) && <p className="day">{day}</p>}
              {item.type === "proposal" ? (
                <ProposalCard item={item} />
              ) : item.type === "table" ? (
                <TableCard table={item.table} />
              ) : item.type === "draft" ? (
                <div className="card">
                  <h2>{item.channel} draft</h2>
                  <DraftEditor dealId={item.dealId} channel={item.channel} draft={item.draft} onChange={(draft) => editDraft(i, draft)} />
                </div>
              ) : (
                <p className={`bubble ${item.type}`}>{item.text}</p>
              )}
              {item.at && item.type !== "notice" && (
                <time className={`when ${item.type}`} dateTime={item.at}>
                  {timeLabel(item.at)}
                </time>
              )}
            </Fragment>
          );
        })}
        {busy && !waiting && <p className="bubble agent muted">Working…</p>}
      </div>
      <Composer busy={busy} waiting={waiting} />
    </div>
  );
}
