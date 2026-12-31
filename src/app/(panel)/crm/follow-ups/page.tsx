"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, selectCls } from "@/components/panel/field";
import { CONVERSATION_TYPES, useCrm } from "@/lib/crm-store";

type Filters = { state: string; stream: string; type: string; name: string };
const none: Filters = { state: "", stream: "", type: "", name: "" };

export default function FollowUpPage() {
  const { me, allotments, states, collegeTypes, colleges } = useCrm();
  const [f, setF] = useState<Filters>(none);
  const [applied, setApplied] = useState<Filters>(none);

  const mine = allotments.filter((a) => a.user_id === me?.id);
  const sName = (id: string | null) => states.find((s) => s.id === id)?.name ?? "—";
  const tName = (id: string | null) => collegeTypes.find((t) => t.id === id)?.name ?? "—";
  const myStates = [...new Set(mine.map((a) => a.state_id))];
  const myStreams = [...new Set(mine.map((a) => a.college_type_id))];

  // Only colleges inside one of my allotted (state + stream) pairs.
  const rows = colleges
    .filter((c) => mine.some((a) => a.state_id === c.state_id && a.college_type_id === c.college_type_id))
    .filter((c) => !applied.state || c.state_id === applied.state)
    .filter((c) => !applied.stream || c.college_type_id === applied.stream)
    .filter((c) => !applied.type || c.conversation_type === applied.type)
    .filter((c) => !applied.name || c.name.toLowerCase().includes(applied.name.toLowerCase()))
    .sort((a, b) => (a.next_follow_up ?? "9999").localeCompare(b.next_follow_up ?? "9999"));

  return (
    <div className="space-y-6">
      <div className="ml-auto max-w-xs rounded-lg border bg-card p-4">
        <div className="mb-1 text-sm font-semibold">My states</div>
        {mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing allotted yet. Ask an admin to allot states.</p>
        ) : (
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {mine.map((a) => <li key={a.id}>{sName(a.state_id)}: {tName(a.college_type_id)}</li>)}
          </ul>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 border-b pb-2 font-semibold">Search colleges</h2>
        <div className="grid items-end gap-4 md:grid-cols-5">
          <Field id="fstate" label="State name">
            <select id="fstate" className={selectCls} value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })}>
              <option value="">My states</option>
              {myStates.map((id) => <option key={id} value={id}>{sName(id)}</option>)}
            </select>
          </Field>
          <Field id="fstream" label="Stream">
            <select id="fstream" className={selectCls} value={f.stream} onChange={(e) => setF({ ...f, stream: e.target.value })}>
              <option value="">All</option>
              {myStreams.map((id) => <option key={id} value={id}>{tName(id)}</option>)}
            </select>
          </Field>
          <Field id="ftype" label="Type">
            <select id="ftype" className={selectCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              <option value="">All</option>
              {CONVERSATION_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field id="fname" label="College name"><Input id="fname" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Button type="submit">Search</Button>
        </div>
      </form>

      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 font-semibold">Colleges <span className="ml-1 text-sm font-normal text-muted-foreground">({rows.length})</span></h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>College name</TableHead><TableHead>State</TableHead><TableHead>Stream</TableHead>
              <TableHead>Type</TableHead><TableHead>Next follow-up</TableHead><TableHead className="w-28 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No colleges match.</TableCell></TableRow>}
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{sName(c.state_id)}</TableCell>
                <TableCell>{tName(c.college_type_id)}</TableCell>
                <TableCell>{c.conversation_type ?? "—"}</TableCell>
                <TableCell>{c.next_follow_up ?? "—"}</TableCell>
                <TableCell className="text-right"><Link href={`/crm/colleges/${c.id}`} className="text-sm text-primary hover:underline">Follow up</Link></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
