"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { Field, selectCls } from "./field";
import { ItemsEditor, Subscription, Totals, addressOf, blankItem, mailto, validateDoc } from "./doc-parts";
import { actWith, calcTotal, crm, localToday, useCrm, type DocItem, type SubscriptionType } from "@/lib/crm-store";

const OPEN_STATUSES = ["Draft", "Sent", "Approved", "Rejected"];

export function ProformaForm({ id }: { id?: string }) {
  const router = useRouter();
  const { ready, clients, journals, proformas } = useCrm();
  const existing = id ? proformas.find((p) => p.id === id) : undefined;

  const [clientId, setClientId] = useState("");
  const [docDate, setDocDate] = useState(localToday());
  const [dueDate, setDueDate] = useState("");
  const [address, setAddress] = useState("");
  const [gstn, setGstn] = useState("");
  const [subType, setSubType] = useState<SubscriptionType>("Online");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [items, setItems] = useState<DocItem[]>([blankItem(), blankItem(), blankItem()]);
  const [discount, setDiscount] = useState(0);
  const [gst, setGst] = useState(0);
  const [status, setStatus] = useState("Draft");
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  const client = clients.find((c) => c.id === clientId);
  const locked = !!existing && (existing.status === "Converted" || !!existing.invoice_id);
  const total = calcTotal(items, discount, gst);
  const gstAuto = subType !== "Print"; // Online types take the client's GSTN

  useEffect(() => {
    if (!existing || loaded.current) return;
    loaded.current = true;
    setClientId(existing.client_id); setDocDate(existing.doc_date); setDueDate(existing.due_date ?? "");
    setAddress(existing.billing_address); setGstn(existing.gstn); setSubType(existing.subscription_type);
    setFrom(existing.period_from); setTo(existing.period_to); setDiscount(existing.discount); setGst(existing.gst_percent);
    setStatus(existing.status);
    crm.loadItems("proforma", existing.id).then((r) => setItems(r.length ? r : [blankItem()])).catch((e) => toast.error(e.message));
  }, [existing]);

  const pickClient = (cid: string) => {
    setClientId(cid);
    const c = clients.find((x) => x.id === cid);
    if (c) { setAddress(addressOf(c)); if (gstAuto) setGstn(c.gstn); }
  };
  const changeType = (t: SubscriptionType) => {
    setSubType(t);
    if (t !== "Print" && client) setGstn(client.gstn);
  };

  /** Save (create or update) and return the proforma id, or undefined if validation/saving failed. */
  const persist = async () => {
    const err = validateDoc({ client_id: clientId, due_date: dueDate || null, doc_date: docDate, period_from: from, period_to: to, gst, discount }, items);
    if (err) { toast.error(err); return undefined; }
    setBusy(true);
    const pid = await actWith(() => crm.saveProforma(id ?? null, {
      client_id: clientId, doc_date: docDate, due_date: dueDate || null, billing_address: address, gstn,
      subscription_type: subType, period_from: from, period_to: to, discount, gst_percent: gst, grand_total: total, status,
    }, items));
    setBusy(false);
    return pid;
  };

  const save = async () => {
    const pid = await persist();
    if (!pid) return;
    toast.success(id ? "Proforma updated" : "Proforma saved");
    if (!id) router.replace(`/sales/proforma/${pid}`);
  };
  const print = async () => { const pid = locked ? id : await persist(); if (pid) router.push(`/sales/proforma/${pid}/print`); };
  const email = async () => {
    const pid = locked ? id : await persist();
    if (!pid) return;
    if (!client?.email) return toast.error("This client has no email id");
    const no = proformas.find((p) => p.id === pid)?.proforma_no ?? existing?.proforma_no ?? "";
    window.location.href = mailto("Proforma Invoice", no, client, total);
  };
  const convert = async () => {
    const pid = await persist();
    if (!pid) return;
    const iid = await actWith(() => crm.convertProforma(pid), "Converted to invoice");
    if (iid) router.push(`/sales/invoices/${iid}`);
  };

  if (id && ready && !existing) {
    return <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">Proforma not found. <Link href="/sales/proforma" className="text-primary hover:underline">Back to proforma list</Link></div>;
  }

  return (
    <div className="space-y-4">
      <Link href="/sales/proforma" className="text-sm text-primary hover:underline">Back to proforma list</Link>
      {locked && <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">This proforma has been converted to an invoice and can no longer be edited.</div>}
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-6 rounded-lg border bg-card p-6">
        <h2 className="border-b pb-2 font-semibold">{id ? "Edit Proforma Invoice" : "New Proforma Invoice"}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field id="client" label="Client">
            <select id="client" className={selectCls} disabled={locked} value={clientId} onChange={(e) => pickClient(e.target.value)}>
              <option value="">-- Select --</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.college_name}</option>)}
            </select>
          </Field>
          <Field id="pno" label="Proforma Invoice No"><Input id="pno" readOnly value={existing?.proforma_no ?? "Auto-generated on save"} /></Field>
          <Field id="date" label="Date"><Input id="date" type="date" disabled={locked} value={docDate} onChange={(e) => setDocDate(e.target.value)} /></Field>
          <Field id="addr" label="Billing Address"><Textarea id="addr" rows={2} disabled={locked} value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
          <Field id="gstn" label="GSTN No"><Input id="gstn" readOnly={gstAuto || locked} placeholder={gstAuto ? "Auto-filled GST No." : ""} value={gstn} onChange={(e) => setGstn(e.target.value)} /></Field>
          <Field id="due" label="Due Date"><Input id="due" type="date" min={docDate} disabled={locked} value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        </div>
        <Subscription type={subType} from={from} to={to} disabled={locked} onType={changeType} onFrom={setFrom} onTo={setTo} />
        <ItemsEditor items={items} onChange={setItems} journals={journals} disabled={locked} />
        <Totals discount={discount} gst={gst} total={total} disabled={locked} onDiscount={setDiscount} onGst={setGst}>
          <Field id="status" label="Status">
            <select id="status" className={selectCls} disabled={locked} value={status} onChange={(e) => setStatus(e.target.value)}>
              {(OPEN_STATUSES.includes(status) ? OPEN_STATUSES : [...OPEN_STATUSES, status]).map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </Totals>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || locked}>{id ? "Update" : "Save"}</Button>
          {id && <Button type="button" variant="outline" onClick={() => router.push("/sales/proforma")}>Cancel</Button>}
          <Button type="button" variant="outline" disabled={busy} onClick={print}>Print / PDF</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={email}>Email</Button>
          <Button type="button" variant="outline" disabled={busy || locked} onClick={convert}>Convert to Invoice</Button>
        </div>
      </form>
      <Toaster />
    </div>
  );
}
