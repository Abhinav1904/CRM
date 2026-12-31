"use client";
import { MonthList } from "@/components/panel/month-list";
import { isAdmin, useCrm } from "@/lib/crm-store";

export default function ClientsThisMonth() {
  const { clients, me } = useCrm();
  const mine = clients.filter((c) => isAdmin(me) || c.created_by === me?.id);
  return (
    <MonthList
      title="Clients this month"
      filename="clients"
      columns={["College name", "Contact person", "Mobile", "City", "Added on"]}
      rows={mine.map((c) => ({
        id: c.id, date: c.created_at.slice(0, 10), href: `/clients?id=${c.id}`,
        cells: [c.college_name, c.contact_person, c.reg_mobile, c.city, c.created_at.slice(0, 10)],
      }))}
    />
  );
}
