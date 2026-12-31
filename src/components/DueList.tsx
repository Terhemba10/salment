"use client";
import { CalendarClock, CircleCheck, MessageSquare, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { customerName, daysBetween, isValidDate, money } from "@/lib/data";
import { setFollowUp } from "@/lib/follow";
import { useDetails } from "@/lib/store";
import { Data, Deal } from "@/lib/types";
import { Avatar } from "./Badges";

function Row({ data, deal, today, open }: { data: Data; deal: Deal; today: string; open: () => void }) {
  const [moving, setMoving] = useState(false);
  const agentOff = useDetails()?.agentOff;
  const customer = customerName(data, deal.customerId);
  const late = daysBetween(deal.followUpDate, today);

  function move(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const date = String(new FormData(e.currentTarget).get("date") ?? "");
    if (!isValidDate(date)) return;
    setMoving(false);
    setFollowUp(deal, date);
  }

  return (
    <li>
      {customer ? (
        <Avatar name={customer} />
      ) : (
        <span className="avatar" aria-hidden="true">
          <UserRound />
        </span>
      )}
      <div className="due-main">
        <p>
          {/* Its click area covers the whole row; the actions sit above it. */}
          <button className="due-open" onClick={open}>
            {deal.name}
          </button>{" "}
          <span>{customer || "No customer"}</span>
        </p>
        <p className="muted">{deal.nextStep || "No next step"}</p>
      </div>
      <div className="due-side">
        <strong className="date">{money(deal.value, data.currency)}</strong>
        <span className={late > 0 ? "badge late" : "badge now"}>{late > 0 ? `Overdue ${late} ${late === 1 ? "day" : "days"}` : "Due today"}</span>
      </div>
      <div className="due-actions">
        <button onClick={() => setFollowUp(deal, "")}>
          <CircleCheck aria-hidden />
          Mark done
        </button>
        {!agentOff && (
          <Link className="button" href={`/draft?deal=${encodeURIComponent(deal.id)}`}>
            <MessageSquare aria-hidden />
            Draft message
          </Link>
        )}
        <button aria-expanded={moving} onClick={() => setMoving(!moving)}>
          <CalendarClock aria-hidden />
          Move date
        </button>
        {moving && (
          <form className="inline" onSubmit={move}>
            <input type="date" name="date" aria-label={`New follow-up date for ${deal.name}`} defaultValue={deal.followUpDate} required autoFocus />
            <button>Move</button>
          </form>
        )}
      </div>
    </li>
  );
}

export default function DueList({ data, deals, today, open }: { data: Data; deals: Deal[]; today: string; open: (id: string) => void }) {
  return (
    <ul className="due-list">
      {deals.map((d) => (
        <Row key={d.id} data={data} deal={d} today={today} open={() => open(d.id)} />
      ))}
    </ul>
  );
}
