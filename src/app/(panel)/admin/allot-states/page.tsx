"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, selectCls } from "@/components/panel/field";
import { act, crm, isAdmin, useCrm } from "@/lib/crm-store";

type Row = { state_id: string; college_type_id: string };
const blank: Row = { state_id: "", college_type_id: "" };

export default function AllotStatesPage() {
  const { me, ready, users, states, collegeTypes, allotments } = useCrm();
  const [userId, setUserId] = useState("");
  const [rows, setRows] = useState<Row[]>([{ ...blank }, { ...blank }]);

  if (ready && !isAdmin(me)) {
    return <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">This page is for admins only.</div>;
  }

  const loadUser = (id: string) => {
    setUserId(id);
    const mine = allotments.filter((a) => a.user_id === id).map((a) => ({ state_id: a.state_id, college_type_id: a.college_type_id }));
    setRows(mine.length ? mine : [{ ...blank }, { ...blank }]);
  };
  const patch = (i: number, p: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const save = async () => {
    if (!userId) return toast.error("Select a user");
    const filled = rows.filter((r) => r.state_id || r.college_type_id);
    if (filled.some((r) => !r.state_id || !r.college_type_id)) return toast.error("Pick both a state and a college type on every row");
    const seen = new Set<string>();
    for (const r of filled) {
      const k = r.state_id + r.college_type_id;
      if (seen.has(k)) return toast.error("The same state and college type is listed twice");
      seen.add(k);
    }
    await act(() => crm.saveAllotments(userId, filled), "Allotment saved");
  };

  const sName = (id: string) => states.find((s) => s.id === id)?.name ?? "?";
  const tName = (id: string) => collegeTypes.find((t) => t.id === id)?.name ?? "?";
  const withAllot = users.filter((u) => allotments.some((a) => a.user_id === u.id));

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 border-b pb-2 font-semibold">Allot States</h2>
        <div className="max-w-sm">
          <Field id="user" label="User">
            <select id="user" className={selectCls} value={userId} onChange={(e) => loadUser(e.target.value)}>
              <option value="">-- Select user --</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}{u.role === "admin" ? " (admin)" : ""}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-4 space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="grid items-end gap-3 md:grid-cols-[1fr_1fr_auto]">
              <Field id={`state${i}`} label="State">
                <select id={`state${i}`} className={selectCls} value={r.state_id} onChange={(e) => patch(i, { state_id: e.target.value })}>
                  <option value="">-- Select state --</option>
                  {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <Field id={`type${i}`} label="College type">
                <select id={`type${i}`} className={selectCls} value={r.college_type_id} onChange={(e) => patch(i, { college_type_id: e.target.value })}>
                  <option value="">-- Select type --</option>
                  {collegeTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </Field>
              <Button type="button" variant="outline" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>Remove</Button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <Button type="button" variant="outline" onClick={() => setRows((r) => [...r, { ...blank }])}>+ Allot another state</Button>
          <Button type="button" onClick={save}>Save allotment</Button>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 font-semibold">Current allotment</h2>
        <Table>
          <TableHeader><TableRow><TableHead>User</TableHead><TableHead>State and college type</TableHead><TableHead className="w-40 text-right">Action</TableHead></TableRow></TableHeader>
          <TableBody>
            {withAllot.length === 0 && <TableRow><TableCell colSpan={3} className="py-10 text-center text-muted-foreground">Nothing allotted yet.</TableCell></TableRow>}
            {withAllot.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1.5">
                    {allotments.filter((a) => a.user_id === u.id).map((a) => (
                      <span key={a.id} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                        {sName(a.state_id)}: {tName(a.college_type_id)}
                        <button aria-label="Remove this allotment" className="text-emerald-700 hover:text-red-600" onClick={() => act(() => crm.removeAllotment(a.id), "Removed")}>×</button>
                      </span>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => loadUser(u.id)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Take back all states from ${u.name}?`)) act(() => crm.saveAllotments(u.id, []), "Allotment removed"); }}>Remove</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Toaster />
    </div>
  );
}
