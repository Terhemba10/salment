"use client";
import { NotebookPen, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Empty from "./Empty";
import { newId } from "@/lib/data";
import { localStamp, MAX_NOTE_LENGTH, MAX_NOTES, notesOf, withNote, withoutNote } from "@/lib/notes";
import { commit, getData } from "@/lib/store";
import { Customer, NOTE_TYPES, NoteType } from "@/lib/types";

/** The timeline of calls, visits and messages shown under a customer's details. */
export default function Notes({ customer }: { customer: Customer }) {
  const [problem, setProblem] = useState("");
  const latest = () => getData().customers.find((c) => c.id === customer.id);
  const save = (record: Customer) => commit([{ op: "save", kind: "customer", record }]);

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const text = String(values.get("text") ?? "").trim();
    const when = new Date(String(values.get("at") ?? ""));
    const old = latest();
    if (!old) return;
    if (!text) return setProblem("Write the note first.");
    if (Number.isNaN(when.getTime())) return setProblem("Enter the date and time.");
    const id = newId();
    const record = withNote(old, { id, at: when.toISOString(), type: String(values.get("type")) as NoteType, text });
    if (!record.notes!.some((n) => n.id === id)) return setProblem("The notes are full and this one is older than all of them. Delete a note first.");
    setProblem("");
    if (save(record)) form.reset();
  }

  function remove(id: string) {
    const old = latest();
    if (old && confirm("Delete this note? This cannot be undone.")) save(withoutNote(old, id));
  }

  const notes = notesOf(customer);
  return (
    <section className="notes">
      <h2>Notes ({notes.length})</h2>
      <form onSubmit={add}>
        <div className="row">
          <select name="type" aria-label="Kind of note">
            {NOTE_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <input type="datetime-local" name="at" aria-label="Date and time" defaultValue={localStamp(new Date())} required />
        </div>
        <textarea name="text" aria-label="Note" rows={3} maxLength={MAX_NOTE_LENGTH} placeholder="What was said or done" />
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <div className="row">
          <button>
            <Plus aria-hidden />
            Add note
          </button>
          <span className="muted count">
            Up to {MAX_NOTE_LENGTH} characters. The latest {MAX_NOTES} are kept (fewer if they are very long).
          </span>
        </div>
      </form>
      {notes.length === 0 && <Empty icon={NotebookPen}>No notes yet. Add one after your next call or visit.</Empty>}
      <ul className="list">
        {notes.map((n) => (
          <li key={n.id}>
            <span className="muted">
              {n.type} · {new Date(n.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </span>
            <span className="note-text">{n.text}</span>
            <button type="button" className="link danger" onClick={() => remove(n.id)}>
              <Trash2 aria-hidden />
              Delete note
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
