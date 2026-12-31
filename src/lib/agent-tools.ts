// Runs the agent's tools against the visitor's records, in the browser.
// Read tools answer at once; write tools only return a proposal for the visitor to approve.
import { contactNames, customerName, customerTotal, dueTodayDeals, money, newId, norm, overdueDeals, pipeline, todayISO, withWonDate, customerLinks } from "./data";
import { CHANNELS } from "./draft";
import { localStamp, MAX_NOTE_LENGTH, notesOf, withNote } from "./notes";
import { buildTable, DEAL_FILTERS, TABLE_VIEWS } from "./tables";
import { amountArg as amount, Args, date, fail, Field, one, option, Outcome, Proposal, required, str, ToolError, unused, whole } from "./agent-args";
import { phoneError } from "./phone";
import { runWork } from "./agent-work";
import { searchAll } from "./search";
import { calendarPeriod, customPeriod, moneyReceived, monthLabel, Period, salesReport } from "./report";
import { AnyKind, Change, Contact, Customer, Data, Deal, NOTE_TYPES, STAGES, STATUSES } from "./types";

export type { Args, Field, Outcome, Proposal };

/** The date won a change asks for, applied by the same rule as the form and the board. */
function dated(args: Args, old: Deal | undefined, record: Deal, today: string): Deal {
  const given = date(args, "date_won");
  if (given && record.stage !== "Won") fail("date_won is only for Won deals. Set the stage to Won as well.");
  return withWonDate(old, given === undefined ? record : { ...record, wonDate: given }, today);
}
function names(args: Args, key: string): string[] | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length > 20 || v.some((x) => typeof x !== "string")) return fail(`${key} must be a list of names`);
  return v as string[];
}

function phoneArg(args: Args, key: string) {
  const value = str(args, key);
  const wrong = value === undefined ? "" : phoneError(value);
  return wrong ? fail(wrong) : value;
}

const describeCustomer = (c: Customer): [string, string][] => [
  ["Name", c.name],
  ["Status", c.status],
  ["Industry", c.industry],
];
const describeContact = (data: Data, c: Contact): [string, string][] => [
  ["Name", c.name],
  ["Email", c.email],
  ["Phone", c.phone],
  ["Job title", c.jobTitle],
  ["Customers", c.customerIds.map((i) => customerName(data, i)).filter(Boolean).join(", ")],
];
const describeDeal = (data: Data, d: Deal): [string, string][] => [
  ["Deal", d.name],
  ["Stage", d.stage],
  ["Value", d.value === null ? "" : money(d.value, data.currency)],
  ["Follow-up date", d.followUpDate],
  ["Next step", d.nextStep],
  ["Customer", customerName(data, d.customerId)],
  ["Contacts", contactNames(data, d.contactIds).join(", ")],
  ["Date won", d.wonDate ?? ""],
];

const added = (rows: [string, string][]): Field[] => rows.filter(([label, value]) => label !== "Date won" || value).map(([label, after]) => ({ label, after: after || "(empty)" }));
function diff(before: [string, string][], after: [string, string][]): Field[] {
  const fields = after
    .map(([label, value], i) => ({ label, before: before[i][1] || "(empty)", after: value || "(empty)" }))
    .filter((f) => f.before !== f.after);
  return fields.length ? fields : fail("Nothing would change: the record already has those values.");
}

const clip = (s: string) => (s.length > 200 ? `${s.slice(0, 200)}…` : s);
const clipped = (rows: [string, string][]) => Object.fromEntries(rows.map(([k, v]) => [k, clip(v)]));

function run(data: Data, name: string, args: Args, today: string): Outcome {
  const readDeal = (d: Deal) => clipped(describeDeal(data, d));
  switch (name) {
    case "search_records": {
      const type = option(args, "type", ["customer", "contact", "deal", "task", "invoice", "expense", "product", "any"] as const) ?? "any";
      if (type !== "any" && type !== "customer" && type !== "contact" && type !== "deal") {
        // An empty query lists them all.
        const kind: AnyKind = type;
        const words = str(args, "query") || data[`${kind}s`].map((r) => r.name)[0] || "";
        const found = str(args, "query") ? searchAll(data, words).filter((h) => h.kind === kind) : data[`${kind}s`].map((r) => searchAll(data, r.name).find((h) => h.id === r.id)!).filter(Boolean);
        return { result: { found: found.length, records: found.slice(0, 30).map((h) => ({ name: h.title, detail: clip(h.detail) })) } };
      }
      const words = norm(str(args, "query") ?? "").split(/\s+/).filter(Boolean);
      const matches = (row: Record<string, string>) => words.every((w) => Object.values(row).join(" ").toLowerCase().includes(w));
      const pick = (rows: Record<string, string>[]) => {
        const found = rows.filter(matches);
        return { found: found.length, records: found.slice(0, 20) };
      };
      return {
        result: {
          ...(type === "any" || type === "customer"
            ? { customers: pick(data.customers.map((c) => ({ ...clipped(describeCustomer(c)), "Total deal value": money(customerTotal(data, c.id), data.currency) }))) }
            : {}),
          ...(type === "any" || type === "contact" ? { contacts: pick(data.contacts.map((c) => clipped(describeContact(data, c)))) } : {}),
          ...(type === "any" || type === "deal" ? { deals: pick(data.deals.map(readDeal)) } : {}),
        },
      };
    }
    case "pipeline_summary":
      return { result: { currency: data.currency, stages: pipeline(data) } };
    case "overdue_followups": {
      const list = overdueDeals(data, today);
      const dueToday = dueTodayDeals(data, today);
      return { result: { today, overdue: list.length, overdue_deals: list.slice(0, 30).map(readDeal), due_today: dueToday.length, due_today_deals: dueToday.slice(0, 30).map(readDeal) } };
    }
    case "sales_report": {
      const from = date(args, "from");
      const to = date(args, "to");
      const year = whole(args, "year", 1900, 3000) ?? Number(today.slice(0, 4));
      const quarter = whole(args, "quarter", 1, 4);
      const month = whole(args, "month", 1, 12);
      const period: Period = quarter ? (`q${quarter}` as Period) : month ? `m${month}` : "year";
      const chosen = from || to ? customPeriod(from ?? "", to ?? today) : calendarPeriod(year, period);
      if (!chosen) return fail("Give from and to as real dates, from first, no more than 10 years apart.");
      const r = salesReport(data, chosen.range, chosen.before);
      const cash = (n: number) => money(n, data.currency);
      const received = moneyReceived(data, chosen.range);
      return {
        result: {
          meaning: "Sales are the value of Won deals, by date won. Money received is from paid invoices, by date paid. Never add the two together.",
          money_received: cash(received.total),
          paid_invoices: received.count,
          from: chosen.range.from,
          to: chosen.range.to,
          total_sales: cash(r.total),
          deals_won: r.count,
          average_deal: r.average === null ? "none" : cash(r.average),
          won_deals_without_a_value: r.unpriced,
          best_month: r.best ? `${monthLabel(r.best.key)}: ${cash(r.best.total)}` : "no sales",
          period_before: { ...chosen.before, total_sales: cash(r.previous) },
          change_from_period_before: `${r.change < 0 ? "-" : "+"}${cash(Math.abs(r.change))}${r.percent === null ? "" : ` (${Math.round(r.percent)}%)`}`,
          deals: r.deals.slice(0, 30).map(readDeal),
          won_deals_with_no_date_not_counted: r.undated.length,
        },
      };
    }
    case "show_table": {
      const view = option(args, "view", TABLE_VIEWS) ?? fail("view is required");
      const customer = str(args, "customer_name");
      const table = buildTable(
        data,
        {
          view,
          filter: option(args, "filter", DEAL_FILTERS),
          stage: option(args, "stage", STAGES),
          status: option(args, "status", STATUSES),
          customer: customer ? one(data.customers, customer, "customer").name : undefined,
          year: whole(args, "year", 1900, 3000),
        },
        today,
      );
      return { table };
    }
    case "read_notes": {
      const customer = one(data.customers, required(args, "customer_name"), "customer");
      const notes = notesOf(customer).map((n) => ({ when: localStamp(new Date(n.at)).replace("T", " "), type: n.type, text: n.text }));
      return { result: { customer: customer.name, notes } };
    }
    case "add_note": {
      const old = one(data.customers, required(args, "customer_name"), "customer");
      const type = option(args, "type", NOTE_TYPES) ?? fail("type is required: Call, Visit or Message");
      const text = required(args, "text");
      if (text.length > MAX_NOTE_LENGTH) return fail(`A note can be up to ${MAX_NOTE_LENGTH} characters. Make it shorter.`);
      const given = str(args, "when");
      const when = given ? new Date(given) : new Date();
      if (Number.isNaN(when.getTime())) return fail("when must be YYYY-MM-DDTHH:MM");
      const id = newId();
      const record = withNote(old, { id, at: when.toISOString(), type, text });
      if (!record.notes!.some((n) => n.id === id)) return fail("The notes are full and this one is older than all of them.");
      const rows: [string, string][] = [["Customer", old.name], ["Kind", type], ["When", given ? localStamp(when).replace("T", " ") : "Now"], ["Note", text]];
      const dropped = (old.notes?.length ?? 0) + 1 - record.notes!.length;
      if (dropped > 0) rows.push(["Oldest notes removed to make room", String(dropped)]);
      return { proposal: { title: `Add a note to "${old.name}"`, sections: [{ heading: "New note", fields: added(rows) }], changes: [{ op: "save", kind: "customer", record }] } };
    }
    case "draft_message": {
      const deal = one(data.deals, required(args, "deal_name"), "deal");
      return { draft: { dealId: deal.id, channel: option(args, "channel", CHANNELS) ?? "WhatsApp" } };
    }
    case "add_customer": {
      const record: Customer = { id: newId(), name: required(args, "name"), status: option(args, "status", STATUSES) ?? "Lead", industry: str(args, "industry") ?? "" };
      unused(data.customers, record.name, "customer");
      const changes: Change[] = [{ op: "save", kind: "customer", record }];
      const sections = [{ heading: "New customer", fields: added(describeCustomer(record)) }];
      const contactName = str(args, "contact_name");
      if (contactName) {
        unused(data.contacts, contactName, "contact");
        const contact: Contact = {
          id: newId(), name: contactName, email: str(args, "contact_email") ?? "", phone: phoneArg(args, "contact_phone") ?? "",
          jobTitle: str(args, "contact_job_title") ?? "", customerIds: [record.id],
        };
        changes.push({ op: "save", kind: "contact", record: contact });
        sections.push({ heading: "New contact, linked to this customer", fields: added(describeContact({ ...data, customers: [...data.customers, record] }, contact)) });
      }
      return { proposal: { title: `Add customer "${record.name}"`, sections, changes } };
    }
    case "add_contact": {
      const record: Contact = {
        id: newId(), name: required(args, "name"), email: str(args, "email") ?? "", phone: phoneArg(args, "phone") ?? "",
        jobTitle: str(args, "job_title") ?? "", customerIds: (names(args, "customer_names") ?? []).map((n) => one(data.customers, n, "customer").id),
      };
      unused(data.contacts, record.name, "contact");
      return { proposal: { title: `Add contact "${record.name}"`, sections: [{ heading: "New contact", fields: added(describeContact(data, record)) }], changes: [{ op: "save", kind: "contact", record }] } };
    }
    case "add_deal": {
      const customer = str(args, "customer_name");
      const asked: Deal = {
        id: newId(), name: required(args, "name"), stage: option(args, "stage", STAGES) ?? "New enquiry", value: amount(args) ?? null,
        followUpDate: date(args) ?? "", nextStep: str(args, "next_step") ?? "",
        customerId: customer ? one(data.customers, customer, "customer").id : "",
        contactIds: (names(args, "contact_names") ?? []).map((n) => one(data.contacts, n, "contact").id),
      };
      const record = dated(args, undefined, asked, today);
      unused(data.deals, record.name, "deal");
      return { proposal: { title: `Add deal "${record.name}"`, sections: [{ heading: "New deal", fields: added(describeDeal(data, record)) }], changes: [{ op: "save", kind: "deal", record }] } };
    }
    case "update_customer": {
      const old = one(data.customers, required(args, "name"), "customer");
      const record: Customer = { ...old, name: str(args, "new_name") || old.name, status: option(args, "status", STATUSES) ?? old.status, industry: str(args, "industry") ?? old.industry };
      unused(data.customers, record.name, "customer", old.id);
      return { proposal: { title: `Update customer "${old.name}"`, sections: [{ heading: "Changes", fields: diff(describeCustomer(old), describeCustomer(record)) }], changes: [{ op: "save", kind: "customer", record }] } };
    }
    case "update_contact": {
      const old = one(data.contacts, required(args, "name"), "contact");
      const linked = names(args, "customer_names");
      const record: Contact = {
        ...old, name: str(args, "new_name") || old.name, email: str(args, "email") ?? old.email, phone: phoneArg(args, "phone") ?? old.phone,
        jobTitle: str(args, "job_title") ?? old.jobTitle, customerIds: linked ? linked.map((n) => one(data.customers, n, "customer").id) : old.customerIds,
      };
      unused(data.contacts, record.name, "contact", old.id);
      return { proposal: { title: `Update contact "${old.name}"`, sections: [{ heading: "Changes", fields: diff(describeContact(data, old), describeContact(data, record)) }], changes: [{ op: "save", kind: "contact", record }] } };
    }
    case "update_deal": {
      const old = one(data.deals, required(args, "name"), "deal");
      const customer = str(args, "customer_name");
      const linked = names(args, "contact_names");
      const value = amount(args);
      const asked: Deal = {
        ...old, name: str(args, "new_name") || old.name, stage: option(args, "stage", STAGES) ?? old.stage, value: value === undefined ? old.value : value,
        followUpDate: date(args) ?? old.followUpDate, nextStep: str(args, "next_step") ?? old.nextStep,
        customerId: customer === undefined ? old.customerId : customer ? one(data.customers, customer, "customer").id : "",
        contactIds: linked ? linked.map((n) => one(data.contacts, n, "contact").id) : old.contactIds,
      };
      const record = dated(args, old, asked, today);
      unused(data.deals, record.name, "deal", old.id);
      return { proposal: { title: `Update deal "${old.name}"`, sections: [{ heading: "Changes", fields: diff(describeDeal(data, old), describeDeal(data, record)) }], changes: [{ op: "save", kind: "deal", record }] } };
    }
    case "delete_record": {
      const type = option(args, "type", ["customer", "contact", "deal"] as const) ?? fail("type is required");
      const recordName = required(args, "name");
      let id: string;
      let rows: [string, string][];
      if (type === "customer") {
        const r = one(data.customers, recordName, type);
        [id, rows] = [r.id, describeCustomer(r)];
        if (r.notes?.length) rows.push(["Notes", `${r.notes.length} (removed with the customer)`]);
        for (const l of customerLinks(data, r.id)) rows.push([`Linked ${l.label}s`, l.count ? `${l.count}: ${l.effect}` : "0"]);
      } else if (type === "contact") {
        const r = one(data.contacts, recordName, type);
        [id, rows] = [r.id, describeContact(data, r)];
      } else {
        const r = one(data.deals, recordName, type);
        [id, rows] = [r.id, describeDeal(data, r)];
      }
      return { proposal: { title: `Delete ${type} "${recordName}"`, destructive: true, sections: [{ heading: "This record will be permanently removed", fields: added(rows) }], changes: [{ op: "delete", kind: type, id }] } };
    }
    default:
      return runWork(data, name, args, today) ?? fail(`Unknown tool ${name}`);
  }
}

export function runTool(data: Data, name: string, args: Args, today = todayISO()): Outcome {
  try {
    return run(data, name, args ?? {}, today);
  } catch (e) {
    if (e instanceof ToolError) return { result: { error: e.message } };
    throw e;
  }
}

/** What the visitor was shown, without the random ids, so a stale proposal can be detected. */
export const fingerprint = (p: Proposal) => JSON.stringify([p.title, p.sections]);
