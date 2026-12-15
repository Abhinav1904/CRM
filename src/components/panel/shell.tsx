"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, UserCircle } from "lucide-react";
import { Sidebar } from "./sidebar";
import { findCrumb } from "@/lib/nav";

export function Shell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const { group, title } = findCrumb(usePathname());
  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <header className="flex h-14 items-center gap-4 bg-blue-600 px-4 text-white">
        <button onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
          <Menu className="size-5" />
        </button>
        <span className="text-lg font-bold tracking-wide">MAT Journals</span>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <UserCircle className="size-6" /> Admin
        </div>
      </header>
      <div className="flex flex-1">
        <Sidebar open={open} />
        <main className="min-w-0 flex-1">
          <div className="overflow-hidden bg-blue-50 py-1 text-sm text-blue-800">
            <div className="animate-[marquee_15s_linear_infinite] whitespace-nowrap">Welcome to MAT Journals Panel</div>
          </div>
          <div className="flex items-center justify-between bg-gray-200 px-6 py-3">
            <h1 className="text-lg font-semibold">{title}</h1>
            <nav className="text-sm text-gray-600">
              <Link href="/dashboard" className="hover:underline">Home</Link> / {group}
              {group !== title && <> / {title}</>}
            </nav>
          </div>
          <div className="p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
