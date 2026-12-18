"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { ContactPicker } from "@/components/panel/contact-picker";
import { crm, useCrm, USERS } from "@/lib/crm-store";

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

export default function AssignPage() {
  const { contacts } = useCrm();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [user, setUser] = useState("");
  const unassigned = contacts.filter((c) => !c.assignedTo);

  const assign = () => {
    if (!user) return toast.error("Select a user");
    if (selected.size === 0) return toast.error("Select at least one contact");
    crm.assignContacts([...selected], user);
    toast.success(`${selected.size} contact(s) assigned to ${user}`);
    setSelected(new Set());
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
              {USERS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
          <Button onClick={assign}>Assign ({selected.size})</Button>
        </div>
      </div>
      <ContactPicker
        contacts={unassigned}
        selected={selected}
        onChange={setSelected}
        empty={contacts.length === 0 ? "No contacts yet. Add some under Add Contact." : "Every contact is assigned."}
      />
      <Toaster />
    </div>
  );
}
