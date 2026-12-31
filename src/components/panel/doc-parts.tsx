"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, selectCls } from "./field";
import { SUBSCRIPTION_TYPES, money, type Client, type DocItem, type Journal, type SubscriptionType } from "@/lib/crm-store";

export const blankItem = (): DocItem => ({ item_name: "", quantity: 1, frequency: "", hsn_code: "4902", amount: 0 });
export const FREQUENCIES = ["Monthly", "Bi-monthly", "Quarterly", "Half-yearly", "Yearly"];

export const addressOf = (c: Client) => [c.address, c.city, c.state, c.pin_code].filter(Boolean).join(", ");

export function Subscription(p: {
  type: SubscriptionType; from: string; to: string; disabled?: boolean; error?: string;
  onType: (t: SubscriptionType) => void; onFrom: (v: string) => void; onTo: (v: string) => void;
}) {
  return (
    <div>
      <div className="mb-2 text-sm font-medium">Subscription period (month and year)</div>
      <div className="grid gap-4 md:grid-cols-3">
        <Field id="subType" label="Subscription type">
          <select id="subType" className={selectCls} disabled={p.disabled} value={p.type} onChange={(e) => p.onType(e.target.value as SubscriptionType)}>
            {SUBSCRIPTION_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field id="from" label="From (month, year)"><Input id="from" type="month" disabled={p.disabled} value={p.from} onChange={(e) => p.onFrom(e.target.value)} /></Field>
        <Field id="to" label="To (month, year)" error={p.error}><Input id="to" type="month" disabled={p.disabled} value={p.to} min={p.from} onChange={(e) => p.onTo(e.target.value)} /></Field>
      </div>
    </div>
  );
}

export function ItemsEditor({ items, onChange, journals, disabled }: { items: DocItem[]; onChange: (i: DocItem[]) => void; journals: Journal[]; disabled?: boolean }) {
  const patch = (i: number, p: Partial<DocItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div>
      <div className="mb-2 text-sm font-medium">Items</div>
      <datalist id="journal-names">{journals.map((j) => <option key={j.id} value={j.issue ? `${j.name} (${j.issue})` : j.name} />)}</datalist>
      <datalist id="frequencies">{FREQUENCIES.map((f) => <option key={f} value={f} />)}</datalist>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Journal / item name</TableHead><TableHead className="w-24">Quantity</TableHead><TableHead className="w-36">Frequency</TableHead>
            <TableHead className="w-24">HSN Code</TableHead><TableHead className="w-36">Amount</TableHead><TableHead className="w-16" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((it, i) => (
            <TableRow key={i}>
              <TableCell><Input aria-label="Item name" list="journal-names" disabled={disabled} value={it.item_name} onChange={(e) => patch(i, { item_name: e.target.value })} /></TableCell>
              <TableCell><Input aria-label="Quantity" type="number" min={1} disabled={disabled} value={it.quantity} onChange={(e) => patch(i, { quantity: Number(e.target.value) })} /></TableCell>
              <TableCell><Input aria-label="Frequency" list="frequencies" disabled={disabled} value={it.frequency} onChange={(e) => patch(i, { frequency: e.target.value })} /></TableCell>
              <TableCell><Input aria-label="HSN code" value={it.hsn_code} readOnly /></TableCell>
              <TableCell><Input aria-label="Amount" type="number" min={0} step="0.01" disabled={disabled} value={it.amount || ""} onChange={(e) => patch(i, { amount: Number(e.target.value) })} /></TableCell>
              <TableCell>{!disabled && items.length > 1 && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(items.filter((_, j) => j !== i))}>×</Button>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!disabled && <Button type="button" className="mt-3" onClick={() => onChange([...items, blankItem()])}>Add item</Button>}
    </div>
  );
}

export function Totals(p: {
  discount: number; gst: number; total: number; disabled?: boolean;
  onDiscount: (n: number) => void; onGst: (n: number) => void; children?: React.ReactNode;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-4">
      <Field id="discount" label="Discount"><Input id="discount" type="number" min={0} step="0.01" disabled={p.disabled} value={p.discount || ""} onChange={(e) => p.onDiscount(Number(e.target.value))} /></Field>
      <Field id="gst" label="GST %"><Input id="gst" type="number" min={0} max={100} step="0.01" disabled={p.disabled} value={p.gst || ""} onChange={(e) => p.onGst(Number(e.target.value))} /></Field>
      <Field id="total" label="Grand Total"><Input id="total" readOnly value={money(p.total)} /></Field>
      {p.children}
    </div>
  );
}

export function mailto(kind: "Proforma Invoice" | "Invoice", no: string, client: Client | undefined, total: number) {
  const subject = `${kind} ${no} from Theta Publishers`;
  const body = `Dear ${client?.contact_person || client?.college_name || "Sir/Madam"},\n\nPlease find ${kind} ${no} for INR ${money(total)}.\nKindly attach the PDF (Print / PDF button, then Save as PDF) before sending.\n\nRegards,\nTheta Publishers`;
  return `mailto:${client?.email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Common checks for proforma and invoice forms. Returns an error message or "". */
export function validateDoc(f: { client_id: string; due_date: string | null; doc_date: string; period_from: string; period_to: string; gst: number; discount: number }, items: DocItem[]) {
  if (!f.client_id) return "Select a client";
  if (!items.some((i) => i.item_name.trim() && i.amount > 0)) return "Add at least one item with an amount";
  if (items.some((i) => i.item_name.trim() && (i.quantity < 1 || i.amount < 0))) return "Quantity must be 1 or more and amounts cannot be negative";
  if (f.period_from && f.period_to && f.period_to < f.period_from) return "Subscription 'To' is before 'From'";
  if (f.due_date && f.due_date < f.doc_date) return "Due date is before the document date";
  if (f.gst < 0 || f.gst > 100) return "GST % must be between 0 and 100";
  if (f.discount < 0 || f.discount > items.reduce((s, i) => s + i.amount, 0)) return "Discount cannot be negative or more than the items total";
  return "";
}
