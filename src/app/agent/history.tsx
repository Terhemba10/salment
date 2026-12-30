"use client";
import { History as HistoryIcon, X } from "lucide-react";
import { Fragment, useState } from "react";
import { deleteChat, listChats, openChat, SavedChat } from "@/lib/agent-chat";
import { dayLabel, timeLabel } from "@/lib/when";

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
        <HistoryIcon aria-hidden />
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
          {chats?.map((c, i) => (
            <Fragment key={c.id}>
              {(i === 0 || dayLabel(chats[i - 1].updated_at) !== dayLabel(c.updated_at)) && <p className="day">{dayLabel(c.updated_at)}</p>}
              <div className="entry">
                <button disabled={busy} onClick={() => void run(async () => (await openChat(c.id), setOpen(false)))}>
                  <span>{c.title}</span>
                  <span className="muted">{timeLabel(c.updated_at)}</span>
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  aria-label={`Delete chat: ${c.title}`}
                  onClick={() => confirm("Delete this chat from your history?") && void run(async () => (await deleteChat(c.id), await refresh()))}
                >
                  <X aria-hidden />
                </button>
              </div>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
