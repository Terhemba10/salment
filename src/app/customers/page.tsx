"use client";
import RecordPage from "@/components/RecordPage";
import { customerTotal, money } from "@/lib/data";
import { STATUSES } from "@/lib/types";

export default function Customers() {
  return (
    <RecordPage
      kind="customer"
      title="Customers"
      filter={{ label: "Status", options: () => STATUSES, match: (data, id, value) => data.customers.find((x) => x.id === id)?.status === value }}
      columns={(data) => {
        const of = (id: string) => data.customers.find((c) => c.id === id)!;
        return [
          { label: "Customer", value: (id) => of(id).name },
          { label: "Status", value: (id) => of(id).status },
          { label: "Industry", value: (id) => of(id).industry },
          { label: "Contacts", value: (id) => data.contacts.filter((c) => c.customerIds.includes(id)).map((c) => c.name).join(", ") },
          { label: "Deals", value: (id) => data.deals.filter((d) => d.customerId === id).map((d) => d.name).join(", ") },
          { label: "Notes", value: (id) => String(of(id).notes?.length || "") },
          { label: "Total deal value", value: (id) => money(customerTotal(data, id), data.currency), money: true },
        ];
      }}
    />
  );
}
