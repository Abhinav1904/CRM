import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";

const STATS = [
  { label: "Total Clients", value: 0, href: "/clients", color: "bg-blue-500" },
  { label: "Total Invoice", value: 0, href: "/sales/invoices", color: "bg-green-500" },
  { label: "Total Proforma Invoice", value: 8, href: "/sales/proforma", color: "bg-amber-500" },
];

export default function Dashboard() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {STATS.map((s) => (
        <Link key={s.label} href={s.href}>
          <Card className="transition-shadow hover:shadow-md">
            <CardContent className="space-y-3 pt-6">
              <div className="text-3xl font-bold">{s.value}</div>
              <div className="text-sm text-gray-600">{s.label}</div>
              <div className="h-2 rounded bg-gray-200">
                <div className={`h-2 rounded ${s.color}`} style={{ width: `${Math.min(100, s.value * 10)}%` }} />
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
