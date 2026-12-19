"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { ContactPicker } from "@/components/panel/contact-picker";
import { act, crm, useCrm } from "@/lib/crm-store";

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

export default function AssignPage() {
  const { contacts, users, ready, error } = useCrm();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [user, setUser] = useState("");
  const unassigned = contacts.filter((c) => !c.assignedTo);
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? "user";

  const assign = async () => {
    if (!user) return toast.error("Select a user");
    if (selected.size === 0) return toast.error("Select at least one contact");
    const n = selected.size;
    if (await act(() => crm.assignContacts([...selected], user), `${n} contact(s) assigned to ${userName(user)}`)) setSelected(new Set());
  };

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4 border-b pb-4">
        <h2 className="font-semibold">
          Unassigned Contacts <span className="ml-1 text-sm font-normal text-muted-foreground">({unassigned.length})</span>
        </h2>
        <div className="flex items-end gap-2">
          <div className="w-48 space-y-1">
            <Label htmlFor="user">Assign to</Label>
            <select id="user" className={selectCls} value={user} onChange={(e) => setUser(e.target.value)}>
              <option value="">-- Select --</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <Button onClick={assign}>Assign ({selected.size})</Button>
        </div>
      </div>
      <ContactPicker
        contacts={unassigned}
        users={users}
        selected={selected}
        onChange={setSelected}
        empty={error ? `Could not load: ${error}` : !ready ? "Loading…" : contacts.length === 0 ? "No contacts yet. Add some under Add Contact." : "Every contact is assigned."}
      />
      <Toaster />
    </div>
  );
}
