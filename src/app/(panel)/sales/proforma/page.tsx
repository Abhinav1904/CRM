"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isAdmin, money, useCrm } from "@/lib/crm-store";

export default function ProformaListPage() {
  const { proformas, clients, users, me } = useCrm();
  const admin = isAdmin(me);
  const [q, setQ] = useState("");
  const [user, setUser] = useState("");
  const name = new Map(clients.map((c) => [c.id, c.college_name]));
  const who = new Map(users.map((u) => [u.id, u.name]));

  const t = q.trim().toLowerCase();
  const rows = proformas
    .filter((p) => !user || p.created_by === user)
    .filter((p) => !t || p.proforma_no.toLowerCase().includes(t) || (name.get(p.client_id) ?? "").toLowerCase().includes(t));
  const cols = admin ? 7 : 6;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Input className="max-w-xs" placeholder="Search client or number" aria-label="Search client or number" value={q} onChange={(e) => setQ(e.target.value)} />
        {admin && (
          <select aria-label="Filter by user" className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={user} onChange={(e) => setUser(e.target.value)}>
            <option value="">All users</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
        <Link href="/sales/proforma/new"><Button>New Proforma</Button></Link>
      </div>
      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 font-semibold">{admin ? "All proforma invoices" : "My proforma invoices"} <span className="ml-1 text-sm font-normal text-muted-foreground">({rows.length})</span></h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proforma no</TableHead><TableHead>Date</TableHead><TableHead>Client</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead>
              {admin && <TableHead>Created by</TableHead>}
              <TableHead className="w-28 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={cols} className="py-10 text-center text-muted-foreground">No proforma invoices yet.</TableCell></TableRow>}
            {rows.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.proforma_no}</TableCell>
                <TableCell>{p.doc_date}</TableCell>
                <TableCell>{name.get(p.client_id) ?? "—"}</TableCell>
                <TableCell>{money(p.grand_total)}</TableCell>
                <TableCell>{p.status}</TableCell>
                {admin && <TableCell>{who.get(p.created_by) ?? "—"}</TableCell>}
                <TableCell className="space-x-3 text-right text-sm">
                  <Link href={`/sales/proforma/${p.id}/print`} className="text-primary hover:underline">Open</Link>
                  <Link href={`/sales/proforma/${p.id}`} className="text-primary hover:underline">Edit</Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
