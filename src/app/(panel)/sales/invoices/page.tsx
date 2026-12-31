"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, useCrm } from "@/lib/crm-store";

export default function InvoicesPage() {
  const { proformas, invoices, clients } = useCrm();
  const [qp, setQp] = useState("");
  const [qi, setQi] = useState("");
  const name = new Map(clients.map((c) => [c.id, c.college_name]));
  const pno = new Map(proformas.map((p) => [p.id, p.proforma_no]));
  const has = (s: string, t: string) => s.toLowerCase().includes(t.trim().toLowerCase());

  // Only proformas that have no invoice yet can generate one.
  const open = proformas
    .filter((p) => !p.invoice_id && p.status !== "Converted" && p.status !== "Rejected")
    .filter((p) => has(p.proforma_no, qp) || has(name.get(p.client_id) ?? "", qp));
  const list = invoices.filter((i) => has(i.invoice_no, qi) || has(pno.get(i.proforma_id ?? "") ?? "", qi) || has(name.get(i.client_id) ?? "", qi));

  return (
    <div className="space-y-6">
      <div className="flex justify-end"><Link href="/sales/invoices/new"><Button>Generate New Invoice</Button></Link></div>

      <div className="rounded-lg border bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-semibold">Proforma invoices <span className="ml-1 text-sm font-normal text-muted-foreground">({open.length})</span></h2>
          <Input className="max-w-xs" placeholder="Search proforma no or client" value={qp} onChange={(e) => setQp(e.target.value)} />
        </div>
        <div className="max-h-[26rem] overflow-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Proforma no</TableHead><TableHead>Date</TableHead><TableHead>Client</TableHead><TableHead>Amount</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {open.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No proformas waiting for an invoice.</TableCell></TableRow>}
              {open.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.proforma_no}</TableCell><TableCell>{p.doc_date}</TableCell>
                  <TableCell>{name.get(p.client_id) ?? "—"}</TableCell><TableCell>{money(p.grand_total)}</TableCell>
                  <TableCell className="text-right"><Link href={`/sales/invoices/new?proforma=${p.id}`} className="text-sm text-primary hover:underline">Generate invoice</Link></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-semibold">List of invoices <span className="ml-1 text-sm font-normal text-muted-foreground">({list.length})</span></h2>
          <Input className="max-w-xs" placeholder="Search invoice no, proforma no or client" value={qi} onChange={(e) => setQi(e.target.value)} />
        </div>
        <div className="max-h-[26rem] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice no</TableHead><TableHead>Proforma no</TableHead><TableHead>Date</TableHead><TableHead>Client</TableHead>
                <TableHead>Amount received</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 && <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No invoices yet.</TableCell></TableRow>}
              {list.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="font-medium">{i.invoice_no}</TableCell><TableCell>{pno.get(i.proforma_id ?? "") ?? "—"}</TableCell>
                  <TableCell>{i.invoice_date}</TableCell><TableCell>{name.get(i.client_id) ?? "—"}</TableCell>
                  <TableCell>{money(i.amount_received)}</TableCell><TableCell className={i.status === "Cancelled" ? "font-medium text-red-700" : undefined}>{i.status}</TableCell>
                  <TableCell className="text-right"><Link href={`/sales/invoices/${i.id}/print`} className="text-sm text-primary hover:underline">Open</Link></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
