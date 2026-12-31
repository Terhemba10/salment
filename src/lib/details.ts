// The visitor's profile and business details. Pure: saved data is checked here before it is used.
export type Details = {
  name: string;
  phone: string;
  businessName: string;
  logo: string; // a small PNG or JPEG data URL, or ""
  address: string;
  email: string;
  businessPhone: string;
  target: number | null; // monthly sales target, in the chosen currency
  business: string; // what kind of business, from first-time setup
  hidden: string[]; // features turned off; see features.ts
  agentOff: boolean;
  setupDone: boolean;
};

export const emptyDetails: Details = { name: "", phone: "", businessName: "", logo: "", address: "", email: "", businessPhone: "", target: null, business: "", hidden: [], agentOff: false, setupDone: false };
export const MAX_LOGO = 150_000;

export function parseDetails(raw: unknown): Details {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (key: string, max: number) => (typeof d[key] === "string" ? (d[key] as string).slice(0, max) : "");
  const logo = typeof d.logo === "string" && d.logo.length <= MAX_LOGO && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d.logo) ? d.logo : "";
  const target = typeof d.target === "number" && Number.isFinite(d.target) && d.target > 0 ? d.target : null;
  return {
    name: text("name", 100),
    phone: text("phone", 50),
    businessName: text("businessName", 100),
    logo,
    address: text("address", 200),
    email: text("email", 100),
    businessPhone: text("businessPhone", 50),
    target,
    business: text("business", 100),
    hidden: Array.isArray(d.hidden) ? d.hidden.filter((h): h is string => typeof h === "string").slice(0, 20) : [],
    agentOff: d.agentOff === true,
    setupDone: d.setupDone === true,
  };
}

export const hasDetails = (d: Details) => JSON.stringify(d) !== JSON.stringify(emptyDetails);

/** The lines printed under the business name on a quote. */
export const contactLines = (d: Details) => [d.address, d.email, d.businessPhone].map((s) => s.trim()).filter(Boolean).join("\n");

/** Business name and contact text typed on a quote before the Business tab existed. */
export function oldQuoteBusiness(owner: string): { business: string; contact: string } {
  try {
    const old = JSON.parse(localStorage.getItem(`salment:business:${owner}`) ?? "null");
    return { business: String(old?.business ?? ""), contact: String(old?.contact ?? "") };
  } catch {
    return { business: "", contact: "" };
  }
}
