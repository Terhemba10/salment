// Reading and checking the values the AI sends with a tool call.
import { findByName, isValidDate, norm } from "./data";
import type { Channel } from "./draft";
import type { ChatTable } from "./tables";
import { AnyKind, Change } from "./types";

export type Args = Record<string, unknown>;
export type Field = { label: string; before?: string; after: string };
export type Proposal = { title: string; sections: { heading: string; fields: Field[] }[]; changes: Change[]; destructive?: boolean };
export type Outcome = { result: Record<string, unknown> } | { proposal: Proposal } | { draft: { dealId: string; channel: Channel } } | { table: ChatTable };

export class ToolError extends Error {}
export const fail = (m: string): never => {
  throw new ToolError(m);
};

export function str(args: Args, key: string): string | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") return fail(`${key} must be text`);
  if (v.length > 500) return fail(`${key} is too long`);
  return v.trim();
}
export const required = (args: Args, key: string) => str(args, key) || fail(`${key} is required. Ask the visitor for it.`);

export function option<T extends string>(args: Args, key: string, options: readonly T[]): T | undefined {
  const v = str(args, key);
  if (v === undefined || v === "") return undefined;
  return options.find((o) => norm(o) === norm(v)) ?? fail(`${key} must be one of: ${options.join(", ")}`);
}
export function amountArg(args: Args, key = "value"): number | null | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1e12) return fail(`${key} must be a positive number`);
  return v;
}
export function date(args: Args, key = "follow_up_date"): string | undefined {
  const v = str(args, key);
  if (v && !isValidDate(v)) return fail(`${key} must be a real date as YYYY-MM-DD`);
  return v;
}
export function whole(args: Args, key: string, min: number, max: number): number | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) return fail(`${key} must be a whole number from ${min} to ${max}`);
  return v;
}
export function one<T extends { id: string; name: string }>(list: T[], name: string, what: AnyKind): T {
  const exact = findByName(list, name);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return fail(`More than one ${what} is called "${name}". Ask the visitor to rename one on its page first.`);
  const close = list.filter((r) => norm(r.name).includes(norm(name))).slice(0, 5).map((r) => r.name);
  return fail(`No ${what} is called "${name}".${close.length ? ` Similar: ${close.join("; ")}. Ask which one is meant.` : ""}`);
}
export function unused(list: { id: string; name: string }[], name: string, what: AnyKind, ownId?: string) {
  if (findByName(list, name).some((r) => r.id !== ownId)) fail(`A ${what} called "${name}" already exists.`);
}
