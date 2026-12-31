"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, selectCls } from "@/components/panel/field";
import { act, crm, DISPATCH_STATUSES, useCrm, type DispatchStatus } from "@/lib/crm-store";
import { cn } from "@/lib/utils";

const BADGE: Record<DispatchStatus, string> = {
  "Pending Dispatch": "bg-amber-100 text-amber-800",
  "In Transit": "bg-sky-100 text-sky-800",
  Delivered: "bg-emerald-100 text-emerald-800",
  "Delivery Failed": "bg-red-100 text-red-800",
  Returned: "bg-neutral-200 text-neutral-700",
};
const BLANK = { client_id: "", invoice_id: "", description: "", courier: "", tracking_no: "", remarks: "" };

function DispatchList() {
  const { dispatches, clients, invoices } = useCrm();
  const params = useSearchParams();
  const initial = DISPATCH_STATUSES.find((s) => s === params.get("status")) ?? "";
  const [status, setStatus] = useState<string>(initial);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(BLANK);

  const name = new Map(clients.map((c) => [c.id, c.college_name]));
  const invNo = new Map(invoices.map((i) => [i.id, i.invoice_no]));
  const has = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const list = dispatches.filter((d) => (!status || d.status === status) &&
    (!q.trim() || has(name.get(d.client_id) ?? "") || has(d.tracking_no) || has(d.courier) || has(invNo.get(d.invoice_id ?? "") ?? "")));
  // Only live invoices of the chosen client can be linked.
  const clientInvoices = invoices.filter((i) => i.client_id === v.client_id && i.status !== "Cancelled");

  const close = () => { setOpen(false); setV(BLANK); };
  const save = async () => {
    if (!v.client_id) return toast.error("Select a client");
    if (!v.description.trim()) return toast.error("Say what is being dispatched");
    if (await act(() => crm.addDispatch({
      client_id: v.client_id, invoice_id: v.invoice_id || null, description: v.description.trim(),
      courier: v.courier.trim(), tracking_no: v.tracking_no.trim(), remarks: v.remarks.trim(),
    }), "Dispatch added")) close();
  };

  return (
    <div className="space-y-6">
      {!open && <Button onClick={() => setOpen(true)}>+ New Dispatch</Button>}
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 border-b pb-2 font-semibold">New Dispatch</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Field id="dclient" label="Client">
              <select id="dclient" className={selectCls} value={v.client_id} onChange={(e) => setV({ ...v, client_id: e.target.value, invoice_id: "" })}>
                <option value="">-- Select --</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.college_name}</option>)}
              </select>
            </Field>
            <Field id="dinv" label="Invoice (optional)">
              <select id="dinv" className={selectCls} value={v.invoice_id} disabled={!v.client_id} onChange={(e) => setV({ ...v, invoice_id: e.target.value })}>
                <option value="">-- None --</option>
                {clientInvoices.map((i) => <option key={i.id} value={i.id}>{i.invoice_no}</option>)}
              </select>
            </Field>
            <Field id="ddesc" label="What is being sent"><Input id="ddesc" placeholder="e.g. Journal of Nursing, Vol 4 Issue 2" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
            <Field id="dcourier" label="Courier"><Input id="dcourier" value={v.courier} onChange={(e) => setV({ ...v, courier: e.target.value })} /></Field>
            <Field id="dtrack" label="Tracking No"><Input id="dtrack" value={v.tracking_no} onChange={(e) => setV({ ...v, tracking_no: e.target.value })} /></Field>
            <Field id="drem" label="Remarks"><Input id="drem" value={v.remarks} onChange={(e) => setV({ ...v, remarks: e.target.value })} /></Field>
          </div>
          <div className="mt-6 flex gap-2"><Button type="submit">Save</Button><Button type="button" variant="outline" onClick={close}>Cancel</Button></div>
        </form>
      )}

      <div className="rounded-lg border bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Dispatches <span className="ml-1 text-sm font-normal text-muted-foreground">({list.length})</span></h2>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by status" className={cn(selectCls, "w-48")} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {DISPATCH_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <Input className="w-64" placeholder="Search client, tracking no or courier" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Client</TableHead><TableHead>Details</TableHead><TableHead>Invoice</TableHead><TableHead>Courier / Tracking</TableHead>
              <TableHead>Dispatched</TableHead><TableHead>Delivered</TableHead><TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.length === 0 && <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No dispatches {status || q ? "match this filter" : "yet"}.</TableCell></TableRow>}
            {list.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{name.get(d.client_id) ?? "—"}</TableCell>
                <TableCell className="max-w-xs whitespace-normal">{d.description}{d.remarks && <div className="text-xs text-muted-foreground">{d.remarks}</div>}</TableCell>
                <TableCell>{invNo.get(d.invoice_id ?? "") ?? "—"}</TableCell>
                <TableCell>{[d.courier, d.tracking_no].filter(Boolean).join(" · ") || "—"}</TableCell>
                <TableCell>{d.dispatched_on ?? "—"}</TableCell>
                <TableCell>{d.delivered_on ?? "—"}</TableCell>
                <TableCell>
                  <select aria-label="Change status" className={cn("rounded-full border-0 px-2.5 py-1 text-xs font-semibold", BADGE[d.status])} value={d.status}
                    onChange={(e) => act(() => crm.setDispatchStatus(d.id, e.target.value as DispatchStatus), "Status updated")}>
                    {DISPATCH_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Toaster />
    </div>
  );
}

export default function DispatchPage() {
  return <Suspense fallback={null}><DispatchList /></Suspense>;
}
