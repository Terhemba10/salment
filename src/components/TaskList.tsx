"use client";
import { CircleCheck, RotateCcw } from "lucide-react";
import { customerName, shortDate } from "@/lib/data";
import { taskGroup } from "@/lib/tasks";
import { commit } from "@/lib/store";
import { Data, Task } from "@/lib/types";

export default function TaskList({ data, tasks, open }: { data: Data; tasks: Task[]; open: (id: string) => void }) {
  return (
    <ul className="work-list">
      {tasks.map((t) => {
        const links = [customerName(data, t.customerId), data.deals.find((d) => d.id === t.dealId)?.name].filter(Boolean).join(" · ");
        return (
          <li key={t.id}>
            <div>
              <button className="link name" onClick={() => open(t.id)}>
                {t.name}
              </button>
              <span className="muted">{[t.repeat && (t.repeat.paused ? "Repeat paused" : `Repeats ${t.repeat.every}`), links, t.note].filter(Boolean).join(" · ")}</span>
            </div>
            <span className={taskGroup(t) === "Overdue" ? "date overdue" : "date muted"}>{t.dueDate ? shortDate(t.dueDate) : "No date"}</span>
            <button onClick={() => commit([{ op: "save", kind: "task", record: { ...t, done: !t.done } }])}>
              {t.done ? <RotateCcw aria-hidden /> : <CircleCheck aria-hidden />}
              {t.done ? "Reopen" : "Complete"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
