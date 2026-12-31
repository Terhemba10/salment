"use client";
import { Mail, Phone } from "lucide-react";
import RecordPage from "@/components/RecordPage";
import { customerName } from "@/lib/data";

export default function Contacts() {
  return (
    <RecordPage
      kind="contact"
      title="Contacts"
      filter={{
        label: "Customer",
        options: (data) => [...new Set(data.customers.map((c) => c.name))].sort(),
        match: (data, id, value) => !!data.contacts.find((c) => c.id === id)?.customerIds.some((c) => customerName(data, c) === value),
      }}
      columns={(data) => {
        const of = (id: string) => data.contacts.find((c) => c.id === id)!;
        return [
          { label: "Contact", value: (id) => of(id).name },
          {
            label: "Email",
            value: (id) => of(id).email,
            render: (id) => (
              <span className="detail">
                <Mail aria-hidden />
                {of(id).email}
              </span>
            ),
          },
          {
            label: "Phone",
            value: (id) => of(id).phone,
            render: (id) => (
              <span className="detail date">
                <Phone aria-hidden />
                {of(id).phone}
              </span>
            ),
          },
          { label: "Job title", value: (id) => of(id).jobTitle },
          { label: "Customers", value: (id) => of(id).customerIds.map((c) => customerName(data, c)).filter(Boolean).join(", ") },
          { label: "Deals", value: (id) => data.deals.filter((d) => d.contactIds.includes(id)).map((d) => d.name).join(", ") },
        ];
      }}
    />
  );
}
