import Link from "next/link";
import { ArrowUpRight, FileText, Receipt, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const STATS = [
  { label: "Total Clients", value: 0, live: true, href: "/clients", icon: Users, dark: true },
  { label: "Total Invoice", value: 0, href: "/sales/invoices", icon: Receipt },
  { label: "Total Proforma Invoice", value: 8, href: "/sales/proforma", icon: FileText },
];

export default async function Dashboard() {
  const { count } = await (await createClient()).from("clients").select("*", { count: "exact", head: true });
  const stats = STATS.map((s) => (s.live ? { ...s, value: count ?? 0 } : s));
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {stats.map((s) => {
        const Icon = s.icon;
        return (
          <Link
            key={s.label}
            href={s.href}
            className={`group rounded-2xl p-6 transition-all hover:-translate-y-0.5 hover:shadow-xl ${
              s.dark ? "bg-neutral-950 text-white" : "border bg-card text-foreground"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`grid size-10 place-items-center rounded-xl ${s.dark ? "bg-emerald-500 text-black" : "bg-emerald-50 text-emerald-700"}`}>
                <Icon className="size-5" />
              </span>
              <ArrowUpRight className="size-5 text-neutral-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
            <div className="mt-8 text-5xl font-semibold tracking-tight">{s.value}</div>
            <div className={`mt-1 text-sm ${s.dark ? "text-neutral-400" : "text-muted-foreground"}`}>{s.label}</div>
            <div className={`mt-5 h-1.5 rounded-full ${s.dark ? "bg-white/10" : "bg-muted"}`}>
              <div className="h-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-lime-400" style={{ width: `${Math.max(4, Math.min(100, s.value * 10))}%` }} />
            </div>
          </Link>
        );
      })}
    </div>
  );
}
