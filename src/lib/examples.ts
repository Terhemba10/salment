import { todayISO } from "./data";
import { Data } from "./types";

/** Clearly fictional sample records. Follow-up dates are relative to today. */
export function exampleData(): Data {
  const day = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return todayISO(d);
  };
  return {
    currency: "USD",
    tasks: [],
    products: [],
    invoices: [],
    expenses: [],
    retired: [],
    customers: [
      { id: "ex-c1", name: "Example Bakery Co.", status: "Active", industry: "Food and drink" },
      { id: "ex-c2", name: "Example Dental Studio", status: "Lead", industry: "Healthcare" },
      { id: "ex-c3", name: "Example Law Group", status: "Active", industry: "Legal" },
      { id: "ex-c4", name: "Example Fitness Club", status: "On hold", industry: "Leisure" },
    ],
    contacts: [
      { id: "ex-p1", name: "Example Alex Rivera", email: "alex@bakery.example.com", phone: "+1 212 555 0101", jobTitle: "Owner", customerIds: ["ex-c1"] },
      { id: "ex-p2", name: "Example Sam Chen", email: "sam@dental.example.com", phone: "+1 212 555 0102", jobTitle: "Office manager", customerIds: ["ex-c2"] },
      { id: "ex-p3", name: "Example Jordan Blake", email: "jordan@law.example.com", phone: "+1 212 555 0103", jobTitle: "Partner", customerIds: ["ex-c3"] },
      { id: "ex-p4", name: "Example Taylor Okafor", email: "taylor@fitness.example.com", phone: "+1 212 555 0104", jobTitle: "Operations lead", customerIds: ["ex-c4"] },
    ],
    deals: [
      { id: "ex-d1", name: "Example Wi-Fi upgrade", stage: "Quote sent", value: 4200, followUpDate: day(-3), nextStep: "Call about the quote", customerId: "ex-c1", contactIds: ["ex-p1"] },
      { id: "ex-d2", name: "Example new workstations", stage: "New enquiry", value: 7800, followUpDate: day(2), nextStep: "Book a site visit", customerId: "ex-c2", contactIds: ["ex-p2"] },
      { id: "ex-d3", name: "Example server migration", stage: "Negotiation", value: 15500, followUpDate: day(0), nextStep: "Agree the start date", customerId: "ex-c3", contactIds: ["ex-p3"] },
      { id: "ex-d4", name: "Example security cameras", stage: "Site assessment", value: 3100, followUpDate: day(6), nextStep: "Write up findings", customerId: "ex-c4", contactIds: ["ex-p4"] },
      { id: "ex-d5", name: "Example backup plan", stage: "Won", value: 1800, followUpDate: "", nextStep: "", customerId: "ex-c1", contactIds: ["ex-p1"], wonDate: day(-12) },
      { id: "ex-d7", name: "Example laptop refresh", stage: "Won", value: 6400, followUpDate: "", nextStep: "", customerId: "ex-c2", contactIds: ["ex-p2"], wonDate: day(-55) },
      { id: "ex-d8", name: "Example firewall replacement", stage: "Won", value: 2900, followUpDate: "", nextStep: "", customerId: "ex-c3", contactIds: ["ex-p3"], wonDate: day(-118) },
      { id: "ex-d9", name: "Example support contract", stage: "Won", value: 9600, followUpDate: "", nextStep: "", customerId: "ex-c4", contactIds: ["ex-p4"], wonDate: day(-190) },
      { id: "ex-d10", name: "Example email migration", stage: "Won", value: 3500, followUpDate: "", nextStep: "", customerId: "ex-c1", contactIds: ["ex-p1"], wonDate: day(-280) },
      { id: "ex-d6", name: "Example phone system", stage: "Lost", value: 5400, followUpDate: "", nextStep: "", customerId: "ex-c3", contactIds: ["ex-p3"] },
    ],
  };
}
