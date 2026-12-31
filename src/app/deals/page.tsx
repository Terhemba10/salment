"use client";
import { Fragment } from "react";
import { useState } from "react";
import { Named, StageBadge } from "@/components/Badges";
import RecordPage from "@/components/RecordPage";
import { contactNames, customerName, money, pipeline, todayISO, isOpen, shortDate, withWonDate } from "@/lib/data";
import { commit } from "@/lib/store";
import { Data, Deal, Stage, STAGES } from "@/lib/types";

const COLUMN_PAGE = 10;

function Board({ data, ids, edit }: { data: Data; ids: Set<string>; edit: (id: string) => void }) {
  const [more, setMore] = useState<Record<string, number>>({});
  const today = todayISO();
  const move = (deal: Deal, stage: Stage) => commit([{ op: "save", kind: "deal", record: withWonDate(deal, { ...deal, stage }) }]);
  return (
    <div className="board">
      {pipeline(data).map(({ stage, count, total }) => (
        <section key={stage} className="column">
          <h2>
            <StageBadge stage={stage} />
          </h2>
          <p className="muted">
            {count} · {money(total, data.currency)}
          </p>
          {data.deals
            .filter((d) => d.stage === stage && ids.has(d.id))
            .slice(0, more[stage] ?? COLUMN_PAGE)
            .map((d) => (
              <article key={d.id} className="card deal">
                <button className="link" onClick={() => edit(d.id)}>
                  {d.name}
                </button>
                <span>{money(d.value, data.currency)}</span>
                {d.customerId && <span className="muted">{customerName(data, d.customerId)}</span>}
                {d.followUpDate && <span className={isOpen(d) && d.followUpDate < today ? "overdue" : "muted"}>Follow up {isOpen(d) && d.followUpDate === today ? "today" : shortDate(d.followUpDate)}</span>}
                <select aria-label={`Stage of ${d.name}`} value={d.stage} onChange={(e) => move(d, e.target.value as Stage)}>
                  {STAGES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </article>
            ))}
          {data.deals.filter((d) => d.stage === stage && ids.has(d.id)).length > (more[stage] ?? COLUMN_PAGE) && (
            <button onClick={() => setMore({ ...more, [stage]: (more[stage] ?? COLUMN_PAGE) + COLUMN_PAGE })}>Show more</button>
          )}
        </section>
      ))}
    </div>
  );
}

export default function Deals() {
  const [view, setView] = useState<"table" | "board">("table");
  return (
    <RecordPage
      kind="deal"
      title="Deals"
      filter={{ label: "Stage", options: () => STAGES, match: (data, id, value) => data.deals.find((d) => d.id === id)?.stage === value }}
      extra={
        <div className="tabs" role="group" aria-label="View">
          {(["table", "board"] as const).map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {v === "table" ? "Table" : "Board"}
            </button>
          ))}
        </div>
      }
      board={view === "board" ? (data, ids, edit) => <Board data={data} ids={ids} edit={edit} /> : undefined}
      columns={(data) => {
        const of = (id: string) => data.deals.find((d) => d.id === id)!;
        return [
          { label: "Deal", value: (id) => of(id).name },
          { label: "Stage", value: (id) => of(id).stage, render: (id) => <StageBadge stage={of(id).stage} /> },
          { label: "Value", value: (id) => money(of(id).value, data.currency), money: true },
          {
            label: "Follow-up date",
            value: (id) => (of(id).followUpDate ? `${of(id).followUpDate} ${shortDate(of(id).followUpDate)}` : ""),
            render: (id) => (
              <span className={isOpen(of(id)) && of(id).followUpDate < todayISO() ? "date overdue" : "date"}>{shortDate(of(id).followUpDate)}</span>
            ),
          },
          { label: "Next step", value: (id) => of(id).nextStep },
          { label: "Customer", value: (id) => customerName(data, of(id).customerId), render: (id) => <Named name={customerName(data, of(id).customerId)} /> },
          {
            label: "Contacts",
            value: (id) => contactNames(data, of(id).contactIds).join(", "),
            render: (id) => (
              <span className="people">
                {contactNames(data, of(id).contactIds).map((name, i, all) => (
                  <Fragment key={i}>
                    <span>
                      {name}
                      {i < all.length - 1 && ","}
                    </span>{" "}
                  </Fragment>
                ))}
              </span>
            ),
          },
        ];
      }}
    />
  );
}
