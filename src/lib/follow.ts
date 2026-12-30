// The follow-up actions shared by the Today page and the dashboard.
import { commit } from "./store";
import { Deal } from "./types";

/** An empty date marks the follow-up as done. */
export const setFollowUp = (deal: Deal, followUpDate: string) => commit([{ op: "save", kind: "deal", record: { ...deal, followUpDate } }]);
