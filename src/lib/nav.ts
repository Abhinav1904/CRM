import { LayoutDashboard, Users, Receipt, Phone, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string };
export type NavGroup = { label: string; icon: LucideIcon; href?: string; items?: NavItem[] };

export const NAV: NavGroup[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
  {
    label: "Client",
    icon: Users,
    items: [
      { label: "Client", href: "/clients" },
      { label: "Client-Invoice info", href: "/clients/invoice-info" },
    ],
  },
  {
    label: "Sale",
    icon: Receipt,
    items: [
      { label: "Proforma Invoice", href: "/sales/proforma" },
      { label: "Invoice", href: "/sales/invoices" },
    ],
  },
  {
    label: "CRM",
    icon: Phone,
    items: [
      { label: "Add Contact", href: "/crm/contacts" },
      { label: "Assign Contact", href: "/crm/assign" },
      { label: "Follow Up", href: "/crm/follow-ups" },
      { label: "Today Alert", href: "/crm/today" },
      { label: "Transfer Assign", href: "/crm/transfer" },
    ],
  },
];

export function findCrumb(pathname: string) {
  for (const g of NAV) {
    if (g.href === pathname) return { group: g.label, title: g.label };
    const it = g.items?.find((i) => i.href === pathname);
    if (it) return { group: g.label, title: it.label };
  }
  return { group: "Home", title: "Page" };
}
