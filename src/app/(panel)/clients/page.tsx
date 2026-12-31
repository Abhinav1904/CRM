"use client";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { act, actWith, crm, useCrm, type Client } from "@/lib/crm-store";

const mobile = z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile");
const schema = z.object({
  collegeName: z.string().min(1, "Required"),
  contactPerson: z.string().min(1, "Required"),
  address: z.string().min(1, "Required"),
  country: z.string().min(1, "Required"),
  state: z.string().min(1, "Required"),
  city: z.string().min(1, "Required"),
  pinCode: z.string().regex(/^\d{6}$/, "6 digits").or(z.literal("")),
  regMobile: mobile,
  whatsapp: mobile.or(z.literal("")),
  phone: z.string(),
  email: z.string().email("Invalid email").or(z.literal("")),
  otherEmail: z.string().email("Invalid email").or(z.literal("")),
  gstn: z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z\d]Z[A-Z\d]$/, "Invalid GSTIN").or(z.literal("")),
  user: z.string(),
  remarks: z.string(),
});
type Values = z.infer<typeof schema>;

const defaults: Values = {
  collegeName: "", contactPerson: "", address: "", country: "India", state: "", city: "", pinCode: "",
  regMobile: "", whatsapp: "", phone: "", email: "", otherEmail: "", gstn: "", user: "", remarks: "",
};

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

const fromClient = (c: Client): Values => ({
  collegeName: c.college_name, contactPerson: c.contact_person, address: c.address, country: c.country || "India",
  state: c.state, city: c.city, pinCode: c.pin_code, regMobile: c.reg_mobile, whatsapp: c.whatsapp, phone: c.phone,
  email: c.email, otherEmail: c.other_email, gstn: c.gstn, user: c.assigned_user ?? "", remarks: c.remarks,
});

export default function ClientPage() {
  const { ready, users, clients, colleges, states, cities, me } = useCrm();
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  const [editId, setEditId] = useState<string | null>(null);
  const [collegeId, setCollegeId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<{ kind: "client" | "college"; id: string; label: string }[] | null>(null);
  const [addingCity, setAddingCity] = useState(false);
  const [cityName, setCityName] = useState("");
  const opened = useRef(false);

  const state = watch("state");
  const city = watch("city");
  const stateRow = states.find((s) => s.name === state);
  const cityOptions = cities.filter((c) => c.state_id === stateRow?.id).map((c) => c.name);
  if (city && !cityOptions.includes(city)) cityOptions.push(city); // keep a saved city visible even if it is not in the list

  const loadClient = (c: Client) => { reset(fromClient(c)); setEditId(c.id); setCollegeId(c.college_id); setHits(null); };
  const loadCollege = (id: string) => {
    const c = colleges.find((x) => x.id === id);
    if (!c) return;
    reset({
      ...defaults, collegeName: c.name, address: c.address, regMobile: c.mobile, phone: c.phone, email: c.email,
      state: states.find((s) => s.id === c.state_id)?.name ?? "", city: cities.find((x) => x.id === c.city_id)?.name ?? "",
      user: me?.id ?? "",
    });
    setEditId(null); setCollegeId(id); setHits(null);
  };

  // Deep links: /clients?id=… opens a client, /clients?college=… starts a client from a lead.
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    const p = new URLSearchParams(window.location.search);
    const cl = clients.find((c) => c.id === p.get("id"));
    if (cl) loadClient(cl);
    else if (p.get("college")) loadCollege(p.get("college")!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const search = () => {
    const t = query.trim().toLowerCase();
    if (!t) return setHits(null);
    setHits([
      ...clients.filter((c) => c.college_name.toLowerCase().includes(t)).map((c) => ({ kind: "client" as const, id: c.id, label: `${c.college_name} (client)` })),
      ...colleges.filter((c) => !c.client_id && c.name.toLowerCase().includes(t)).map((c) => ({ kind: "college" as const, id: c.id, label: `${c.name} (lead — create client)` })),
    ].slice(0, 20));
  };

  const input = (v: Values): Parameters<typeof crm.addClient>[0] => ({ ...v, assignedUser: v.user || null, collegeId });
  const clear = () => { reset(defaults); setEditId(null); setCollegeId(null); setHits(null); setQuery(""); };

  const onSave = async (v: Values) => {
    if (editId) return; // Save always creates; editing uses Update
    if (clients.some((c) => c.reg_mobile === v.regMobile) && !confirm("A client with this mobile already exists. Save another?")) return;
    if (await actWith(() => crm.addClient(input(v)), "Client saved")) clear();
  };
  const onUpdate = handleSubmit(async (v) => {
    if (!editId) return;
    await act(() => crm.updateClient(editId, input(v)), "Client updated");
  });

  const addCity = async () => {
    if (!stateRow) return;
    if (await actWith(() => crm.addCity(stateRow.id, cityName), "City added")) { setValue("city", cityName.trim()); setAddingCity(false); setCityName(""); }
  };

  const field = (name: keyof Values, label: string, el?: React.ReactNode) => (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      {el ?? <Input id={name} {...register(name)} />}
      {errors[name] && <p className="text-xs text-red-600">{errors[name]?.message}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSave)} className="rounded-lg border bg-card p-6">
      <h2 className="mb-4 border-b pb-2 font-semibold">Customer Information{editId && <span className="ml-2 text-sm font-normal text-muted-foreground">(editing)</span>}</h2>
      <div className="mb-4 space-y-2">
        <Label htmlFor="search">College Name</Label>
        <div className="flex max-w-xl gap-2">
          <Input id="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} placeholder="Search an existing client or lead" />
          <Button type="button" variant="outline" onClick={search}>Search</Button>
        </div>
        {hits && (
          <ul className="max-w-xl divide-y rounded-md border text-sm">
            {hits.length === 0 && <li className="px-3 py-2 text-muted-foreground">Nothing found.</li>}
            {hits.map((h) => (
              <li key={h.kind + h.id}>
                <button type="button" className="w-full px-3 py-2 text-left hover:bg-muted"
                  onClick={() => (h.kind === "client" ? loadClient(clients.find((c) => c.id === h.id)!) : loadCollege(h.id))}>{h.label}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {field("collegeName", "College Name")}
        {field("contactPerson", "Contact Person")}
        {field("address", "Address", <Textarea id="address" rows={2} {...register("address")} />)}
        {field("country", "Country", (
          <select id="country" className={selectCls} {...register("country")}><option>India</option></select>
        ))}
        {field("state", "State", (
          <select id="state" className={selectCls} {...register("state", { onChange: () => setValue("city", "") })}>
            <option value="">-- Select --</option>
            {states.map((s) => <option key={s.id}>{s.name}</option>)}
          </select>
        ))}
        {field("city", "City", (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <select id="city" className={selectCls} {...register("city")} disabled={!stateRow}>
                <option value="">-- Select --</option>
                {cityOptions.map((c) => <option key={c}>{c}</option>)}
              </select>
              <button type="button" disabled={!stateRow} onClick={() => setAddingCity((a) => !a)} className="whitespace-nowrap text-xs text-primary hover:underline disabled:opacity-50">Add City</button>
            </div>
            {addingCity && (
              <div className="flex gap-2">
                <Input aria-label="New city" placeholder={`New city in ${state}`} value={cityName} onChange={(e) => setCityName(e.target.value)} />
                <Button type="button" size="sm" onClick={addCity} disabled={!cityName.trim()}>Add</Button>
              </div>
            )}
          </div>
        ))}
        {field("pinCode", "Pin Code")}
        {field("regMobile", "Reg. Mobile No")}
        {field("whatsapp", "Whatsapp No")}
        {field("phone", "Phone No")}
        {field("email", "Email-Id")}
        {field("otherEmail", "Other Email-Id")}
        {field("gstn", "GSTN No")}
        {field("user", "User", (
          <select id="user" className={selectCls} {...register("user")}>
            <option value="">-- Select --</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        ))}
        {field("remarks", "Remarks", <Textarea id="remarks" rows={2} {...register("remarks")} />)}
      </div>
      <div className="mt-6 flex gap-2">
        <Button type="submit" disabled={!!editId}>Save</Button>
        <Button type="button" variant="secondary" disabled={!editId} onClick={onUpdate}>Update</Button>
        <Button type="button" variant="outline" onClick={clear}>Cancel</Button>
        <Button type="button" variant="outline" onClick={clear}>New Client</Button>
      </div>
      <Toaster />
    </form>
  );
}
