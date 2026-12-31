export const STAGES = ["New enquiry", "Site assessment", "Quote sent", "Negotiation", "Won", "Lost"] as const;
export const STATUSES = ["Lead", "Active", "On hold", "Former"] as const;
export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "NGN", "ZAR", "JPY"] as const;

export type Stage = (typeof STAGES)[number];
export type Status = (typeof STATUSES)[number];
export type Currency = (typeof CURRENCIES)[number];

export const NOTE_TYPES = ["Call", "Visit", "Message"] as const;
export type NoteType = (typeof NOTE_TYPES)[number];
export type Note = { id: string; at: string; type: NoteType; text: string }; // at is an ISO date and time
export type Customer = { id: string; name: string; status: Status; industry: string; notes?: Note[] };
export type Contact = { id: string; name: string; email: string; phone: string; jobTitle: string; customerIds: string[] };
export type Deal = {
  id: string;
  name: string;
  stage: Stage;
  value: number | null;
  followUpDate: string; // YYYY-MM-DD or ""
  nextStep: string;
  customerId: string; // "" when not linked
  contactIds: string[];
  wonDate?: string; // YYYY-MM-DD; only on Won deals, and absent when not known
};

export type Every = "weekly" | "monthly" | "yearly";
/** A repeating task or invoice: copies are due at `from` plus 1, 2, 3 … periods. `made` counts the periods dealt with. */
export type Repeat = { every: Every; from: string; made: number; paused?: boolean };
export type Task = { id: string; name: string; note: string; dueDate: string; done: boolean; customerId: string; dealId: string; repeat?: Repeat };
export type Product = { id: string; name: string; price: number | null; stock: number | null; low: number | null }; // no stock count for a service
export type InvoiceItem = { description: string; quantity: number; price: number; productId?: string };
export const INVOICE_STATUSES = ["Unpaid", "Paid", "Cancelled"] as const; // "Overdue" is worked out from the due date
export type Invoice = {
  id: string;
  name: string; // the invoice number
  customerId: string;
  billTo: string; // the customer's name, kept even if the customer is later removed
  items: InvoiceItem[];
  issueDate: string;
  dueDate: string;
  status: (typeof INVOICE_STATUSES)[number];
  paidDate?: string;
  repeat?: Repeat;
};
export type Expense = { id: string; name: string; amount: number; date: string; category: string; note: string };

export type Data = { customers: Customer[]; contacts: Contact[]; deals: Deal[]; tasks: Task[]; products: Product[]; invoices: Invoice[]; expenses: Expense[]; retired: string[]; currency: Currency }; // retired: numbers of deleted invoices, never used again
export type Kind = "customer" | "contact" | "deal";
export const EXTRA_KINDS = ["task", "product", "invoice", "expense"] as const; // need supabase/3_more_records.sql in an account
export type AnyKind = Kind | (typeof EXTRA_KINDS)[number];

export type Change =
  | { op: "save"; kind: "customer"; record: Customer }
  | { op: "save"; kind: "contact"; record: Contact }
  | { op: "save"; kind: "deal"; record: Deal }
  | { op: "save"; kind: "task"; record: Task }
  | { op: "save"; kind: "product"; record: Product }
  | { op: "save"; kind: "invoice"; record: Invoice }
  | { op: "save"; kind: "expense"; record: Expense }
  | { op: "delete"; kind: AnyKind; id: string };

export const MAX_MESSAGE_LENGTH = 1000;
