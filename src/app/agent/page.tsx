"use client";
import { useEffect, useRef, useState } from "react";
import { answer, Item, resetChat, send, useChat } from "@/lib/agent-chat";
import { MAX_RECORD_SECONDS } from "@/lib/attachment-rules";
import { Attachment, fromFile, fromRecording } from "@/lib/attachments";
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

  const [file, setFile] = useState<Attachment | null>(null);
  const [problem, setProblem] = useState("");
  const [recording, setRecording] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  // Leaving the page must switch the microphone off.
  useEffect(
    () => () => {
      const r = recorder.current;
      if (r && r.state !== "inactive") {
        r.onstop = null;
        r.stop();
        r.stream.getTracks().forEach((t) => t.stop());
      }
    },
    [],
  );

  function submit(message: string, attached: Attachment | null = null) {
    if (busy || recording || (!message.trim() && !attached)) return;
    setText("");
    setFile(null);
    setProblem("");
    void send(message, attached ?? undefined).then((ok) => {
      if (ok) return;
      // Put it back so it can be sent again without choosing or recording it twice.
      setText((now) => now || message);
      setFile((now) => now ?? attached);
    });
  }

  async function prepare(make: () => Promise<Attachment>) {
    setProblem("");
    try {
      setFile(await make());
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  async function record() {
    setProblem("");
    if (recorder.current?.state === "recording") return recorder.current.stop();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setProblem("The microphone could not be used. Allow microphone access in your browser, then try again.");
    }
    const chunks: Blob[] = [];
    const r = new MediaRecorder(stream);
    const limit = setTimeout(() => r.state === "recording" && r.stop(), MAX_RECORD_SECONDS * 1000);
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => {
      clearTimeout(limit);
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
      void prepare(() => fromRecording(new Blob(chunks, { type: r.mimeType })));
    };
    recorder.current = r;
    r.start();
    setRecording(true);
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
        <strong>Do not enter sensitive data.</strong> Your messages, files, voice notes, and any records the agent looks up to answer them, are sent to Google’s Gemini API on its free tier, where Google may use them to improve its products. Nothing changes until you press Approve.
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
          submit(text, file);
        }}
      >
        <div className="row tools">
          <input
            ref={picker}
            type="file"
            hidden
            accept="image/*,application/pdf,text/plain,text/csv,.csv,.txt,.md"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = "";
              if (chosen) void prepare(() => fromFile(chosen));
            }}
          />
          <button type="button" onClick={() => picker.current?.click()} disabled={busy || recording}>
            Attach file
          </button>
          <button type="button" onClick={() => void record()} disabled={busy && !recording} aria-pressed={recording}>
            {recording ? "Stop recording" : "Record voice note"}
          </button>
          {recording && <span className="overdue">Recording… up to {MAX_RECORD_SECONDS} seconds</span>}
          {file && (
            <span className="chip">
              {file.mimeType.startsWith("audio/") ? <audio controls src={`data:${file.mimeType};base64,${file.data}`} /> : file.name}
              <button type="button" onClick={() => setFile(null)} aria-label="Remove attachment">
                ✕
              </button>
            </span>
          )}
          {problem && (
            <span className="error" role="alert">
              {problem}
            </span>
          )}
        </div>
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
              submit(text, file);
            }
          }}
        />
        <button className="primary" disabled={busy || recording || (!text.trim() && !file)}>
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
