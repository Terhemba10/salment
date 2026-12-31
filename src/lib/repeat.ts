// Repeating tasks and invoices. Pure logic.
// A copy's id comes from the original and its date, so making it twice (two tabs, two devices,
// opening the app again) gives the same record, never a second one. `made` moves past each date,
// so a copy that was deleted does not come back.
import { addDays, applyChanges, daysBetween, todayISO } from "./data";
import { invoiceChanges, nextNumber } from "./invoices";
import { Change, Data, Every, Invoice, Repeat, Task } from "./types";

export const EVERY: Every[] = ["weekly", "monthly", "yearly"];
const MOST_AT_ONCE = 24; // per original, so a very old date cannot flood the lists

/** The date `n` periods after `from`. The 31st becomes the month's last day when the month is shorter. */
export function occurrence(from: string, every: Every, n: number): string {
  if (every === "weekly") return addDays(from, 7 * n);
  const [y, m, d] = from.split("-").map(Number);
  const index = y * 12 + (m - 1) + (every === "monthly" ? n : 12 * n);
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** How many periods have already arrived. */
function passed(from: string, every: Every, today: string) {
  let n = 0;
  while (n < 6000 && occurrence(from, every, n + 1) <= today) n++;
  return n;
}

/**
 * The repeat to save from a form. Nothing is made for dates already gone: a new or changed repeat,
 * and one being resumed, carry on from the next date after today.
 */
export function setRepeat(old: Repeat | undefined, every: Every | "", from: string, paused: boolean, today = todayISO()): Repeat | undefined {
  if (!every) return undefined;
  const same = old && old.every === every && old.from === from;
  const made = !same ? passed(from, every, today) : old.paused && !paused ? Math.max(old.made, passed(from, every, today)) : old.made;
  return { every, from, made, ...(paused && { paused: true }) };
}

const copyId = (id: string, date: string) => `rep-${id}-${date}`.slice(0, 100);

/** Everything to save to create the copies that are due. */
export function dueCopies(data: Data, today = todayISO()): Change[] {
  const changes: Change[] = [];
  let now = data;
  const add = (next: Change[]) => {
    changes.push(...next);
    now = applyChanges(now, next);
  };
  const run = <T extends Task | Invoice>(original: T, copy: (date: string, id: string) => Change[], save: (r: T) => Change) => {
    const repeat = original.repeat;
    if (!repeat || repeat.paused) return;
    let made = repeat.made;
    for (let i = 0; i < MOST_AT_ONCE; i++) {
      const date = occurrence(repeat.from, repeat.every, made + 1);
      if (date > today) break;
      const id = copyId(original.id, date);
      const exists = now.tasks.some((t) => t.id === id) || now.invoices.some((x) => x.id === id);
      if (!exists) add(copy(date, id));
      made++;
    }
    if (made !== repeat.made) add([save({ ...original, repeat: { ...repeat, made } })]);
  };

  for (const task of data.tasks)
    run(
      task,
      (date, id) => [{ op: "save", kind: "task", record: { ...task, id, repeat: undefined, done: false, dueDate: date } }],
      (record) => ({ op: "save", kind: "task", record }),
    );
  for (const invoice of data.invoices) {
    if (invoice.status === "Cancelled") continue;
    run(
      invoice,
      (date, id) => {
        const due = addDays(date, Math.max(0, daysBetween(invoice.issueDate, invoice.dueDate)));
        const record: Invoice = { ...invoice, id, name: nextNumber(now), issueDate: date, dueDate: due, status: "Unpaid", paidDate: undefined, repeat: undefined };
        return invoiceChanges(now, undefined, record).changes;
      },
      (record) => ({ op: "save", kind: "invoice", record }),
    );
  }
  return changes;
}
