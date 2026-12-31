"use client";
import { ListTodo, Plus, Search } from "lucide-react";
import { useState } from "react";
import Empty from "@/components/Empty";
import NotReady from "@/components/NotReady";
import Pager from "@/components/Pager";
import TaskForm from "@/components/TaskForm";
import TaskList from "@/components/TaskList";
import { customerName } from "@/lib/data";
import { pageOf } from "@/lib/paging";
import { TASK_FILTERS, TaskFilter, tasksIn } from "@/lib/tasks";
import { useData } from "@/lib/store";

export default function Tasks() {
  const data = useData();
  const [filter, setFilter] = useState<TaskFilter>("Today");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<{ id?: string } | null>(null);
  if (!data) return <p className="muted">Loading…</p>;
  const q = query.trim().toLowerCase();
  const found = tasksIn(data, filter).filter((t) => !q || `${t.name} ${t.note} ${customerName(data, t.customerId)}`.toLowerCase().includes(q));
  const shown = pageOf(found, page);
  return (
    <>
      <div className="head">
        <h1>Tasks</h1>
        <button className="primary" onClick={() => setEditing({})}>
          <Plus aria-hidden />
          Add task
        </button>
      </div>
      <NotReady />
      <div className="row toolbar">
        <span className="search">
          <Search aria-hidden />
          <input type="search" placeholder="Search tasks" aria-label="Search tasks" value={query} onChange={(e) => (setQuery(e.target.value), setPage(0))} />
        </span>
        <div className="tabs" role="group" aria-label="Show">
          {TASK_FILTERS.map((f) => (
            <button key={f} aria-pressed={f === filter} onClick={() => (setFilter(f), setPage(0))}>
              {f} ({tasksIn(data, f).length})
            </button>
          ))}
        </div>
      </div>
      <section className="card">
        {found.length ? <TaskList data={data} tasks={shown.rows} open={(id) => setEditing({ id })} /> : <Empty icon={ListTodo}>{q ? "Nothing matches your search." : "No tasks here."}</Empty>}
      </section>
      <Pager {...shown} go={setPage} />
      {editing && <TaskForm data={data} id={editing.id} onClose={() => setEditing(null)} />}
    </>
  );
}
