"use client";
import { CalendarClock, CalendarDays, CircleCheck, Pencil, Sun } from "lucide-react";
import { useState } from "react";
import Empty from "@/components/Empty";
import RecordForm, { Editing } from "@/components/RecordForm";
import QuickAnswers from "@/components/QuickAnswers";
import TaskForm from "@/components/TaskForm";
import TaskList from "@/components/TaskList";
import { tasksIn } from "@/lib/tasks";
import { customerName, dueTodayDeals, isValidDate, overdueDeals, shortDate, todayISO, upcomingDeals } from "@/lib/data";
import { setFollowUp as save } from "@/lib/follow";
import { PAGE_SIZE } from "@/lib/paging";
import { isOn } from "@/lib/features";
import { useData, useDetails } from "@/lib/store";
import { Data, Deal } from "@/lib/types";

function FollowUp({ data, deal, open }: { data: Data; deal: Deal; open: () => void }) {
  function move(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const date = String(new FormData(e.currentTarget).get("date") ?? "");
    if (isValidDate(date)) save(deal, date);
  }
  return (
    <li>
      <strong>{deal.name}</strong>
      <span className="muted">
        <span className="date">{shortDate(deal.followUpDate)}</span> · {customerName(data, deal.customerId) || "No customer"}
      </span>
      <span>{deal.nextStep || <span className="muted">No next step</span>}</span>
      <div className="row follow-actions">
        <button onClick={open}>
          <Pencil aria-hidden />
          Open deal
        </button>
        <button onClick={() => save(deal, "")}>
          <CircleCheck aria-hidden />
          Mark done
        </button>
        <form className="inline" onSubmit={move}>
          <input key={deal.followUpDate} type="date" name="date" aria-label={`New follow-up date for ${deal.name}`} defaultValue={deal.followUpDate} required />
          <button>
            <CalendarClock aria-hidden />
            Move
          </button>
        </form>
      </div>
    </li>
  );
}

export default function Today() {
  const data = useData();
  const details = useDetails();
  const [editing, setEditing] = useState<Editing>(null);
  const [task, setTask] = useState<{ id?: string } | null>(null);
  const [shown, setShown] = useState<Record<string, number>>({});
  if (!data) return <p className="muted">Loading…</p>;
  const today = todayISO();
  const tasks = [...tasksIn(data, "Overdue", today), ...tasksIn(data, "Today", today)];
  const groups = [
    { title: "Overdue", deals: overdueDeals(data, today), empty: "Nothing is overdue. You are up to date.", icon: CircleCheck },
    { title: "Due today", deals: dueTodayDeals(data, today), empty: "Nothing is due today. Look at the next 7 days below.", icon: Sun },
    { title: "Next 7 days", deals: upcomingDeals(data, today), empty: "Nothing in the next 7 days. Set a follow-up date on a deal to plan ahead.", icon: CalendarDays },
  ];
  return (
    <>
      <div className="head">
        <h1>Today</h1>
      </div>
      <QuickAnswers />
      {isOn(details, "tasks") && (
      <section className="card">
        <h2>Tasks due ({tasks.length})</h2>
        {tasks.length === 0 ? <Empty icon={CircleCheck}>No tasks are overdue or due today.</Empty> : <TaskList data={data} tasks={tasks.slice(0, shown.Tasks ?? PAGE_SIZE)} open={(id) => setTask({ id })} />}
        {tasks.length > (shown.Tasks ?? PAGE_SIZE) && <button onClick={() => setShown({ ...shown, Tasks: tasks.length })}>Show all {tasks.length}</button>}
      </section>
      )}
      {(isOn(details, "deals") ? groups : []).map(({ title, deals, empty, icon }) => (
        <section key={title} className="card">
          <h2 className={title === "Overdue" && deals.length ? "overdue" : undefined}>
            {title} ({deals.length})
          </h2>
          {deals.length === 0 ? (
            <Empty icon={icon}>{empty}</Empty>
          ) : (
            <ul className="list">
              {deals.slice(0, shown[title] ?? PAGE_SIZE).map((d) => (
                <FollowUp key={d.id} data={data} deal={d} open={() => setEditing({ kind: "deal", id: d.id })} />
              ))}
            </ul>
          )}
          {deals.length > (shown[title] ?? PAGE_SIZE) && <button onClick={() => setShown({ ...shown, [title]: deals.length })}>Show all {deals.length}</button>}
        </section>
      ))}
      <RecordForm data={data} editing={editing} onClose={() => setEditing(null)} />
      {task && <TaskForm data={data} id={task.id} onClose={() => setTask(null)} />}
    </>
  );
}
