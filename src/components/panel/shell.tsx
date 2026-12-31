"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Bell, LogOut, Menu, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resetCrm, useCrm } from "@/lib/crm-store";
import { Sidebar } from "./sidebar";
import { findCrumb } from "@/lib/nav";

export function Shell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const { group, title } = findCrumb(usePathname());
  const { me } = useCrm();
  const name = me?.name ?? "…";
  const signOut = async () => {
    await createClient().auth.signOut();
    resetCrm();
    window.location.href = "/login";
  };
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header data-print-hide className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-emerald-600/40 bg-black px-5 text-white shadow-[0_1px_24px_-4px_rgba(16,185,129,0.5)]">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          className="rounded-md p-2 text-neutral-400 transition-colors hover:bg-emerald-600/20 hover:text-emerald-400"
        >
          <Menu className="size-5" />
        </button>
        <span className="flex items-center gap-2.5 font-mono text-sm font-bold uppercase tracking-[0.2em]">
          <span className="grid size-8 place-items-center rounded-md bg-emerald-500 font-sans text-lg font-bold normal-case tracking-normal text-black">θ</span>
          Theta<span className="font-normal text-emerald-500">/Publishers</span>
        </span>
        <div className="mx-auto hidden w-full max-w-md items-center gap-2 rounded-md border border-white/10 bg-white/5 px-4 py-2 font-mono text-xs text-neutral-500 md:flex">
          <Search className="size-4" /> search the archive…
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <button aria-label="Notifications" className="relative rounded-md p-2 text-neutral-400 hover:bg-emerald-600/20 hover:text-emerald-400">
            <Bell className="size-5" />
            <span className="absolute right-2 top-2 size-2 animate-pulse rounded-full bg-emerald-500" />
          </button>
          <Link href="/reset-password" title="Change password" className="flex items-center gap-2 rounded-md border border-white/10 py-1 pl-1 pr-3 font-mono text-xs uppercase tracking-wider hover:border-emerald-500/50">
            <span className="grid size-7 place-items-center rounded bg-emerald-600 font-bold text-white">{name.charAt(0).toUpperCase()}</span>
            {name}
          </Link>
          <button onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-md p-2 text-neutral-400 hover:bg-emerald-600/20 hover:text-emerald-400"><LogOut className="size-5" /></button>
        </div>
      </header>
      <div className="flex flex-1">
        <Sidebar open={open} />
        <main className="min-w-0 flex-1">
          <div data-print-hide className="overflow-hidden border-b border-emerald-600/15 bg-emerald-50 py-1.5 text-xs font-medium tracking-wide text-emerald-800">
            <div className="animate-[marquee_15s_linear_infinite] whitespace-nowrap">Welcome to Theta Publishers Panel</div>
          </div>
          <div data-print-hide className="px-8 pb-2 pt-7">
            <nav className="mb-1 text-[11px] font-medium uppercase tracking-widest text-neutral-500">
              <Link href="/dashboard" className="hover:text-emerald-700">Home</Link> / {group}
              {group !== title && <> / {title}</>}
            </nav>
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <div className="mt-3 h-1 w-10 rounded-full bg-emerald-500" />
          </div>
          <div className="px-8 pb-8 pt-4">{children}</div>
        </main>
      </div>
    </div>
  );
}
