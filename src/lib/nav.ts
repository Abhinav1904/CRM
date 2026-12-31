import { LayoutDashboard, Users, Receipt, Phone, ShieldCheck, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string };
export type NavGroup = { label: string; icon: LucideIcon; href?: string; items?: NavItem[]; adminOnly?: boolean };

export const NAV: NavGroup[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
  {
    label: "Client",
    icon: Users,
    items: [
      { label: "Client", href: "/clients" },
      { label: "Journal Info", href: "/clients/journals" },
    ],
  },
  {
    label: "Sale",
    icon: Receipt,
    items: [
      { label: "Proforma Invoice", href: "/sales/proforma" },
      { label: "Invoice", href: "/sales/invoices" },
      { label: "Dispatch", href: "/sales/dispatch" },
    ],
  },
  {
    label: "CRM",
    icon: Phone,
    items: [
      { label: "Add College", href: "/crm/colleges" },
      { label: "Follow Up", href: "/crm/follow-ups" },
      { label: "Today Alert", href: "/crm/today" },
    ],
  },
  {
    label: "Admin",
    icon: ShieldCheck,
    adminOnly: true,
    items: [{ label: "Allot States", href: "/admin/allot-states" }],
  },
];

/** Longest nav href that prefixes the path, so detail pages (/sales/proforma/123) still get a title. */
export function findCrumb(pathname: string) {
  const month: Record<string, string> = { clients: "Clients this month", invoices: "Invoices this month", proformas: "Proforma invoices this month" };
  const m = pathname.match(/^\/dashboard\/(\w+)/);
  if (m && month[m[1]]) return { group: "Dashboard", title: month[m[1]] };
  // A college's detail page lives under /crm/colleges but is not the Add College screen.
  if (/^\/crm\/colleges\/[^/]+/.test(pathname)) return { group: "CRM", title: "College Follow Up" };
  let best: { group: string; title: string; len: number } | null = null;
  for (const g of NAV) {
    const hrefs = g.href ? [{ href: g.href, label: g.label }] : g.items!.map((i) => ({ href: i.href, label: i.label }));
    for (const h of hrefs) {
      if ((pathname === h.href || pathname.startsWith(h.href + "/")) && (!best || h.href.length > best.len)) {
        best = { group: g.label, title: h.label, len: h.href.length };
      }
    }
  }
  return best ? { group: best.group, title: best.title } : { group: "Home", title: "Page" };
}
