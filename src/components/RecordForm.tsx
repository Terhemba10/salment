"use client";
import { FileText, PenLine, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { customerDeleteWarning, findByName, isValidDate, listOf, newId, withWonDate } from "@/lib/data";
import { commit, getData, useDetails } from "@/lib/store";
import { phoneError } from "@/lib/phone";
import Notes from "./Notes";
import { Contact, Customer, Data, Deal, Kind, STAGES, STATUSES } from "@/lib/types";

export type Editing = { kind: Kind; id?: string } | null;

/** Add or edit one record. Deleting here is the visitor's own action, confirmed first. */
export default function RecordForm({ data, editing, onClose }: { data: Data; editing: Editing; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const agentOff = useDetails()?.agentOff;
  const [picked, setPicked] = useState(""); // the stage chosen in the open form, once changed
  useEffect(() => {
    if (editing && !ref.current?.open) ref.current?.showModal();
    if (!editing) ref.current?.close();
  }, [editing]);

  if (!editing) return <dialog ref={ref} />;
  const { kind, id } = editing;
  const old = id ? (listOf(data, kind).find((r) => r.id === id) as Partial<Customer & Contact & Deal>) : undefined;
  const stage = picked || (old?.stage ?? "New enquiry");
  const close = () => {
    setError("");
    setPicked("");
    onClose();
  };

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const all = (k: string) => form.getAll(k).map(String);
    const name = get("name");
    if (!name) return setError("Enter a name.");
    if (findByName(listOf(getData(), kind), name).some((r) => r.id !== id)) return setError(`A ${kind} with that name already exists.`);
    const base = { id: id ?? newId(), name };
    if (kind === "customer") {
      commit([{ op: "save", kind, record: { ...base, status: get("status") as Customer["status"], industry: get("industry"), notes: getData().customers.find((c) => c.id === id)?.notes } }]);
    } else if (kind === "contact") {
      const wrong = phoneError(get("phone"));
      if (wrong) return setError(wrong);
      commit([{ op: "save", kind, record: { ...base, email: get("email"), phone: get("phone"), jobTitle: get("jobTitle"), customerIds: all("customerIds") } }]);
    } else {
      const value = get("value") === "" ? null : Number(get("value"));
      const followUpDate = get("followUpDate");
      if (value !== null && (!Number.isFinite(value) || value < 0)) return setError("Value must be a positive number.");
      if (followUpDate && !isValidDate(followUpDate)) return setError("Enter a real date.");
      const wonDate = get("wonDate");
      if (wonDate && !isValidDate(wonDate)) return setError("Enter a real date won.");
      const record: Deal = { ...base, stage: get("stage") as Deal["stage"], value, followUpDate, nextStep: get("nextStep"), customerId: get("customerId"), contactIds: all("contactIds"), wonDate };
      commit([{ op: "save", kind, record: withWonDate(getData().deals.find((d) => d.id === id), record) }]);
    }
    close();
  }

  function remove() {
    if (id && confirm(kind === "customer" ? customerDeleteWarning(getData(), id) : `Delete "${old?.name}"? This cannot be undone.`)) {
      commit([{ op: "delete", kind, id }]);
      close();
    }
  }

  const checks = (field: string, legend: string, options: { id: string; name: string }[], picked: string[]) => (
    <fieldset>
      <legend>{legend}</legend>
      <div className="checks">
        {options.length === 0 && <span className="muted">None yet</span>}
        {options.map((o) => (
          <label key={o.id} className="check">
            <input type="checkbox" name={field} value={o.id} defaultChecked={picked.includes(o.id)} />
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
  const input = (name: string, label: string, value = "", type = "text") => (
    <label>
      {label}
      <input name={name} type={type} defaultValue={value} maxLength={200} />
    </label>
  );
  const select = (name: string, label: string, options: readonly string[], value: string) => (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );

  return (
    <dialog ref={ref} onClose={close}>
      <form key={`${kind}-${id ?? "new"}`} onSubmit={save}>
        <h2>
          {id ? "Edit" : "Add"} {kind}
        </h2>
        {input("name", kind === "deal" ? "Deal" : "Name", old?.name)}
        {kind === "customer" && (
          <>
            {select("status", "Status", STATUSES, old?.status ?? "Lead")}
            {input("industry", "Industry", old?.industry)}
          </>
        )}
        {kind === "contact" && (
          <>
            {input("email", "Email", old?.email, "email")}
            {input("phone", "Phone", old?.phone, "tel")}
            {input("jobTitle", "Job title", old?.jobTitle)}
            {checks("customerIds", "Customers", data.customers, old?.customerIds ?? [])}
          </>
        )}
        {kind === "deal" && (
          <>
            <label>
              Stage
              <select name="stage" value={stage} onChange={(e) => setPicked(e.target.value)}>
                {STAGES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {stage === "Won" && (
              <>
                {input("wonDate", "Date won", old?.wonDate, "date")}
                {old?.stage !== "Won" && <p className="muted">Leave it empty to use today.</p>}
              </>
            )}
            <label>
              Value ({data.currency})
              <input name="value" type="number" min="0" step="any" defaultValue={old?.value ?? ""} />
            </label>
            {input("followUpDate", "Follow-up date", old?.followUpDate, "date")}
            {input("nextStep", "Next step", old?.nextStep)}
            <label>
              Customer
              <select name="customerId" defaultValue={old?.customerId ?? ""}>
                <option value="">None</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {checks("contactIds", "Contacts", data.contacts, old?.contactIds ?? [])}
          </>
        )}
        {kind === "deal" && id && (
          <div className="row">
            {!agentOff && (
              <Link className="button" href={`/draft?deal=${encodeURIComponent(id)}`}>
                <PenLine aria-hidden />
                Draft message
              </Link>
            )}
            <Link className="button" href={`/quote?deal=${encodeURIComponent(id)}`}>
              <FileText aria-hidden />
              Make quote
            </Link>
          </div>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          {id && (
            <button type="button" className="danger" onClick={remove}>
              <Trash2 aria-hidden />
              Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary">Save</button>
        </div>
      </form>
      {kind === "customer" && old && <Notes key={id} customer={old as Customer} />}
    </dialog>
  );
}
