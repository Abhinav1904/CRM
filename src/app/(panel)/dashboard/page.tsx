"use client";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, CheckCircle2, Clock, FileText, Package, Receipt, RotateCcw, Truck, Users } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isAdmin, localToday, monthStart, ownersOf, useCrm, type DispatchStatus } from "@/lib/crm-store";

export default function Dashboard() {
  const { clients, invoices, proformas, colleges, allotments, users, me, dispatches } = useCrm();
  const count = (s: DispatchStatus) => dispatches.filter((d) => d.status === s).length;
  const totalDispatch = dispatches.length;
  const delivered = count("Delivered");
  const inTransit = count("In Transit");
  const pending = count("Pending Dispatch");
  const failed = count("Delivery Failed");
  const returned = count("Returned");
  const deliveredPct = totalDispatch ? Math.round((delivered / totalDispatch) * 100) : 0;
  const dispatchTiles = [
    { label: "Total Dispatches", value: totalDispatch, href: "/sales/dispatch", icon: Package, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Delivered", value: delivered, href: "/sales/dispatch?status=Delivered", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
    { label: "In Transit", value: inTransit, href: "/sales/dispatch?status=In%20Transit", icon: Truck, tone: "bg-sky-50 text-sky-700" },
    { label: "Pending Dispatch", value: pending, href: "/sales/dispatch?status=Pending%20Dispatch", icon: Clock, tone: "bg-amber-50 text-amber-700" },
    { label: "Delivery Failed", value: failed, href: "/sales/dispatch?status=Delivery%20Failed", icon: AlertCircle, tone: "bg-red-50 text-red-700" },
    { label: "Returned", value: returned, href: "/sales/dispatch?status=Returned", icon: RotateCcw, tone: "bg-neutral-100 text-neutral-700" },
  ];
  const actions = [
    { n: pending, text: `parcel${pending === 1 ? "" : "s"} awaiting dispatch`, status: "Pending%20Dispatch" },
    { n: inTransit, text: `parcel${inTransit === 1 ? "" : "s"} requiring tracking`, status: "In%20Transit" },
    { n: failed, text: `failed deliver${failed === 1 ? "y" : "ies"} requiring follow-up`, status: "Delivery%20Failed" },
  ].filter((a) => a.n > 0);
  const from = monthStart();
  const to = localToday();
  const inMonth = (d: string) => d >= from && d <= to;

  // Counters always match the lists they open: same filter, same rows.
  const clientCount = clients.filter((c) => (isAdmin(me) || c.created_by === me?.id) && inMonth(c.created_at.slice(0, 10))).length;
  const invoiceCount = invoices.filter((i) => inMonth(i.invoice_date)).length;
  const proformaCount = proformas.filter((p) => inMonth(p.doc_date)).length;

  const stats = [
    { label: "Total Clients", value: clientCount, href: "/dashboard/clients", icon: Users, dark: true },
    { label: "Total Invoice", value: invoiceCount, href: "/dashboard/invoices", icon: Receipt },
    { label: "Total Proforma Invoice", value: proformaCount, href: "/dashboard/proformas", icon: FileText },
  ];
  const due = colleges.filter((c) => c.next_follow_up === to);

  return (
    <div className="space-y-8">
      <div className="grid gap-5 md:grid-cols-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.label}
              href={s.href}
              className={`group rounded-2xl p-6 transition-all hover:-translate-y-0.5 hover:shadow-xl ${
                s.dark ? "bg-neutral-950 text-white" : "border bg-card text-foreground"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`grid size-10 place-items-center rounded-xl ${s.dark ? "bg-emerald-500 text-black" : "bg-emerald-50 text-emerald-700"}`}>
                  <Icon className="size-5" />
                </span>
                <ArrowUpRight className="size-5 text-neutral-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </div>
              <div className="mt-8 text-5xl font-semibold tracking-tight">{s.value}</div>
              <div className={`mt-1 text-sm ${s.dark ? "text-neutral-400" : "text-muted-foreground"}`}>{s.label}</div>
              <div className={`mt-1 text-xs ${s.dark ? "text-neutral-500" : "text-muted-foreground"}`}>This month · view list</div>
              <div className={`mt-4 h-1.5 rounded-full ${s.dark ? "bg-white/10" : "bg-muted"}`}>
                <div className="h-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-lime-400" style={{ width: `${Math.max(4, Math.min(100, s.value * 10))}%` }} />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="space-y-5 rounded-lg border bg-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Dispatch Dashboard</h2>
          <Link href="/sales/dispatch" className="text-sm text-primary hover:underline">Manage dispatches</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {dispatchTiles.map((t) => {
            const Icon = t.icon;
            return (
              <Link key={t.label} href={t.href} className="flex items-center justify-between rounded-xl border p-4 transition-colors hover:border-emerald-500">
                <div>
                  <div className="text-3xl font-semibold tracking-tight">{t.value}</div>
                  <div className="mt-1 text-sm text-muted-foreground">{t.label}</div>
                </div>
                <span className={`grid size-10 place-items-center rounded-xl ${t.tone}`}><Icon className="size-5" /></span>
              </Link>
            );
          })}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-medium">Delivery performance</span>
            <span className="text-muted-foreground">Delivered · <span className="font-semibold text-foreground">{deliveredPct}%</span></span>
          </div>
          <div className="h-2.5 rounded-full bg-muted" role="progressbar" aria-valuenow={deliveredPct} aria-valuemin={0} aria-valuemax={100} aria-label="Delivered share of all dispatches">
            <div className="h-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-lime-400" style={{ width: `${deliveredPct}%` }} />
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-sm font-medium">Pending action</div>
          {actions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{totalDispatch === 0 ? "No dispatches recorded yet." : "Nothing pending. All parcels are accounted for."}</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {actions.map((a) => (
                <li key={a.status}><Link href={`/sales/dispatch?status=${a.status}`} className="hover:underline"><span className="font-semibold">{a.n}</span> {a.text}</Link></li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 font-semibold">Today&apos;s follow-ups <span className="ml-1 text-sm font-normal text-muted-foreground">({due.length})</span></h2>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Mobile</TableHead><TableHead>Remark</TableHead><TableHead>Assigned to</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {due.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No follow-ups due today.</TableCell></TableRow>}
            {due.map((c) => (
              <TableRow key={c.id}>
                <TableCell><Link href={`/crm/colleges/${c.id}`} className="font-medium text-primary hover:underline">{c.name}</Link></TableCell>
                <TableCell>{c.mobile || "—"}</TableCell>
                <TableCell className="max-w-xs truncate">{c.remarks || "—"}</TableCell>
                <TableCell>{ownersOf(c, allotments, users)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
