"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { NAV } from "@/lib/nav";
import { isAdmin, useCrm } from "@/lib/crm-store";
import { cn } from "@/lib/utils";

export function Sidebar({ open }: { open: boolean }) {
  const pathname = usePathname();
  const { me } = useCrm();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ Client: true, Sale: true, CRM: true, Admin: true });
  return (
    <aside data-print-hide className={cn("w-60 shrink-0 border-r border-white/10 bg-sidebar text-sidebar-foreground", !open && "hidden")}>
      <nav className="space-y-1 p-4"><p className="px-3 pb-2 pt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.25em] text-emerald-500">{"// Menu"}</p>
        {NAV.filter((g) => !g.adminOnly || isAdmin(me)).map((g) => {
          const Icon = g.icon;
          if (g.href) {
            return (
              <Link
                key={g.label}
                href={g.href}
                className={cn(
                  "flex items-center gap-3 rounded-md border-l-2 border-transparent px-3 py-2.5 text-sm font-medium uppercase tracking-wide transition-colors hover:bg-white/5 hover:text-white",
                  pathname === g.href && "border-emerald-500 bg-emerald-600/15 text-emerald-300 hover:bg-emerald-600/15 hover:text-emerald-300",
                )}
              >
                <Icon className="size-4" /> {g.label}
              </Link>
            );
          }
          const isOpen = expanded[g.label];
          return (
            <div key={g.label}>
              <button
                onClick={() => setExpanded((e) => ({ ...e, [g.label]: !e[g.label] }))}
                className="flex w-full items-center gap-3 rounded-md border-l-2 border-transparent px-3 py-2.5 text-sm font-medium uppercase tracking-wide transition-colors hover:bg-white/5 hover:text-white"
              >
                <Icon className="size-4" /> {g.label}
                <ChevronDown className={cn("ml-auto size-4 transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div className="ml-5 mt-1 space-y-0.5 border-l border-white/10 pl-3">
                  {g.items!.map((i) => (
                    <Link
                      key={i.href}
                      href={i.href}
                      className={cn("block rounded-md px-3 py-1.5 text-sm text-neutral-500 transition-colors hover:text-white", pathname === i.href && "font-medium text-emerald-400 hover:text-emerald-400")}
                    >
                      {i.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
