"use client";
import { useState } from "react";
import Link from "next/link";
import { BellRing, Check, Phone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { act, crm, localToday, useCrm } from "@/lib/crm-store";
import { cn } from "@/lib/utils";

const today = localToday;
const selectCls = "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

export default function TodayPage() {
  const { contacts, followUps, users } = useCrm();
  const [user, setUser] = useState("");
  const t = today();
  const byId = new Map(contacts.map((c) => [c.id, c]));

  const due = followUps
    .filter((f) => f.status === "Pending" && f.date <= t)
    .filter((f) => !user || byId.get(f.contactId)?.assignedTo === user)
    .sort((a, b) => a.date.localeCompare(b.date));
  const overdue = due.filter((f) => f.date < t).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><BellRing className="size-5" /></span>
          <div>
            <div className="font-semibold">{due.length} follow-up{due.length === 1 ? "" : "s"} need attention</div>
            <div className="text-sm text-muted-foreground">{overdue} overdue · {due.length - overdue} due today</div>
          </div>
        </div>
        <select className={selectCls} value={user} onChange={(e) => setUser(e.target.value)} aria-label="Filter by user">
          <option value="">All users</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </div>

      {due.length === 0 && (
        <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
          You&apos;re all caught up. Schedule more under <Link href="/crm/follow-ups" className="text-primary hover:underline">Follow Up</Link>.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {due.map((f) => {
          const c = byId.get(f.contactId);
          const late = f.date < t;
          return (
            <div key={f.id} className={cn("rounded-lg border bg-card p-5", late && "border-red-200")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold">{c?.name ?? "Deleted contact"}</div>
                  <div className="text-sm text-muted-foreground">{c?.organization}</div>
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", late ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>
                  {late ? `Overdue · ${f.date}` : "Today"}
                </span>
              </div>
              <div className="mt-3 text-sm">
                <span className="font-medium">{f.mode}</span>{f.notes && <> — {f.notes}</>}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">Assigned: {users.find((u) => u.id === c?.assignedTo)?.name ?? "Unassigned"}</div>
              <div className="mt-4 flex items-center gap-2">
                {c && (
                  <a href={`tel:${c.mobile}`} className="mr-auto inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                    <Phone className="size-4" /> {c.mobile}
                  </a>
                )}
                <Button size="sm" onClick={() => act(() => crm.setFollowUpStatus(f.id, "Done"))}><Check /> Done</Button>
                <Button size="sm" variant="outline" onClick={() => act(() => crm.setFollowUpStatus(f.id, "Cancelled"))}><X /> Cancel</Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
