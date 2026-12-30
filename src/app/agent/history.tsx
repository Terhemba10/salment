"use client";
import { useState } from "react";
import { deleteChat, listChats, openChat, SavedChat } from "@/lib/agent-chat";

/** Earlier chats saved in this account. */
export default function History({ busy }: { busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<SavedChat[] | null>(null);
  const [problem, setProblem] = useState("");

  async function run(task: () => Promise<unknown>) {
    setProblem("");
    try {
      await task();
    } catch (e) {
      setProblem((e as Error).message);
    }
  }
  const refresh = () => run(async () => setChats(await listChats()));

  return (
    <div className="history" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open) void refresh();
        }}
      >
        History
      </button>
      {open && (
        <div className="panel">
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          {!chats && !problem && <p className="muted">Loading…</p>}
          {chats?.length === 0 && <p className="muted">No earlier chats yet.</p>}
          {chats?.map((c) => (
            <div key={c.id} className="entry">
              <button disabled={busy} onClick={() => void run(async () => (await openChat(c.id), setOpen(false)))}>
                <span>{c.title}</span>
                <span className="muted">{new Date(c.updated_at).toLocaleString()}</span>
              </button>
              <button
                className="danger"
                disabled={busy}
                aria-label={`Delete chat: ${c.title}`}
                onClick={() => confirm("Delete this chat from your history?") && void run(async () => (await deleteChat(c.id), await refresh()))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
