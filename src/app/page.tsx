import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <p className="mb-10 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink font-serif text-lg font-medium leading-none text-white" aria-hidden="true">S</span>
        <span className="font-serif text-xl font-medium tracking-tight text-ink">SpendWise</span>
      </p>
      <h1 className="font-serif text-5xl font-medium leading-[1.1] tracking-tight text-ink md:text-6xl">Your money, kept in order.</h1>
      <p className="mt-5 max-w-lg text-lg leading-relaxed text-mute">Record what comes in and goes out, set monthly budgets, and put money aside for what matters. Everything stays private to you.</p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/register" className="rounded-lg bg-ink px-5 py-3 text-sm font-medium text-white hover:bg-ink-soft">Create an account</Link>
        <Link href="/login" className="rounded-lg border border-line-strong bg-surface px-5 py-3 text-sm font-medium text-ink hover:bg-paper">Sign in</Link>
      </div>
    </main>
  );
}
