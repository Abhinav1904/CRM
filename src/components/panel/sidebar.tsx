"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function Sidebar({ open }: { open: boolean }) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ Client: true, CRM: true });
  return (
    <aside className={cn("w-60 shrink-0 bg-blue-600 text-white", !open && "hidden")}>
      <nav className="py-2">
        {NAV.map((g) => {
          const Icon = g.icon;
          if (g.href) {
            return (
              <Link
                key={g.label}
                href={g.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-black",
                  pathname === g.href && "bg-blue-800",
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
                className="flex w-full items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-black"
              >
                <Icon className="size-4" /> {g.label}
                <ChevronDown className={cn("ml-auto size-4 transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div className="bg-blue-700">
                  {g.items!.map((i) => (
                    <Link
                      key={i.href}
                      href={i.href}
                      className={cn("block py-2 pl-11 pr-4 text-sm hover:bg-black", pathname === i.href && "bg-black")}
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
