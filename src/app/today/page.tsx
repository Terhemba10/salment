"use client";
import { CalendarClock, ExternalLink } from "lucide-react";
import { useState } from "react";
import RecordForm, { Editing } from "@/components/RecordForm";
import { customerName, dueTodayDeals, isValidDate, overdueDeals, shortDate, todayISO, upcomingDeals } from "@/lib/data";
import { commit, useData } from "@/lib/store";
import { Data, Deal } from "@/lib/types";

const save = (deal: Deal, followUpDate: string) => commit([{ op: "save", kind: "deal", record: { ...deal, followUpDate } }]);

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
          <ExternalLink aria-hidden />
          Open deal
        </button>
        <button onClick={() => save(deal, "")}>Mark done</button>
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
  const [editing, setEditing] = useState<Editing>(null);
  if (!data) return <p className="muted">Loading…</p>;
  const today = todayISO();
  const groups = [
    { title: "Overdue", deals: overdueDeals(data, today), empty: "Nothing is overdue." },
    { title: "Due today", deals: dueTodayDeals(data, today), empty: "Nothing is due today." },
    { title: "Next 7 days", deals: upcomingDeals(data, today), empty: "Nothing in the next 7 days." },
  ];
  return (
    <>
      <div className="head">
        <h1>Today</h1>
      </div>
      {groups.map(({ title, deals, empty }) => (
        <section key={title} className="card">
          <h2 className={title === "Overdue" && deals.length ? "overdue" : undefined}>
            {title} ({deals.length})
          </h2>
          {deals.length === 0 ? (
            <p className="muted">{empty}</p>
          ) : (
            <ul className="list">
              {deals.map((d) => (
                <FollowUp key={d.id} data={data} deal={d} open={() => setEditing({ kind: "deal", id: d.id })} />
              ))}
            </ul>
          )}
        </section>
      ))}
      <RecordForm data={data} editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}
