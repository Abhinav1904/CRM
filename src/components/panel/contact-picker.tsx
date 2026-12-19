"use client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Contact, Profile } from "@/lib/crm-store";

export function ContactPicker({
  contacts, users, selected, onChange, empty,
}: {
  users: Profile[];
  contacts: Contact[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  empty: string;
}) {
  const all = contacts.length > 0 && contacts.every((c) => selected.has(c.id));
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    onChange(next);
  };
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">
            <input
              type="checkbox"
              aria-label="Select all"
              checked={all}
              onChange={() => onChange(all ? new Set() : new Set(contacts.map((c) => c.id)))}
            />
          </TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Organization</TableHead>
          <TableHead>Mobile</TableHead>
          <TableHead>Assigned To</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {contacts.length === 0 && (
          <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">{empty}</TableCell></TableRow>
        )}
        {contacts.map((c) => (
          <TableRow key={c.id} data-state={selected.has(c.id) ? "selected" : undefined}>
            <TableCell>
              <input type="checkbox" aria-label={`Select ${c.name}`} checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
            </TableCell>
            <TableCell className="font-medium">{c.name}</TableCell>
            <TableCell>{c.organization}</TableCell>
            <TableCell>{c.mobile}</TableCell>
            <TableCell>{users.find((u) => u.id === c.assignedTo)?.name ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
