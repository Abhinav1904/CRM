"use client";
import { MonthList } from "@/components/panel/month-list";
import { money, useCrm } from "@/lib/crm-store";

export default function InvoicesThisMonth() {
  const { invoices, clients } = useCrm();
  const name = new Map(clients.map((c) => [c.id, c.college_name]));
  return (
    <MonthList
      title="Invoices this month"
      filename="invoices"
      columns={["Invoice no", "Date", "Client", "Amount", "Status"]}
      rows={invoices.map((i) => ({
        id: i.id, date: i.invoice_date, href: `/sales/invoices/${i.id}/print`,
        cells: [i.invoice_no, i.invoice_date, name.get(i.client_id) ?? "", money(i.grand_total), i.status],
      }))}
    />
  );
}
