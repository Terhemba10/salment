"use client";
import { MessageCircle, Copy, Mail } from "lucide-react";
import { useState } from "react";
import { Channel, Draft, mailtoUrl, recipient, whatsappUrl } from "@/lib/draft";
import { useData } from "@/lib/store";

/** A draft the visitor can change, then copy or open in their own app. Nothing is sent from here. */
export default function DraftEditor({ dealId, channel, draft, onChange }: { dealId: string; channel: Channel; draft: Draft; onChange: (draft: Draft) => void }) {
  const data = useData();
  const [copied, setCopied] = useState("");
  const to = data ? recipient(data, dealId) : { name: "", phone: "", email: "" };

  async function copy() {
    try {
      await navigator.clipboard.writeText([draft.subject, draft.text].filter(Boolean).join("\n\n"));
      setCopied("Copied.");
    } catch {
      setCopied("Could not copy. Select the text and copy it yourself.");
    }
  }

  const change = (next: Draft) => {
    setCopied("");
    onChange(next);
  };

  return (
    <div className="draft-editor">
      {channel === "Email" && (
        <label>
          Subject
          <input value={draft.subject} maxLength={200} onChange={(e) => change({ ...draft, subject: e.target.value })} />
        </label>
      )}
      <label>
        Message
        <textarea rows={7} value={draft.text} maxLength={1500} onChange={(e) => change({ ...draft, text: e.target.value })} />
      </label>
      <div className="row">
        <button type="button" onClick={() => void copy()}>
          <Copy aria-hidden />
          Copy
        </button>
        <a className="button" href={whatsappUrl(to.phone, draft.text)} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden />
          Open in WhatsApp
        </a>
        <a className="button" href={mailtoUrl(to.email, draft.subject, draft.text)}>
          <Mail aria-hidden />
          Open in email
        </a>
        <span className="muted" role="status">
          {copied}
        </span>
      </div>
      <p className="muted count">
        {to.name ? `For ${to.name}. ` : "This deal has no contact. "}Check it before you send it. Salment never sends messages.
        {to.phone && !to.phone.trim().startsWith("+") && " The phone number has no country code, so pick the chat in WhatsApp."}
      </p>
    </div>
  );
}
