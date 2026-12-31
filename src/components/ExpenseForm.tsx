"use client";
import { isValidDate, newId, todayISO } from "@/lib/data";
import { CATEGORIES } from "@/lib/expenses";
import { commit } from "@/lib/store";
import { Data, Expense } from "@/lib/types";
import FormDialog from "./FormDialog";

export default function ExpenseForm({ data, id, onClose }: { data: Data; id?: string; onClose: () => void }) {
  const old = data.expenses.find((e) => e.id === id);

  function save(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const amount = Number(get("amount"));
    const date = get("date");
    const category = get("category") || "Other";
    const note = get("note");
    if (!(amount > 0) || !Number.isFinite(amount)) return "Enter an amount above zero.";
    if (!isValidDate(date)) return "Enter the date.";
    const record: Expense = { id: old?.id ?? newId(), name: note || category, amount, date, category, note };
    return commit([{ op: "save", kind: "expense", record }]) ? "" : "That could not be saved.";
  }

  const remove = () => !!old && confirm("Delete this expense? This cannot be undone.") && commit([{ op: "delete", kind: "expense", id: old.id }]);

  return (
    <FormDialog title={old ? "Edit expense" : "Add expense"} save={save} remove={old && remove} onClose={onClose}>
      <label>
        Amount ({data.currency})
        <input name="amount" type="number" min="0" step="any" defaultValue={old?.amount} />
      </label>
      <label>
        Date
        <input name="date" type="date" defaultValue={old?.date ?? todayISO()} />
      </label>
      <label>
        Category
        <input name="category" list="categories" defaultValue={old?.category} maxLength={60} />
        <datalist id="categories">
          {[...new Set([...CATEGORIES, ...data.expenses.map((e) => e.category)])].map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label>
        Note
        <input name="note" defaultValue={old?.note} maxLength={200} />
      </label>
    </FormDialog>
  );
}
