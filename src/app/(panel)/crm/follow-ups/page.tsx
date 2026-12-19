"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { act, crm, localToday, useCrm, type FollowStatus } from "@/lib/crm-store";
import { cn } from "@/lib/utils";

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";
const today = localToday;
const FILTERS = ["All", "Pending", "Done", "Cancelled"] as const;
const badge: Record<FollowStatus, string> = {
  Pending: "bg-amber-100 text-amber-800",
  Done: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-neutral-200 text-neutral-600",
};

export default function FollowUpsPage() {
  const { contacts, followUps } = useCrm();
  const [contactId, setContactId] = useState("");
  const [date, setDate] = useState(today());
  const [mode, setMode] = useState("Call");
  const [notes, setNotes] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");

  const byId = new Map(contacts.map((c) => [c.id, c]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactId) return toast.error("Select a contact");
    if (!date) return toast.error("Pick a date");
    if (await act(() => crm.addFollowUp({ contactId, date, mode, notes, status: "Pending" }), "Follow-up scheduled")) setNotes("");
  };

  const rows = followUps
    .filter((f) => filter === "All" || f.status === filter)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 border-b pb-2 font-semibold">Schedule Follow-up</h2>
        {contacts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You need a contact first. <Link href="/crm/contacts" className="text-primary hover:underline">Add a contact</Link>.
          </p>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="contact">Contact</Label>
                <select id="contact" className={selectCls} value={contactId} onChange={(e) => setContactId(e.target.value)}>
                  <option value="">-- Select --</option>
                  {contacts.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.organization}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="date">Date</Label>
                <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="mode">Mode</Label>
                <select id="mode" className={selectCls} value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option>Call</option><option>WhatsApp</option><option>Email</option><option>Visit</option>
                </select>
              </div>
              <div className="space-y-1 md:col-span-4">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <div className="mt-6"><Button type="submit">Schedule</Button></div>
          </>
        )}
      </form>

      <div className="rounded-lg border bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-semibold">Follow-ups <span className="ml-1 text-sm font-normal text-muted-foreground">({rows.length})</span></h2>
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-md px-3 py-1 text-sm transition-colors",
                  filter === f ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Mode</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-32 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No follow-ups here.</TableCell>
              </TableRow>
            )}
            {rows.map((f) => {
              const c = byId.get(f.contactId);
              const overdue = f.status === "Pending" && f.date < today();
              return (
                <TableRow key={f.id}>
                  <TableCell className={cn(overdue && "font-medium text-red-600")}>
                    {f.date}{overdue && " (overdue)"}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{c?.name ?? "Deleted contact"}</div>
                    <div className="text-xs text-muted-foreground">{c?.organization}</div>
                  </TableCell>
                  <TableCell>{f.mode}</TableCell>
                  <TableCell className="max-w-xs truncate">{f.notes || "—"}</TableCell>
                  <TableCell>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", badge[f.status])}>{f.status}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    {f.status === "Pending" && (
                      <>
                        <Button size="icon" variant="ghost" aria-label="Mark done" onClick={() => act(() => crm.setFollowUpStatus(f.id, "Done"))}><Check className="size-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label="Cancel" onClick={() => act(() => crm.setFollowUpStatus(f.id, "Cancelled"))}><X className="size-4" /></Button>
                      </>
                    )}
                    <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => act(() => crm.deleteFollowUp(f.id))}><Trash2 className="size-4" /></Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <Toaster />
    </div>
  );
}
