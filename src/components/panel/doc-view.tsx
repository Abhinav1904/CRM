"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { mailto } from "./doc-parts";
import { actWith, crm, money, useCrm, type DocItem } from "@/lib/crm-store";
import { rupeesInWords } from "@/lib/words";
import { cn } from "@/lib/utils";

const PILL: Record<string, string> = {
  Paid: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  Partial: "bg-amber-100 text-amber-800 ring-amber-300",
  Unpaid: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  Cancelled: "bg-red-100 text-red-800 ring-red-300",
  Approved: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  Converted: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  Sent: "bg-sky-100 text-sky-800 ring-sky-300",
  Rejected: "bg-red-100 text-red-800 ring-red-300",
  Draft: "bg-neutral-100 text-neutral-700 ring-neutral-300",
};

/** Read-only, printable page for a proforma or invoice. "Open" in the lists lands here. */
export function DocView({ kind, id }: { kind: "proforma" | "invoice"; id: string }) {
  const router = useRouter();
  const { ready, proformas, invoices, clients, payments } = useCrm();
  const doc = kind === "proforma" ? proformas.find((p) => p.id === id) : invoices.find((i) => i.id === id);
  const [items, setItems] = useState<DocItem[]>([]);
  useEffect(() => {
    crm.loadItems(kind, id).then(setItems).catch((e) => toast.error(e.message));
  }, [kind, id]);

  if (!doc) {
    return <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">{ready ? "Document not found." : "Loading…"}</div>;
  }
  const client = clients.find((c) => c.id === doc.client_id);
  const no = "proforma_no" in doc ? doc.proforma_no : doc.invoice_no;
  const date = "doc_date" in doc ? doc.doc_date : doc.invoice_date;
  const title = kind === "proforma" ? "Proforma Invoice" : "Invoice";
  const sum = items.reduce((s, i) => s + i.amount, 0);
  const taxable = Math.max(sum - doc.discount, 0);
  const gstAmt = Math.round(taxable * doc.gst_percent) / 100;
  const paid = payments.filter((p) => p.invoice_id === id);
  const canConvert = "doc_date" in doc && !doc.invoice_id && doc.status !== "Converted";
  const back = kind === "proforma" ? "/sales/proforma" : "/sales/invoices";
  const edit = kind === "proforma" ? `/sales/proforma/${id}` : `/sales/invoices/${id}`;
  const cancelled = "status" in doc && doc.status === "Cancelled";
  const status = doc.status;
  const contact = [client?.email, client?.reg_mobile || client?.phone].filter(Boolean).join("  ·  ");

  return (
    <div className="space-y-4">
      <div data-print-hide className="flex flex-wrap items-center gap-2">
        <Link href={back} className="mr-auto text-sm text-primary hover:underline">Back to list</Link>
        <Button onClick={() => window.print()}>Print / PDF</Button>
        <Button variant="outline" onClick={() => (client?.email ? (window.location.href = mailto(title as "Invoice", no, client, doc.grand_total)) : toast.error("This client has no email id"))}>Email</Button>
        <Link href={edit}><Button variant="outline">{kind === "proforma" ? "Edit" : cancelled ? "Details" : "Record payment"}</Button></Link>
        {canConvert && (
          <Button variant="outline" onClick={async () => { const iid = await actWith(() => crm.convertProforma(id), "Converted to invoice"); if (iid) router.push(`/sales/invoices/${iid}`); }}>Convert to Invoice</Button>
        )}
      </div>

      <div className="doc-sheet relative mx-auto max-w-3xl overflow-hidden rounded-lg border bg-white text-sm text-neutral-800 shadow-sm print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        <div className="h-2 bg-gradient-to-r from-emerald-700 via-emerald-500 to-emerald-700" />

        {cancelled && (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
            <span className="-rotate-12 select-none text-8xl font-black tracking-widest text-red-600/15">CANCELLED</span>
          </div>
        )}

        <div className="px-10 pb-10 pt-8 print:px-8">
          {/* Header */}
          <div className="flex items-start justify-between gap-6">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-xl bg-emerald-600 text-2xl font-bold text-white">θ</span>
              <div>
                <div className="text-lg font-bold uppercase leading-tight tracking-[0.18em] text-neutral-900">Theta</div>
                <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">Publishers</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-light uppercase tracking-[0.12em] text-emerald-700">{title}</div>
              <span className={cn("mt-2 inline-block rounded-full px-3 py-0.5 text-xs font-semibold uppercase tracking-wide ring-1", PILL[status] ?? PILL.Draft)}>{status}</span>
            </div>
          </div>

          {cancelled && "cancel_reason" in doc && (
            <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-red-800">
              <span className="font-semibold">This invoice is cancelled</span>
              {"cancelled_at" in doc && doc.cancelled_at ? ` on ${doc.cancelled_at.slice(0, 10)}` : ""}
              {doc.cancel_reason ? `. Reason: ${doc.cancel_reason}` : ""}
            </div>
          )}

          {/* Number / dates */}
          <div className="mt-6 grid grid-cols-3 divide-x divide-emerald-200 rounded-lg border border-emerald-200 bg-emerald-50/60 py-3 text-center">
            <div><div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">{title} No</div><div className="mt-0.5 font-mono text-base font-semibold text-neutral-900">{no}</div></div>
            <div><div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">Date</div><div className="mt-0.5 text-base font-semibold text-neutral-900">{date}</div></div>
            <div><div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">Due Date</div><div className="mt-0.5 text-base font-semibold text-neutral-900">{doc.due_date ?? "—"}</div></div>
          </div>

          {/* Parties */}
          <div className="mt-6 grid gap-4 md:grid-cols-2 print:grid-cols-2">
            <div className="rounded-lg border border-neutral-200 p-4">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Bill to</div>
              <div className="text-base font-semibold text-neutral-900">{client?.college_name ?? "—"}</div>
              {doc.billing_address && <div className="mt-1 whitespace-pre-line text-neutral-600">{doc.billing_address}</div>}
              {doc.gstn && <div className="mt-2 text-neutral-700"><span className="text-neutral-500">GSTN:</span> <span className="font-mono">{doc.gstn}</span></div>}
              {contact && <div className="mt-1 text-xs text-neutral-500">{contact}</div>}
            </div>
            <div className="rounded-lg border border-neutral-200 p-4">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Subscription</div>
              <div className="text-base font-semibold text-neutral-900">{doc.subscription_type}</div>
              <div className="mt-1 text-neutral-600">Period: {doc.period_from || "—"} to {doc.period_to || "—"}</div>
            </div>
          </div>

          {/* Items */}
          <table className="mt-6 w-full border-collapse text-left">
            <thead>
              <tr className="bg-emerald-700 text-xs uppercase tracking-wider text-white">
                <th className="w-10 rounded-tl-md py-2.5 pl-3">#</th><th className="py-2.5 pr-2">Item</th><th className="px-2 text-center">Qty</th>
                <th className="px-2">Frequency</th><th className="px-2">HSN</th><th className="rounded-tr-md py-2.5 pl-2 pr-3 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-neutral-400">No items</td></tr>}
              {items.map((i, n) => (
                <tr key={n} className={cn("break-inside-avoid border-b border-neutral-200", n % 2 === 1 && "bg-neutral-50")}>
                  <td className="py-2.5 pl-3 text-neutral-400">{n + 1}</td>
                  <td className="py-2.5 pr-2 font-medium text-neutral-900">{i.item_name}</td>
                  <td className="px-2 text-center">{i.quantity}</td>
                  <td className="px-2 text-neutral-600">{i.frequency || "—"}</td>
                  <td className="px-2 font-mono text-xs text-neutral-600">{i.hsn_code}</td>
                  <td className="py-2.5 pl-2 pr-3 text-right tabular-nums">{money(i.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="mt-5 grid gap-6 md:grid-cols-[1fr_17rem] print:grid-cols-[1fr_17rem]">
            <div className="break-inside-avoid space-y-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Amount in words</div>
                <div className="mt-0.5 font-medium text-neutral-800">{rupeesInWords(doc.grand_total)}</div>
              </div>
              {kind === "proforma" && (
                <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                  This is a proforma invoice, issued for approval and payment. It is not a tax invoice.
                </div>
              )}
            </div>
            <div className="break-inside-avoid space-y-1.5">
              <div className="flex justify-between"><span className="text-neutral-500">Subtotal</span><span className="tabular-nums">{money(sum)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Discount</span><span className="tabular-nums">- {money(doc.discount)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">GST ({doc.gst_percent}%)</span><span className="tabular-nums">{money(gstAmt)}</span></div>
              <div className="flex items-center justify-between rounded-md bg-emerald-700 px-3 py-2.5 text-base font-bold text-white">
                <span>Grand Total</span><span className="tabular-nums">INR {money(doc.grand_total)}</span>
              </div>
              {"amount_received" in doc && (
                <>
                  <div className="flex justify-between pt-1"><span className="text-neutral-500">Received</span><span className="tabular-nums">{money(doc.amount_received)}</span></div>
                  <div className={cn("flex justify-between font-semibold", doc.due > 0 ? "text-red-700" : "text-emerald-700")}><span>Balance due</span><span className="tabular-nums">{money(doc.due)}</span></div>
                </>
              )}
            </div>
          </div>

          {/* Payments */}
          {kind === "invoice" && paid.length > 0 && (
            <div className="mt-6 break-inside-avoid">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Payments received</div>
              <table className="w-full text-left">
                <thead><tr className="border-b border-neutral-300 text-xs uppercase text-neutral-500"><th className="py-1">Date</th><th>UTR / Ref no</th><th className="text-right">Amount (INR)</th></tr></thead>
                <tbody>
                  {paid.map((p) => (
                    <tr key={p.id} className="border-b border-neutral-100"><td className="py-1.5">{p.receiving_date}</td><td className="font-mono text-xs">{p.utr_ref || "—"}</td><td className="text-right tabular-nums">{money(p.amount_received)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer */}
          <div className="mt-12 flex break-inside-avoid items-end justify-between gap-6 border-t border-neutral-200 pt-4">
            <div className="text-xs text-neutral-500">
              <div className="font-semibold text-neutral-700">Thank you for your business.</div>
              <div>This is a computer-generated document.</div>
            </div>
            <div className="w-52 text-center text-xs text-neutral-600">
              <div className="mb-1 h-12 border-b border-neutral-400" />
              Authorised Signatory<br /><span className="font-semibold text-neutral-800">for Theta Publishers</span>
            </div>
          </div>
        </div>
      </div>
      <Toaster />
    </div>
  );
}
