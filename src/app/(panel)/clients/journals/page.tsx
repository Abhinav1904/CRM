"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field } from "@/components/panel/field";
import { act, crm, useCrm } from "@/lib/crm-store";

export default function JournalInfoPage() {
  const { journals } = useCrm();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: "", issue: "", company_name: "" });
  const close = () => { setOpen(false); setV({ name: "", issue: "", company_name: "" }); };
  const save = async () => {
    if (!v.name.trim()) return toast.error("Journal name is required");
    if (await act(() => crm.addJournal({ name: v.name.trim(), issue: v.issue.trim(), company_name: v.company_name.trim() }), "Journal added")) close();
  };
  return (
    <div className="space-y-6">
      {!open && <Button onClick={() => setOpen(true)}>+ Add Journal</Button>}
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 border-b pb-2 font-semibold">Add Journal</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Field id="jname" label="Journal Name"><Input id="jname" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
            <Field id="jissue" label="Issue"><Input id="jissue" value={v.issue} onChange={(e) => setV({ ...v, issue: e.target.value })} /></Field>
            <Field id="jcompany" label="Company Name"><Input id="jcompany" value={v.company_name} onChange={(e) => setV({ ...v, company_name: e.target.value })} /></Field>
          </div>
          <div className="mt-6 flex gap-2"><Button type="submit">Save</Button><Button type="button" variant="outline" onClick={close}>Cancel</Button></div>
        </form>
      )}
      <div className="rounded-lg border bg-card p-6">
        <Table>
          <TableHeader><TableRow><TableHead>Journal Name</TableHead><TableHead>Issue</TableHead><TableHead>Company Name</TableHead></TableRow></TableHeader>
          <TableBody>
            {journals.length === 0 && <TableRow><TableCell colSpan={3} className="py-10 text-center text-muted-foreground">No journals yet.</TableCell></TableRow>}
            {journals.map((j) => (
              <TableRow key={j.id}><TableCell className="font-medium">{j.name}</TableCell><TableCell>{j.issue || "—"}</TableCell><TableCell>{j.company_name || "—"}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Toaster />
    </div>
  );
}
