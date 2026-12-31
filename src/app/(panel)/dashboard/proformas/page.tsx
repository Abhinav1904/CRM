"use client";
import { MonthList } from "@/components/panel/month-list";
import { money, useCrm } from "@/lib/crm-store";

export default function ProformasThisMonth() {
  const { proformas, clients } = useCrm();
  const name = new Map(clients.map((c) => [c.id, c.college_name]));
  return (
    <MonthList
      title="Proforma invoices this month"
      filename="proforma-invoices"
      columns={["Proforma no", "Date", "Client", "Amount", "Status"]}
      rows={proformas.map((p) => ({
        id: p.id, date: p.doc_date, href: `/sales/proforma/${p.id}/print`,
        cells: [p.proforma_no, p.doc_date, name.get(p.client_id) ?? "", money(p.grand_total), p.status],
      }))}
    />
  );
}
