// When a change may be made, and what to say when it may not. Pure logic.
import { Data, EXTRA_KINDS } from "./types";

export const OFFLINE = "You’re offline. You can look at your records, but not change them.";
const OFFLINE_GUEST = "You’re offline. You can still add, edit and delete records, because they are saved in this browser. The agent needs the internet.";

export const NO_CONNECTION = "The server could not be reached. Check your internet connection and try again.";

/** True when a request never reached the server. Each browser words this differently. */
export function isNetworkError(error: unknown): boolean {
  const e = error as { name?: string; message?: string } | null;
  return e?.name === "AuthRetryableFetchError" || /failed to fetch|fetch failed|load failed|networkerror/i.test(e?.message ?? "");
}

/** A sign-in or security error in words a visitor can act on. */
export const authMessage = (error: { name?: string; message: string }) => (isNetworkError(error) ? NO_CONNECTION : error.message);

/** Only an account needs the internet to change records: a guest's are kept in the browser. */
export const readOnly = (userId: string, offline: boolean) => !!userId && offline;
export const offlineNotice = (userId: string) => (userId ? OFFLINE : OFFLINE_GUEST);

/** Why a change is turned down before anything is saved, or "". */
export function refusal(state: { loaded: boolean; userId: string; offline: boolean; extras: boolean }, next: Data): string {
  if (!state.loaded) return "Your records have not loaded yet, so nothing was changed.";
  if (readOnly(state.userId, state.offline)) return OFFLINE;
  if (state.userId && !state.extras && EXTRA_KINDS.some((k) => next[`${k}s`].length)) return "Your account cannot save this yet: the database needs an update. Nothing was changed.";
  return "";
}

/** Why the account's database did not take a change. */
export function failureReason(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  const why =
    code === "23514" ? "the record is too large. Shorten its text, or delete some notes" :
    code === "23505" ? "that invoice number is already used" :
    code === "42501" || code === "PGRST301" ? "you are no longer allowed to. Sign out and sign in again" :
    "the server could not be reached or did not accept it. Check your connection and try again";
  return `That change could not be saved to your account: ${why}.`;
}
