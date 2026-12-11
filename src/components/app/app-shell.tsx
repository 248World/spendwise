"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

const ICONS: Record<string, string> = {
  home: "M3 12l9-9 9 9M5 10v10h14V10",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  wallet: "M3 7h18v12H3zM3 7l2-3h14l2 3M16 13h2",
  plus: "M12 5v14M5 12h14",
  pie: "M21 12A9 9 0 1112 3v9zM15 3.5A9 9 0 0120.5 9H15z",
  swap: "M7 16V4M3 8l4-4 4 4M17 8v12M13 16l4 4 4-4",
  target: "M22 12a10 10 0 11-20 0 10 10 0 0120 0zM16 12a4 4 0 11-8 0 4 4 0 018 0z",
  chevrons: "M11 17l-5-5 5-5M18 17l-5-5 5-5",
};

function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "home", exact: false },
  { href: "/transactions", label: "Transactions", icon: "list", exact: true },
  { href: "/transfers/new", label: "Move money", icon: "swap", exact: false },
  { href: "/budgets", label: "Budgets", icon: "pie", exact: false },
  { href: "/savings", label: "Savings", icon: "target", exact: false },
  { href: "/accounts", label: "Accounts", icon: "wallet", exact: false },
] as const;

export function AppShell({ name, children }: { name: string; children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const active = (href: string, exact: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(href + "/"));

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4">
        <Link href="/dashboard" className="text-lg font-semibold tracking-tight text-slate-900">
          Spend<span className="text-emerald-600">Wise</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/accounts" className="text-sm font-medium text-slate-600 hover:text-slate-900 md:hidden">Accounts</Link>
          <span className="hidden max-w-40 truncate text-sm text-slate-600 sm:inline">{name}</span>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">Sign out</Button>
          </form>
        </div>
      </header>

      <div className="flex">
        <aside className={`sticky top-14 hidden h-[calc(100dvh-3.5rem)] shrink-0 flex-col border-r border-slate-200 bg-white p-3 transition-[width] md:flex ${collapsed ? "w-16" : "w-56"}`}>
          <Link href="/transactions/new" className="mb-3 flex h-10 items-center justify-center gap-2 rounded-md bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700">
            <Icon name="plus" className="h-4 w-4" />
            {!collapsed && "Add transaction"}
          </Link>
          <nav className="flex flex-col gap-1">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} title={n.label}
                className={`flex h-10 items-center gap-3 rounded-md px-3 text-sm ${active(n.href, n.exact) ? "bg-emerald-50 font-medium text-emerald-800" : "text-slate-600 hover:bg-slate-100"}`}>
                <Icon name={n.icon} />
                {!collapsed && n.label}
              </Link>
            ))}
          </nav>
          <button type="button" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="mt-auto flex h-10 items-center gap-3 rounded-md px-3 text-sm text-slate-500 hover:bg-slate-100">
            <Icon name="chevrons" className={`h-5 w-5 transition-transform ${collapsed ? "rotate-180" : ""}`} />
            {!collapsed && "Collapse"}
          </button>
        </aside>

        <main className="min-w-0 flex-1 p-4 pb-28 md:p-6 md:pb-6">
          <div className="mx-auto max-w-4xl">{children}</div>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-end border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
        <Link href="/dashboard" className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active("/dashboard", false) ? "text-emerald-700" : "text-slate-500"}`}>
          <Icon name="home" />Home
        </Link>
        <Link href="/transactions" className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active("/transactions", true) ? "text-emerald-700" : "text-slate-500"}`}>
          <Icon name="list" />History
        </Link>
        <Link href="/transactions/new" className="flex flex-col items-center gap-0.5 pb-2 text-xs text-emerald-700" aria-label="Add transaction">
          <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg"><Icon name="plus" className="h-6 w-6" /></span>
          Add
        </Link>
        <Link href="/budgets" className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active("/budgets", false) ? "text-emerald-700" : "text-slate-500"}`}>
          <Icon name="pie" />Budgets
        </Link>
        <Link href="/savings" className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active("/savings", false) ? "text-emerald-700" : "text-slate-500"}`}>
          <Icon name="target" />Savings
        </Link>
      </nav>
    </div>
  );
}
