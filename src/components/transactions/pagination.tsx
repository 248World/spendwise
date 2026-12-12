import Link from "next/link";

export function Pagination({ page, pageSize, total, hrefFor }: { page: number; pageSize: number; total: number; hrefFor: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn = "inline-flex h-9 items-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-paper";
  const off = "inline-flex h-9 items-center rounded-lg border border-line px-4 text-sm text-faint";

  return (
    <nav className="flex items-center justify-between gap-4" aria-label="Pagination">
      <p className="text-sm text-mute">{from} to {to} of {total}</p>
      <div className="flex items-center gap-2">
        {page > 1 ? <Link href={hrefFor(page - 1)} className={btn} rel="prev">Previous</Link> : <span className={off} aria-disabled="true">Previous</span>}
        <span className="px-1 text-sm tabular-nums text-mute">Page {page} of {pages}</span>
        {page < pages ? <Link href={hrefFor(page + 1)} className={btn} rel="next">Next</Link> : <span className={off} aria-disabled="true">Next</span>}
      </div>
    </nav>
  );
}
