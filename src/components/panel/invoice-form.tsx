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
import { act, actWith, calcTotal, crm, localToday, money, useCrm, type DocItem, type Proforma, type SubscriptionType } from "@/lib/crm-store";

export function InvoiceForm({ id }: { id?: string }) {
  const router = useRouter();
  const { ready, clients, journals, proformas, invoices, payments } = useCrm();
  const existing = id ? invoices.find((i) => i.id === id) : undefined;

  const [proformaNo, setProformaNo] = useState("");
  const [proformaId, setProformaId] = useState<string | null>(null);
  const [clientId, setClientId] = useState("");
  const [recvDate, setRecvDate] = useState(localToday());
  const [utr, setUtr] = useState("");
  const [amount, setAmount] = useState(0);
  const [address, setAddress] = useState("");
  const [subType, setSubType] = useState<SubscriptionType>("Online");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [invDate, setInvDate] = useState(localToday());
  const [gstn, setGstn] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [items, setItems] = useState<DocItem[]>([blankItem(), blankItem(), blankItem()]);
  const [discount, setDiscount] = useState(0);
  const [gst, setGst] = useState(0);
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  const client = clients.find((c) => c.id === clientId);
  const total = calcTotal(items, discount, gst);
  const gstAuto = subType !== "Print";
  const mine = payments.filter((p) => p.invoice_id === id);
  const linked = !!proformaId;
  const cancelled = existing?.status === "Cancelled";

  const fillFrom = async (p: Proforma) => {
    setProformaId(p.id); setProformaNo(p.proforma_no); setClientId(p.client_id); setAddress(p.billing_address); setGstn(p.gstn);
    setSubType(p.subscription_type); setFrom(p.period_from); setTo(p.period_to); setDiscount(p.discount); setGst(p.gst_percent);
    setDueDate(p.due_date ?? "");
    setItems(await crm.loadItems("proforma", p.id).catch(() => [blankItem()]));
  };

  const hydrate = (e: NonNullable<typeof existing>) => {
    setProformaId(e.proforma_id);
    setProformaNo(proformas.find((p) => p.id === e.proforma_id)?.proforma_no ?? "");
    setClientId(e.client_id); setAddress(e.billing_address); setGstn(e.gstn); setSubType(e.subscription_type);
    setFrom(e.period_from); setTo(e.period_to); setInvDate(e.invoice_date); setDueDate(e.due_date ?? "");
    setDiscount(e.discount); setGst(e.gst_percent);
    crm.loadItems("invoice", e.id).then((r) => setItems(r.length ? r : [blankItem()])).catch((e) => toast.error(e.message));
  };

  useEffect(() => {
    if (!ready || loaded.current) return;
    loaded.current = true;
    if (existing) {
      // Deferred so the form fills in after the first paint, not synchronously inside the effect.
      Promise.resolve(existing).then(hydrate);
      return;
    }
    const pid = new URLSearchParams(window.location.search).get("proforma");
    const p = proformas.find((x) => x.id === pid);
    if (p) Promise.resolve(p).then(fillFrom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const lookup = () => {
    const t = proformaNo.trim().toLowerCase();
    if (!t) { setProformaId(null); return; }
    const p = proformas.find((x) => x.proforma_no.toLowerCase() === t);
    if (!p) return toast.error("No proforma with that number");
    if (p.invoice_id) return toast.error("That proforma already has an invoice");
    fillFrom(p);
  };

  const pickClient = (cid: string) => {
    setClientId(cid);
    const c = clients.find((x) => x.id === cid);
    if (c) { setAddress(addressOf(c)); if (gstAuto) setGstn(c.gstn); }
  };
  const changeType = (t: SubscriptionType) => { setSubType(t); if (t !== "Print" && client) setGstn(client.gstn); };

  const persist = async (withPayment: boolean) => {
    const err = validateDoc({ client_id: clientId, due_date: dueDate || null, doc_date: invDate, period_from: from, period_to: to, gst, discount }, items);
    if (err) { toast.error(err); return undefined; }
    if (withPayment && amount < 0) { toast.error("Amount received cannot be negative"); return undefined; }
    setBusy(true);
    const iid = await actWith(() => crm.saveInvoice(id ?? null, {
      client_id: clientId, invoice_date: invDate, due_date: dueDate || null, billing_address: address, gstn,
      subscription_type: subType, period_from: from, period_to: to, discount, gst_percent: gst, grand_total: total, proforma_id: proformaId,
    }, items, withPayment && amount > 0 ? { receiving_date: recvDate, utr_ref: utr, amount_received: amount } : undefined));
    setBusy(false);
    return iid;
  };

  const save = async () => {
    const iid = await persist(!id);
    if (!iid) return;
    toast.success(id ? "Invoice updated" : "Invoice saved");
    if (!id) router.replace(`/sales/invoices/${iid}`);
  };
  const print = async () => { const iid = cancelled ? id : await persist(false); if (iid) router.push(`/sales/invoices/${iid}/print`); };
  const cancelInvoice = async () => {
    if (!id || !existing) return;
    if (mine.length > 0) return toast.error("This invoice has payments recorded, so it cannot be cancelled");
    const reason = window.prompt(`Cancel invoice ${existing.invoice_no}? It keeps its number and cannot be edited or reopened.\n\nReason for cancellation:`);
    if (reason === null) return;
    if (!reason.trim()) return toast.error("A reason is required to cancel an invoice");
    await act(() => crm.cancelInvoice(id, reason), "Invoice cancelled");
  };
  const email = async () => {
    const iid = cancelled ? id : await persist(false);
    if (!iid) return;
    if (!client?.email) return toast.error("This client has no email id");
    window.location.href = mailto("Invoice", invoices.find((i) => i.id === iid)?.invoice_no ?? existing?.invoice_no ?? "", client, total);
  };
  const record = async () => {
    if (!id) return;
    if (!(amount > 0)) return toast.error("Enter the amount received");
    if (!recvDate) return toast.error("Pick the receiving date");
    if (existing && amount > existing.due + 0.001 && !confirm(`Amount is more than the ${money(existing.due)} still due. Record anyway?`)) return;
    if (await act(() => crm.addPayment({ invoice_id: id, receiving_date: recvDate, utr_ref: utr, amount_received: amount }), "Payment recorded")) { setAmount(0); setUtr(""); }
  };

  if (id && ready && !existing) {
    return <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">Invoice not found. <Link href="/sales/invoices" className="text-primary hover:underline">Back to invoices</Link></div>;
  }

  return (
    <div className="space-y-4">
      <Link href="/sales/invoices" className="text-sm text-primary hover:underline">Back to invoices</Link>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-6 rounded-lg border bg-card p-6">
        <h2 className="border-b pb-2 font-semibold">{id ? "Invoice" : "Generate New Invoice"}</h2>

        {cancelled && existing && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <span className="font-semibold">Cancelled</span> on {existing.cancelled_at?.slice(0, 10)}. Reason: {existing.cancel_reason || "—"}.
            This invoice number stays on record and the invoice can no longer be edited or paid.
          </div>
        )}

        <fieldset disabled={cancelled} className="contents">
        <div className="space-y-4 rounded-lg border border-emerald-600/40 p-4">
          <h3 className="font-semibold">Payment details</h3>
          <div className="grid gap-4 md:grid-cols-3">
            <Field id="pno" label="Proforma Number">
              <Input id="pno" disabled={!!id} value={proformaNo} placeholder="e.g. PI/2026-27/0001 (optional)" onChange={(e) => setProformaNo(e.target.value)}
                onBlur={() => !id && lookup()} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); lookup(); } }} />
            </Field>
            <Field id="client" label="Client Name">
              <select id="client" className={selectCls} disabled={linked || !!id} value={clientId} onChange={(e) => pickClient(e.target.value)}>
                <option value="">-- Select --</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.college_name}</option>)}
              </select>
            </Field>
            <Field id="recv" label="Receiving Date"><Input id="recv" type="date" value={recvDate} onChange={(e) => setRecvDate(e.target.value)} /></Field>
            <Field id="ino" label="Invoice Number"><Input id="ino" readOnly value={existing?.invoice_no ?? "Auto-generated on save"} /></Field>
            <Field id="utr" label="UTR / Ref. No."><Input id="utr" value={utr} onChange={(e) => setUtr(e.target.value)} /></Field>
            <Field id="amt" label={id ? "Amount Received (new payment)" : "Amount Received"}>
              <Input id="amt" type="number" min={0} step="0.01" value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} />
            </Field>
          </div>
          <Field id="addr" label="Billing Address"><Textarea id="addr" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
          <Subscription type={subType} from={from} to={to} onType={changeType} onFrom={setFrom} onTo={setTo} />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Field id="idate" label="Invoice Date"><Input id="idate" type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} /></Field>
          <Field id="gstn" label="GSTN No"><Input id="gstn" readOnly={gstAuto} placeholder={gstAuto ? "Auto-filled GST No." : ""} value={gstn} onChange={(e) => setGstn(e.target.value)} /></Field>
          <Field id="due" label="Due Date"><Input id="due" type="date" min={invDate} value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        </div>
        <ItemsEditor items={items} onChange={setItems} journals={journals} />
        <Totals discount={discount} gst={gst} total={total} onDiscount={setDiscount} onGst={setGst}>
          <Field id="status" label="Status"><Input id="status" readOnly value={existing ? `${existing.status} · due ${money(existing.due)}` : "Unpaid"} /></Field>
        </Totals>

        {mine.length > 0 && (
          <div className="text-sm">
            <div className="mb-1 font-medium">Payments received</div>
            {mine.map((p) => <div key={p.id} className="flex justify-between border-b py-1"><span>{p.receiving_date} · {p.utr_ref || "no ref"}</span><span>{money(p.amount_received)}</span></div>)}
          </div>
        )}
        </fieldset>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || cancelled}>{id ? "Update" : "Save"}</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={print}>Print / PDF</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={email}>Email</Button>
          <Button type="button" variant="outline" disabled={busy || !id || cancelled} onClick={record} title={id ? "" : "Save the invoice first, or enter the amount above and Save"}>Record payment</Button>
          {id && !cancelled && (
            <Button type="button" variant="outline" disabled={busy || mine.length > 0} onClick={cancelInvoice}
              className="ml-auto border-red-300 text-red-700 hover:bg-red-50"
              title={mine.length > 0 ? "Payments are recorded, so this invoice cannot be cancelled" : "Cancel this invoice"}>Cancel invoice</Button>
          )}
        </div>
      </form>
      <Toaster />
    </div>
  );
}
