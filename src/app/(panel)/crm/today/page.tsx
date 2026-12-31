"use client";
import { useState } from "react";
import Link from "next/link";
import { BellRing, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/panel/field";
import { localToday, useCrm, type College } from "@/lib/crm-store";
import { cn } from "@/lib/utils";

export default function TodayPage() {
  const { colleges, states } = useCrm();
  const t = localToday();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [applied, setApplied] = useState<{ from: string; to: string } | null>(null);
  const ranged = applied
    ? colleges
        .filter((c) => c.next_follow_up && (!applied.from || c.next_follow_up >= applied.from) && (!applied.to || c.next_follow_up <= applied.to))
        .sort((a, b) => a.next_follow_up!.localeCompare(b.next_follow_up!))
    : [];
  const today = colleges.filter((c) => c.next_follow_up === t);
  // A missed date would otherwise vanish forever, so overdue ones are listed separately.
  const overdue = colleges.filter((c) => c.next_follow_up && c.next_follow_up < t).sort((a, b) => a.next_follow_up!.localeCompare(b.next_follow_up!));
  const sName = (id: string | null) => states.find((s) => s.id === id)?.name;

  const card = (c: College, late: boolean, showDate = false) => (
    <Link
      key={c.id}
      href={`/crm/colleges/${c.id}`}
      className={cn("flex items-center justify-between gap-3 rounded-lg border bg-card px-5 py-4 transition-colors hover:border-emerald-500", late && "border-red-200")}
    >
      <div>
        <div className="font-semibold">{c.name}</div>
        <div className="text-xs text-muted-foreground">{[sName(c.state_id), c.conversation_type].filter(Boolean).join(" · ")}</div>
      </div>
      <div className="flex items-center gap-3 text-sm">
        {c.mobile && <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Phone className="size-4" />{c.mobile}</span>}
        {late && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Overdue · {c.next_follow_up}</span>}
        {showDate && !late && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{c.next_follow_up}</span>}
      </div>
    </Link>
  );

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => { e.preventDefault(); setApplied({ from, to }); }}
        className="rounded-lg border bg-card p-6"
      >
        <div className="grid items-end gap-4 md:grid-cols-[1fr_1fr_auto_auto]">
          <Field id="from" label="From Date"><Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field id="to" label="To Date"><Input id="to" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <Button type="submit" disabled={!from && !to}>Search</Button>
          <Button type="button" variant="outline" disabled={!applied} onClick={() => { setApplied(null); setFrom(""); setTo(""); }}>Clear</Button>
        </div>
      </form>

      {applied ? (
        <div className="space-y-3">
          <h2 className="font-semibold">
            {ranged.length} follow-up{ranged.length === 1 ? "" : "s"} scheduled
            {applied.from && ` from ${applied.from}`}{applied.to && ` to ${applied.to}`}
          </h2>
          {ranged.length === 0 && <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">No follow-ups scheduled in this period.</div>}
          {ranged.map((c) => card(c, c.next_follow_up! < t, true))}
        </div>
      ) : (
      <>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><BellRing className="size-5" /></span>
        <div>
          <div className="font-semibold">{today.length} follow-up{today.length === 1 ? "" : "s"} today</div>
          <div className="text-sm text-muted-foreground">Colleges with a follow-up date of today. Click one to open it.</div>
        </div>
      </div>
      {today.length === 0 && (
        <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
          You&apos;re all caught up. Set next dates under <Link href="/crm/follow-ups" className="text-primary hover:underline">Follow Up</Link>.
        </div>
      )}
      <div className="space-y-3">{today.map((c) => card(c, false))}</div>
      {overdue.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold">Overdue ({overdue.length})</h2>
          {overdue.map((c) => card(c, true))}
        </div>
      )}
      </>
      )}
    </div>
  );
}
