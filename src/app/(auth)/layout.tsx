import Link from "next/link";
import type { ReactNode } from "react";

function Mark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className={`flex h-8 w-8 items-center justify-center rounded-lg font-serif text-lg font-medium leading-none ${inverted ? "bg-white text-ink" : "bg-ink text-white"}`} aria-hidden="true">S</span>
      <span className={`font-serif text-xl font-medium tracking-tight ${inverted ? "text-white" : "text-ink"}`}>SpendWise</span>
    </span>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[5fr_6fr]">
      <aside className="hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" aria-label="SpendWise home"><Mark inverted /></Link>
        <div className="max-w-md">
          <p className="font-serif text-4xl font-medium leading-[1.15] tracking-tight">Know where your money goes, and where it is going next.</p>
          <p className="mt-5 leading-relaxed text-white/70">Accounts, budgets and savings goals in one place that only you can see.</p>
        </div>
        <p className="text-sm text-white/55">Your records are private to your account.</p>
      </aside>
      <div className="flex min-h-dvh flex-col px-6 py-8 sm:px-12 lg:min-h-0 lg:justify-center">
        <Link href="/" className="mb-10 lg:hidden" aria-label="SpendWise home"><Mark /></Link>
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </div>
    </main>
  );
}
