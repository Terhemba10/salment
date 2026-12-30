"use client";
import RecordPage from "@/components/RecordPage";
import { customerName } from "@/lib/data";

export default function Contacts() {
  return (
    <RecordPage
      kind="contact"
      title="Contacts"
      columns={(data) => {
        const of = (id: string) => data.contacts.find((c) => c.id === id)!;
        return [
          { label: "Contact", value: (id) => of(id).name },
          { label: "Email", value: (id) => of(id).email },
          { label: "Phone", value: (id) => of(id).phone },
          { label: "Job title", value: (id) => of(id).jobTitle },
          { label: "Customers", value: (id) => of(id).customerIds.map((c) => customerName(data, c)).filter(Boolean).join(", ") },
          { label: "Deals", value: (id) => data.deals.filter((d) => d.contactIds.includes(id)).map((d) => d.name).join(", ") },
        ];
      }}
    />
  );
}
