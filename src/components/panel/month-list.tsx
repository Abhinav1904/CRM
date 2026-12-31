"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { localToday, monthStart } from "@/lib/crm-store";
import { exportXlsx } from "@/lib/export";

export type MonthRow = { id: string; date: string; href: string; cells: (string | number)[] };

/** Dashboard drill-down: From defaults to the 1st of this month, To to today. */
export function MonthList({ title, columns, rows, filename }: { title: string; columns: string[]; rows: MonthRow[]; filename: string }) {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(localToday());
  const [applied, setApplied] = useState({ from: monthStart(), to: localToday() });
  const shown = rows.filter((r) => r.date >= applied.from && r.date <= applied.to);
  return (
    <div className="space-y-4">
      <Link href="/dashboard" className="text-sm text-primary hover:underline">Back to Dashboard</Link>
      <form
        onSubmit={(e) => { e.preventDefault(); setApplied({ from, to }); }}
        className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4"
      >
        <div className="space-y-1"><Label htmlFor="from">From Date</Label><Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="to">To Date</Label><Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <Button type="submit">Search</Button>
        <Button type="button" variant="outline" onClick={() => exportXlsx(filename, columns, shown.map((r) => r.cells))}>Export</Button>
      </form>
      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 font-semibold">{title} <span className="ml-1 text-sm font-normal text-muted-foreground">({shown.length})</span></h2>
        <Table>
          <TableHeader><TableRow>{columns.map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {shown.length === 0 && (
              <TableRow><TableCell colSpan={columns.length} className="py-10 text-center text-muted-foreground">No records this month</TableCell></TableRow>
            )}
            {shown.map((r) => (
              <TableRow key={r.id}>
                {r.cells.map((c, i) => (
                  <TableCell key={i}>{i === 0 ? <Link href={r.href} className="font-medium text-primary hover:underline">{c || "—"}</Link> : c || "—"}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
