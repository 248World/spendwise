"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteBudget, updateBudget } from "@/app/actions/budgets";

export function BudgetActions({ budgetId, name, currentLimit }: { budgetId: string; name: string; currentLimit: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(currentLimit);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const save = () => {
    setError(undefined);
    start(async () => {
      const res = await updateBudget({ budgetId, limitAmount: value });
      if (res.ok) { setEditing(false); router.refresh(); } else setError(res.error);
    });
  };
  const remove = () => {
    if (!window.confirm(`Remove the ${name} budget for this month? Your transactions are not affected.`)) return;
    setError(undefined);
    start(async () => {
      const res = await deleteBudget(budgetId);
      if (res.ok) router.refresh(); else setError(res.error);
    });
  };

  return (
    <div className="mt-3 space-y-2">
      {editing ? (
        <div className="flex items-center gap-2">
          <Input aria-label={`New limit for ${name}`} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="h-9 max-w-32" />
          <Button size="sm" disabled={pending} onClick={save} className="bg-emerald-600 hover:bg-emerald-700">Save</Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => { setEditing(false); setValue(currentLimit); setError(undefined); }}>Cancel</Button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit limit</Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={remove} className="text-red-600 hover:bg-red-50">Remove</Button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
