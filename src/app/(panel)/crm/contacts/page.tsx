"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Pencil, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { crm, useCrm } from "@/lib/crm-store";

const schema = z.object({
  name: z.string().min(1, "Required"),
  organization: z.string().min(1, "Required"),
  mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile"),
  email: z.string().email("Invalid email").or(z.literal("")),
  city: z.string(),
  source: z.string(),
  remarks: z.string(),
});
type Values = z.infer<typeof schema>;
const defaults: Values = { name: "", organization: "", mobile: "", email: "", city: "", source: "", remarks: "" };
const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

export default function ContactsPage() {
  const { contacts } = useCrm();
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  const onSubmit = (v: Values) => {
    if (editing) {
      crm.updateContact(editing, v);
      toast.success("Contact updated");
    } else {
      crm.addContact(v);
      toast.success("Contact added");
    }
    setEditing(null);
    reset(defaults);
  };

  const edit = (id: string) => {
    const c = contacts.find((x) => x.id === id);
    if (!c) return;
    setEditing(id);
    reset({ name: c.name, organization: c.organization, mobile: c.mobile, email: c.email, city: c.city, source: c.source, remarks: c.remarks });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const field = (name: keyof Values, label: string, input?: React.ReactNode) => (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      {input ?? <Input id={name} {...register(name)} />}
      {errors[name] && <p className="text-xs text-red-600">{errors[name]?.message}</p>}
    </div>
  );

  const shown = contacts.filter((c) =>
    `${c.name} ${c.organization} ${c.mobile} ${c.email} ${c.city}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 border-b pb-2 font-semibold">{editing ? "Edit Contact" : "New Contact"}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {field("name", "Contact Person")}
          {field("organization", "College / Organization")}
          {field("mobile", "Mobile No")}
          {field("email", "Email-Id")}
          {field("city", "City")}
          {field("source", "Source", (
            <select id="source" className={selectCls} {...register("source")}>
              <option value="">-- Select --</option>
              <option>Website</option>
              <option>Referral</option>
              <option>Conference</option>
              <option>Cold Call</option>
            </select>
          ))}
          <div className="md:col-span-3">{field("remarks", "Remarks", <Textarea id="remarks" rows={2} {...register("remarks")} />)}</div>
        </div>
        <div className="mt-6 flex gap-2">
          <Button type="submit">{editing ? "Update" : "Save"}</Button>
          <Button type="button" variant="outline" onClick={() => { setEditing(null); reset(defaults); }}>
            {editing ? "Cancel" : "Clear"}
          </Button>
        </div>
      </form>

      <div className="rounded-lg border bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-semibold">Contacts <span className="ml-1 text-sm font-normal text-muted-foreground">({contacts.length})</span></h2>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search contacts…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Organization</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Source</TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  {contacts.length === 0 ? "No contacts yet. Add your first one above." : "No matches."}
                </TableCell>
              </TableRow>
            )}
            {shown.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{c.organization}</TableCell>
                <TableCell>{c.mobile}</TableCell>
                <TableCell>{c.city || "—"}</TableCell>
                <TableCell>{c.source || "—"}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => edit(c.id)}><Pencil className="size-4" /></Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete"
                    onClick={() => { crm.deleteContact(c.id); toast.success("Contact deleted"); }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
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
