"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, selectCls } from "@/components/panel/field";
import { act, actWith, crm, useCrm, type CollegeInput } from "@/lib/crm-store";
import { readXlsx } from "@/lib/export";

const blank: CollegeInput = {
  contact_type_id: null, sub_category_id: null, college_type_id: null, name: "", mobile: "", phone: "", email: "",
  state_id: null, city_id: null, address: "", remarks: "",
};
const N = (v: string) => v || null;
const MOBILE = /^[6-9]\d{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ImportPlan = { ok: CollegeInput[]; skipped: string[] };

export default function AddCollegePage() {
  const { colleges, states, cities, collegeTypes, contactTypes, subCategories } = useCrm();
  const [v, setV] = useState<CollegeInput>(blank);
  const [editId, setEditId] = useState<string | null>(null);
  const [dups, setDups] = useState<{ id: string; name: string }[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (p: Partial<CollegeInput>) => setV((x) => ({ ...x, ...p }));
  const reset = () => { setV(blank); setEditId(null); setDups([]); setErrors({}); };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!v.name.trim()) e.name = "Required";
    if (!v.state_id) e.state_id = "Required";
    if (!v.college_type_id) e.college_type_id = "Required";
    if (v.mobile && !MOBILE.test(v.mobile)) e.mobile = "Enter a valid 10-digit mobile";
    if (v.email && !EMAIL.test(v.email)) e.email = "Invalid email";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async (force = false) => {
    if (!validate()) return;
    if (!force) {
      const found = (await actWith(() => crm.findDuplicates(v.mobile, v.email))) ?? [];
      const others = found.filter((d) => d.id !== editId);
      if (others.length) { setDups(others); return; }
    }
    setDups([]);
    const ok = editId
      ? await act(() => crm.updateCollege(editId, v), "College updated")
      : await act(() => crm.addCollege(v), "College saved");
    if (ok) reset();
  };

  const load = (id: string) => {
    const c = colleges.find((x) => x.id === id);
    if (!c) return;
    const { id: _id, created_by: _cb, created_at: _ca, conversation_type: _ct, next_follow_up: _nf, client_id: _ci, ...rest } = c;
    void _id; void _cb; void _ca; void _ct; void _nf; void _ci;
    setV(rest);
    setEditId(id);
    setErrors({});
    setDups([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const stateCities = cities.filter((c) => c.state_id === v.state_id);
  const subs = subCategories.filter((s) => s.contact_type_id === v.contact_type_id);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const rows = await readXlsx(file);
      if (!rows.length) { toast.error("No rows found. The first row must be the column headings."); return; }
      const find = (list: { id: string; name: string }[], name: string) => list.find((x) => x.name.toLowerCase() === name.toLowerCase())?.id ?? null;
      const mobiles = rows.map((r) => r.mobile ?? "").filter(Boolean);
      const emails = rows.map((r) => (r.email ?? "").toLowerCase()).filter(Boolean);
      const existing = await crm.duplicateKeys(mobiles, emails);
      const seenM = new Set(existing.map((e) => e.mobile).filter(Boolean));
      const seenE = new Set(existing.map((e) => e.email).filter(Boolean));
      const ok: CollegeInput[] = [];
      const skipped: string[] = [];
      for (const [i, r] of rows.entries()) {
        const line = i + 2;
        const name = r.name || r["college name"] || "";
        if (!name) { skipped.push(`Row ${line}: name is empty`); continue; }
        const state = states.find((s) => s.name.toLowerCase() === (r.state ?? "").toLowerCase());
        const stream = find(collegeTypes, r.stream || r["college type"] || "");
        if (!state) { skipped.push(`Row ${line} (${name}): unknown state "${r.state ?? ""}"`); continue; }
        if (!stream) { skipped.push(`Row ${line} (${name}): unknown stream "${r.stream || r["college type"] || ""}"`); continue; }
        const mobile = r.mobile ?? "";
        const email = (r.email ?? "").toLowerCase();
        if (mobile && !MOBILE.test(mobile)) { skipped.push(`Row ${line} (${name}): invalid mobile`); continue; }
        if ((mobile && seenM.has(mobile)) || (email && seenE.has(email))) { skipped.push(`Row ${line} (${name}): duplicate mobile or email`); continue; }
        if (mobile) seenM.add(mobile);
        if (email) seenE.add(email);
        let city = cities.find((c) => c.state_id === state.id && c.name.toLowerCase() === (r.city ?? "").toLowerCase())?.id ?? null;
        if (!city && r.city) city = await crm.addCity(state.id, r.city).catch(() => null);
        const ct = find(contactTypes, r["contact type"] ?? "");
        ok.push({
          contact_type_id: ct,
          sub_category_id: subCategories.find((s) => s.contact_type_id === ct && s.name.toLowerCase() === (r["sub category"] ?? "").toLowerCase())?.id ?? null,
          college_type_id: stream, name, mobile, phone: r.phone ?? "", email: r.email ?? "", state_id: state.id, city_id: city,
          address: r.address ?? "", remarks: r.remarks ?? "",
        });
      }
      setPlan({ ok, skipped });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read that file");
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    if (!plan?.ok.length) return;
    setBusy(true);
    if (await act(() => crm.importColleges(plan.ok), `${plan.ok.length} colleges imported`)) setPlan(null);
    setBusy(false);
  };

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return colleges.filter((c) => !t || c.name.toLowerCase().includes(t) || c.mobile.includes(t)).slice(0, 50);
  }, [colleges, q]);
  const sName = (id: string | null) => states.find((s) => s.id === id)?.name ?? "—";
  const tName = (id: string | null) => collegeTypes.find((s) => s.id === id)?.name ?? "—";

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 border-b pb-2 font-semibold">{editId ? "Edit College" : "Add College"}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field id="contactType" label="Contact Type">
            <select id="contactType" className={selectCls} value={v.contact_type_id ?? ""} onChange={(e) => set({ contact_type_id: N(e.target.value), sub_category_id: null })}>
              <option value="">-- Select --</option>
              {contactTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field id="subCat" label="Sub Category">
            <select id="subCat" className={selectCls} value={v.sub_category_id ?? ""} onChange={(e) => set({ sub_category_id: N(e.target.value) })} disabled={!v.contact_type_id}>
              <option value="">-- Select --</option>
              {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field id="stream" label="College Type (stream)" error={errors.college_type_id}>
            <select id="stream" className={selectCls} value={v.college_type_id ?? ""} onChange={(e) => set({ college_type_id: N(e.target.value) })}>
              <option value="">-- Select --</option>
              {collegeTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field id="name" label="Name" error={errors.name}><Input id="name" value={v.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field id="mobile" label="Mobile No" error={errors.mobile}><Input id="mobile" value={v.mobile} onChange={(e) => set({ mobile: e.target.value })} /></Field>
          <Field id="phone" label="Phone No"><Input id="phone" value={v.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
          <Field id="email" label="Email Id" error={errors.email}><Input id="email" value={v.email} onChange={(e) => set({ email: e.target.value })} /></Field>
          <Field id="state" label="State" error={errors.state_id}>
            <select id="state" className={selectCls} value={v.state_id ?? ""} onChange={(e) => set({ state_id: N(e.target.value), city_id: null })}>
              <option value="">-- Select --</option>
              {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field id="city" label="City">
            <select id="city" className={selectCls} value={v.city_id ?? ""} onChange={(e) => set({ city_id: N(e.target.value) })} disabled={!v.state_id}>
              <option value="">-- Select --</option>
              {stateCities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field id="address" label="Address" className="md:col-span-3"><Textarea id="address" rows={2} value={v.address} onChange={(e) => set({ address: e.target.value })} /></Field>
          <Field id="remarks" label="Remarks" className="md:col-span-2"><Input id="remarks" value={v.remarks} onChange={(e) => set({ remarks: e.target.value })} /></Field>
        </div>

        {dups.length > 0 && (
          <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            This mobile or email already exists: <strong>{dups.map((d) => d.name).join(", ")}</strong>.
            <Button type="button" size="sm" variant="outline" className="ml-3" onClick={() => save(true)}>Save anyway</Button>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <Button type="submit" disabled={!!editId}>Save</Button>
          <Button type="button" variant="secondary" disabled={!editId} onClick={() => save()}>Update</Button>
          <Button type="button" variant="outline" onClick={reset}>Cancel</Button>
          <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-border bg-background px-2.5 text-sm font-medium hover:bg-muted">
            Import Excel
            <input type="file" accept=".xlsx" className="sr-only" disabled={busy} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </div>
      </form>

      {plan && (
        <div className="rounded-lg border bg-card p-6">
          <h2 className="mb-1 font-semibold">Import preview</h2>
          <p className="text-sm text-muted-foreground">
            Columns read: name, mobile, phone, email, state, city, address, contact type, sub category, stream, remarks.
          </p>
          <p className="mt-3 text-sm"><strong>{plan.ok.length}</strong> ready to import, <strong>{plan.skipped.length}</strong> skipped.</p>
          {plan.skipped.length > 0 && (
            <ul className="mt-2 max-h-40 list-disc space-y-0.5 overflow-auto pl-5 text-xs text-muted-foreground">
              {plan.skipped.map((s) => <li key={s}>{s}</li>)}
            </ul>
          )}
          <div className="mt-4 flex gap-2">
            <Button onClick={runImport} disabled={busy || plan.ok.length === 0}>Import {plan.ok.length} colleges</Button>
            <Button variant="outline" onClick={() => setPlan(null)}>Discard</Button>
          </div>
        </div>
      )}

      <div className="rounded-lg border bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-semibold">Colleges <span className="ml-1 text-sm font-normal text-muted-foreground">({colleges.length})</span></h2>
          <Input className="max-w-xs" placeholder="Search name or mobile" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Table>
          <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>State</TableHead><TableHead>Type</TableHead><TableHead>Mobile</TableHead><TableHead className="w-32 text-right">Action</TableHead></TableRow></TableHeader>
          <TableBody>
            {list.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No colleges yet.</TableCell></TableRow>}
            {list.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{sName(c.state_id)}</TableCell>
                <TableCell>{tName(c.college_type_id)}</TableCell>
                <TableCell>{c.mobile || "—"}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => load(c.id)}>Edit</Button>
                  <Link href={`/crm/colleges/${c.id}`} className="text-sm text-primary hover:underline">Open</Link>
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
