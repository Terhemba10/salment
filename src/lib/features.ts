// Which parts of the app are shown. Hiding one never deletes anything in it.
import { Details } from "./details";
import { AnyKind } from "./types";

export const FEATURES = [
  ["deals", "Deals"],
  ["contacts", "Contacts"],
  ["tasks", "Tasks"],
  ["products", "Products and stock"],
  ["invoices", "Invoices"],
  ["expenses", "Expenses"],
  ["reports", "Reports"],
] as const;
export type Feature = (typeof FEATURES)[number][0];

/** Everything is on until someone turns it off. */
export const isOn = (details: Pick<Details, "hidden"> | null, feature: Feature) => !details?.hidden.includes(feature);

const OF_KIND: Partial<Record<AnyKind, Feature>> = { deal: "deals", contact: "contacts", task: "tasks", product: "products", invoice: "invoices", expense: "expenses" };
export const kindOn = (details: Pick<Details, "hidden"> | null, kind: AnyKind) => !OF_KIND[kind] || isOn(details, OF_KIND[kind]);
