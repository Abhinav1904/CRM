"use client";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { ContactPicker } from "@/components/panel/contact-picker";
import { act, crm, useCrm } from "@/lib/crm-store";

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

export default function TransferPage() {
  const { contacts, users, ready, error } = useCrm();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const owned = contacts.filter((c) => c.assignedTo === from);

  const transfer = async () => {
    if (!from || !to) return toast.error("Select both users");
    if (from === to) return toast.error("Choose two different users");
    if (selected.size === 0) return toast.error("Select at least one contact");
    const n = selected.size;
    const toName = users.find((u) => u.id === to)?.name;
    if (await act(() => crm.assignContacts([...selected], to), `${n} contact(s) transferred to ${toName}`)) setSelected(new Set());
  };

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex flex-wrap items-end gap-3 border-b pb-4">
        <div className="w-48 space-y-1">
          <Label htmlFor="from">From</Label>
          <select id="from" className={selectCls} value={from} onChange={(e) => { setFrom(e.target.value); setSelected(new Set()); }}>
            <option value="">-- Select --</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        <ArrowRight className="mb-2 size-5 text-muted-foreground" />
        <div className="w-48 space-y-1">
          <Label htmlFor="to">To</Label>
          <select id="to" className={selectCls} value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">-- Select --</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        <Button onClick={transfer}>Transfer ({selected.size})</Button>
      </div>
      <ContactPicker
        contacts={owned}
        users={users}
        selected={selected}
        onChange={setSelected}
        empty={error ? `Could not load: ${error}` : !ready ? "Loading…" : from ? "This user has no assigned contacts." : "Choose a user to see their contacts."}
      />
      <Toaster />
    </div>
  );
}
