"use client";
import { isValidDate, newId } from "@/lib/data";
import { commit, getData } from "@/lib/store";
import { setRepeat } from "@/lib/repeat";
import { Data, Every, Task } from "@/lib/types";
import FormDialog from "./FormDialog";
import RepeatFields from "./RepeatFields";

/** Add a task (no id) or edit one. */
export default function TaskForm({ data, id, onClose }: { data: Data; id?: string; onClose: () => void }) {
  const old = data.tasks.find((t) => t.id === id);

  function save(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const name = get("name");
    const dueDate = get("dueDate");
    if (!name) return "Say what needs doing.";
    if (dueDate && !isValidDate(dueDate)) return "Enter a real date.";
    const every = get("repeat") as Every | "";
    if (every && !dueDate) return "A repeating task needs a due date.";
    const repeat = setRepeat(old?.repeat, every, old?.repeat && old.dueDate === dueDate ? old.repeat.from : dueDate, form.has("paused"));
    const record: Task = { ...old, id: old?.id ?? newId(), name, note: get("note"), dueDate, done: old?.done ?? false, customerId: get("customerId"), dealId: get("dealId"), repeat };
    return commit([{ op: "save", kind: "task", record }]) ? "" : "That could not be saved.";
  }

  const remove = () => !!old && confirm(`Delete "${old.name}"? This cannot be undone.`) && commit([{ op: "delete", kind: "task", id: old.id }]);

  return (
    <FormDialog title={old ? "Edit task" : "Add task"} save={save} remove={old && remove} onClose={onClose}>
      <label>
        Task
        <input name="name" defaultValue={old?.name} maxLength={200} />
      </label>
      <label>
        Due date
        <input name="dueDate" type="date" defaultValue={old?.dueDate} />
      </label>
      <RepeatFields repeat={old?.repeat} />
      <label>
        Note
        <textarea name="note" rows={3} defaultValue={old?.note} maxLength={500} />
      </label>
      <label>
        Customer (optional)
        <select name="customerId" defaultValue={old?.customerId ?? ""}>
          <option value="">None</option>
          {getData().customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Deal (optional)
        <select name="dealId" defaultValue={old?.dealId ?? ""}>
          <option value="">None</option>
          {data.deals.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
    </FormDialog>
  );
}
