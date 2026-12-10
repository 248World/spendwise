import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-slate-50 px-4 text-center">
      <h1 className="text-4xl font-semibold tracking-tight text-slate-900">
        Spend<span className="text-emerald-600">Wise</span>
      </h1>
      <p className="max-w-md text-slate-600">Track income, spending, budgets and savings in one private place.</p>
      <div className="flex gap-3">
        <Link href="/register" className="rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700">Get started</Link>
        <Link href="/login" className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-100">Sign in</Link>
      </div>
    </main>
  );
}
