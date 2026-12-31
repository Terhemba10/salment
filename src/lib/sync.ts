// What a change means for an account's rows in the database. Pure logic, so it can be tested.
// A deleted invoice leaves a row holding only its number, so that the number is never used again;
// the unique index of 3_more_records.sql then holds that even across devices.
import { newId, norm } from "./data";
import { AnyKind, Data, EXTRA_KINDS } from "./types";

const KINDS: AnyKind[] = ["customer", "contact", "deal", ...EXTRA_KINDS];
export type Row = { id: string; kind: AnyKind; body: unknown };

export function rowChanges(before: Data, after: Data, extras: boolean): { rows: Row[]; gone: string[] } {
  const rows: Row[] = [];
  const gone: string[] = [];
  const marked = new Set<string>(); // numbers that keep the row of the invoice that had them
  for (const kind of extras ? KINDS : KINDS.slice(0, 3)) {
    const old = new Map<string, { id: string; name: string }>(before[`${kind}s`].map((r) => [r.id, r]));
    for (const r of after[`${kind}s`]) if (JSON.stringify(old.get(r.id)) !== JSON.stringify(r)) rows.push({ id: r.id, kind, body: r });
    const kept = new Set(after[`${kind}s`].map((r) => r.id));
    for (const [id, r] of old) {
      if (kept.has(id)) continue;
      if (kind !== "invoice") gone.push(id);
      else {
        marked.add(norm(r.name));
        rows.push({ id, kind, body: { id, name: r.name, deleted: true } });
      }
    }
  }
  if (extras) {
    const known = new Set(before.retired.map(norm));
    for (const name of after.retired) {
      if (known.has(norm(name)) || marked.has(norm(name))) continue;
      const id = newId();
      rows.push({ id, kind: "invoice", body: { id, name, deleted: true } });
    }
  }
  return { rows, gone };
}

/** Sorts stored rows into records, and the numbers of deleted invoices. */
export function addRows(data: Data, rows: { kind: string; body: unknown }[]) {
  for (const row of rows) {
    const body = row.body as { name?: unknown; deleted?: unknown } | null;
    if (row.kind === "invoice" && body?.deleted === true) {
      if (typeof body.name === "string") data.retired.push(body.name);
    } else (data[`${row.kind as AnyKind}s`] as unknown[] | undefined)?.push(body);
  }
}
