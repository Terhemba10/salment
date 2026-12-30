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

export type Data = { customers: Customer[]; contacts: Contact[]; deals: Deal[]; currency: Currency };
export type Kind = "customer" | "contact" | "deal";

export type Change =
  | { op: "save"; kind: "customer"; record: Customer }
  | { op: "save"; kind: "contact"; record: Contact }
  | { op: "save"; kind: "deal"; record: Deal }
  | { op: "delete"; kind: Kind; id: string };

export const MAX_MESSAGE_LENGTH = 1000;
