// Tasks. Pure logic.
import { todayISO } from "./data";
import { Data, Task } from "./types";

export const TASK_FILTERS = ["Today", "Overdue", "Upcoming", "Done"] as const;
export type TaskFilter = (typeof TASK_FILTERS)[number];

/** A task with no due date counts as upcoming. */
export function taskGroup(t: Task, today = todayISO()): TaskFilter {
  if (t.done) return "Done";
  if (!t.dueDate || t.dueDate > today) return "Upcoming";
  return t.dueDate < today ? "Overdue" : "Today";
}

/** Soonest first, undated last; finished tasks newest first. */
export function tasksIn(data: Data, filter: TaskFilter, today = todayISO()): Task[] {
  const list = data.tasks.filter((t) => taskGroup(t, today) === filter);
  const key = (t: Task) => t.dueDate || "9999";
  return list.sort((a, b) => (filter === "Done" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
}
