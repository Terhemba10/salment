// Customer notes live inside the customer's record, so the database needs no change.
// Pure logic: no browser APIs, so it can be tested on its own.
import { todayISO } from "./data";
import { Customer, Note, NOTE_TYPES, NoteType } from "./types";

export const MAX_NOTES = 30;
export const MAX_NOTE_LENGTH = 300;
/** The database refuses a record of 20,000 bytes or more; this leaves room for later edits. */
export const MAX_RECORD_BYTES = 17_000;

const size = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

/** Newest first, for reading. */
export const notesOf = (c: Customer): Note[] => [...(c.notes ?? [])].sort((a, b) => b.at.localeCompare(a.at));

/** The customer with one more note. The oldest notes drop off past the limits. */
export function withNote(customer: Customer, note: Note): Customer {
  const notes = [...(customer.notes ?? []), { ...note, text: note.text.trim().slice(0, MAX_NOTE_LENGTH) }]
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-MAX_NOTES);
  while (notes.length > 1 && size({ ...customer, notes }) > MAX_RECORD_BYTES) notes.shift();
  return { ...customer, notes };
}

export const withoutNote = (customer: Customer, id: string): Customer => ({ ...customer, notes: (customer.notes ?? []).filter((n) => n.id !== id) });

/** YYYY-MM-DDTHH:MM in the visitor's time, as date-and-time fields use it. */
export function localStamp(date: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${todayISO(date)}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

export const validNotes = (v: unknown) =>
  v === undefined ||
  (Array.isArray(v) &&
    v.every((n: Note) => n && typeof n.id === "string" && typeof n.at === "string" && typeof n.text === "string" && NOTE_TYPES.includes(n.type as NoteType)));
