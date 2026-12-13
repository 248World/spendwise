"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { signOut } from "@/app/actions/auth";

const ICONS: Record<string, string> = {
  home: "M3 11.5L12 4l9 7.5M5.5 10v9.5h13V10",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  wallet: "M3.5 7.5h17v11h-17zM3.5 7.5l2.5-3h12l2.5 3M15.5 13h2",
  plus: "M12 5v14M5 12h14",
  swap: "M7 17V5M3.5 8.5L7 5l3.5 3.5M17 7v12M13.5 15.5L17 19l3.5-3.5",
  target: "M21 12a9 9 0 11-18 0 9 9 0 0118 0zM16 12a4 4 0 11-8 0 4 4 0 018 0z",
  sliders: "M4 8h16M4 16h16M9 5v6M15 13v6",
  bars: "M5 20V11M12 20V4M19 20v-6M3 20h18",
  pie: "M20.5 12A8.5 8.5 0 1112 3.5V12zM15 3.8A8.5 8.5 0 0120.2 9H15z",
  chevrons: "M12 17l-5-5 5-5M18 17l-5-5 5-5",
  out: "M9 4.5H5.5v15H9M15 8l4 4-4 4M19 12H9",
};

function Icon({ name, className = "h-[18px] w-[18px]" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink font-serif text-lg font-medium leading-none text-white" aria-hidden="true">S</span>
      {!compact && <span className="font-serif text-xl font-medium tracking-tight text-ink">SpendWise</span>}
    </span>
  );
}

const NAV = [
  { href: "/dashboard", label: "Overview", icon: "home", exact: false },
  { href: "/transactions", label: "Transactions", icon: "list", exact: true },
  { href: "/reports", label: "Reports", icon: "bars", exact: false },
  { href: "/transfers/new", label: "Move money", icon: "swap", exact: false },
  { href: "/budgets", label: "Budgets", icon: "pie", exact: false },
  { href: "/savings", label: "Savings", icon: "target", exact: false },
  { href: "/accounts", label: "Accounts", icon: "wallet", exact: false },
  { href: "/settings", label: "Settings", icon: "sliders", exact: false },
] as const;

export function AppShell({ name, children }: { name: string; children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const active = (href: string, exact: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(href + "/"));
  const initial = (name.trim()[0] ?? "?").toUpperCase();

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop sidebar */}
      <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 md:flex ${collapsed ? "w-[72px]" : "w-60"}`}>
        <div className={`flex h-16 items-center ${collapsed ? "justify-center" : "px-5"}`}>
          <Link href="/dashboard" aria-label="SpendWise overview"><Wordmark compact={collapsed} /></Link>
        </div>

        <div className="px-3">
          <Link href="/transactions/new" title="Add transaction"
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-ink text-sm font-medium text-white hover:bg-ink-soft">
            <Icon name="plus" className="h-4 w-4" />
            {!collapsed && "Add transaction"}
          </Link>
        </div>

        <nav className="mt-5 flex flex-1 flex-col gap-0.5 px-3" aria-label="Main">
          {NAV.map((n) => {
            const on = active(n.href, n.exact);
            return (
              <Link key={n.href} href={n.href} title={n.label} aria-current={on ? "page" : undefined}
                className={`relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm ${collapsed ? "justify-center" : ""} ${on ? "bg-paper font-medium text-ink" : "text-mute hover:bg-paper hover:text-ink"}`}>
                {on && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-ink" />}
                <Icon name={n.icon} />
                {!collapsed && n.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-3">
          <div className={`flex items-center gap-3 ${collapsed ? "justify-center" : "px-2"} py-1.5`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-sm font-semibold text-ink-soft" aria-hidden="true">{initial}</span>
            {!collapsed && <span className="min-w-0 flex-1 truncate text-sm text-ink-soft">{name}</span>}
          </div>
          <form action={signOut}>
            <button type="submit" title="Sign out" className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-mute hover:bg-paper hover:text-ink ${collapsed ? "justify-center" : ""}`}>
              <Icon name="out" />{!collapsed && "Sign out"}
            </button>
          </form>
          <button type="button" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-mute hover:bg-paper hover:text-ink ${collapsed ? "justify-center" : ""}`}>
            <Icon name="chevrons" className={`h-[18px] w-[18px] transition-transform ${collapsed ? "rotate-180" : ""}`} />
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Phone top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur md:hidden">
          <Link href="/dashboard" aria-label="SpendWise overview"><Wordmark /></Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/reports" className="text-mute hover:text-ink">Reports</Link>
            <Link href="/accounts" className="text-mute hover:text-ink">Accounts</Link>
            <Link href="/settings" aria-label="Settings" className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${active("/settings", false) ? "bg-ink text-white" : "bg-paper text-ink-soft"}`}>{initial}</Link>
          </div>
        </header>

        <main className="px-4 pb-28 pt-6 md:px-10 md:pb-14 md:pt-10">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>

      {/* Phone bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-end border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
        {([
          { href: "/dashboard", label: "Overview", icon: "home", exact: false },
          { href: "/transactions", label: "History", icon: "list", exact: true },
        ] as const).map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(n.href, n.exact) ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] ${active(n.href, n.exact) ? "font-medium text-ink" : "text-mute"}`}>
            <Icon name={n.icon} className="h-5 w-5" />{n.label}
          </Link>
        ))}
        <Link href="/transactions/new" aria-label="Add transaction" className="flex flex-col items-center pb-2.5 text-[11px] font-medium text-ink">
          <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-white shadow-lg shadow-ink/25 ring-4 ring-surface"><Icon name="plus" className="h-5 w-5" /></span>
          <span className="mt-1">Add</span>
        </Link>
        {([
          { href: "/budgets", label: "Budgets", icon: "pie", exact: false },
          { href: "/savings", label: "Savings", icon: "target", exact: false },
        ] as const).map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(n.href, n.exact) ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] ${active(n.href, n.exact) ? "font-medium text-ink" : "text-mute"}`}>
            <Icon name={n.icon} className="h-5 w-5" />{n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
