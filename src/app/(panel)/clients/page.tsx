"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { act, crm, useCrm } from "@/lib/crm-store";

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

export default function ClientPage() {
  const { users } = useCrm();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  const onSubmit = async (v: Values) => {
    const ok = await act(
      () => crm.addClient({ ...v, assignedUser: v.user || null }),
      "Client saved",
    );
    if (ok) reset(defaults);
  };

  const field = (name: keyof Values, label: string, input?: React.ReactNode) => (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      {input ?? <Input id={name} {...register(name)} />}
      {errors[name] && <p className="text-xs text-red-600">{errors[name]?.message}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="rounded-lg border bg-card p-6">
      <h2 className="mb-4 border-b pb-2 font-semibold">Customer Information</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {field("collegeName", "College Name", (
          <div className="flex gap-2">
            <Input id="collegeName" {...register("collegeName")} />
            <Button type="button" variant="outline">Search</Button>
          </div>
        ))}
        {field("contactPerson", "Contact Person")}
        {field("address", "Address", <Textarea id="address" rows={2} {...register("address")} />)}
        {field("country", "Country", (
          <select id="country" className={selectCls} {...register("country")}><option>India</option></select>
        ))}
        {field("state", "State", (
          <select id="state" className={selectCls} {...register("state")}>
            <option value="">-- Select --</option>
            <option>Delhi</option>
            <option>Maharashtra</option>
            <option>Uttar Pradesh</option>
          </select>
        ))}
        {field("city", "City", (
          <div className="flex items-center gap-2">
            <select id="city" className={selectCls} {...register("city")}>
              <option value="">-- Select --</option>
              <option>New Delhi</option>
              <option>Mumbai</option>
              <option>Lucknow</option>
            </select>
            <button type="button" className="whitespace-nowrap text-xs text-primary hover:underline">Add City</button>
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
        <Button type="submit">Save</Button>
        <Button type="button" variant="secondary" disabled>Update</Button>
        <Button type="button" variant="outline" onClick={() => reset(defaults)}>Cancel</Button>
        <Button type="button" variant="outline" onClick={() => reset(defaults)}>New Client</Button>
      </div>
      <Toaster />
    </form>
  );
}
