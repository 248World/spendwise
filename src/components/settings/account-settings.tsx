"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { setAccountArchived, updateAccountSettings } from "@/app/actions/settings";
import { formatMoney } from "@/lib/money";

export interface SettingsAccount {
  id: string; name: string; type: string; currency: string; current_balance: number; allow_overdraft: boolean; is_archived: boolean;
}

function AccountRow({ account }: { account: SettingsAccount }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState(account.name);
  const [overdraft, setOverdraft] = useState(account.allow_overdraft);
  const [error, setError] = useState<string>();
  const balance = Number(account.current_balance);

  const save = () => {
    setError(undefined);
    start(async () => {
      const res = await updateAccountSettings({ accountId: account.id, name, allowOverdraft: overdraft });
      if (res.ok) { setEditing(false); router.refresh(); } else setError(res.error);
    });
  };
  const archive = (archived: boolean) => {
    setError(undefined);
    start(async () => {
      const res = await setAccountArchived({ accountId: account.id, archived });
      setConfirming(false);
      if (res.ok) router.refresh(); else setError(res.error);
    });
  };

  return (
    <li className="px-5 py-4">
      {editing ? (
        <div className="space-y-3">
          <Input aria-label={`Name for ${account.name}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="max-w-sm" />
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={overdraft} onChange={(e) => setOverdraft(e.target.checked)} />
            Allow this account to go below zero
          </label>
          <div className="flex gap-2">
            <Button size="sm" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save"}</Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => { setEditing(false); setName(account.name); setOverdraft(account.allow_overdraft); setError(undefined); }}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <span className="truncate">{account.name}</span>
              {account.is_archived && <Badge>Archived</Badge>}
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-mute">
              <span className="capitalize">{account.type}</span>
              <span className="tabular-nums">{formatMoney(balance, account.currency)}</span>
              {account.allow_overdraft && <span>Overdraft allowed</span>}
            </p>
          </div>
          <div className="flex gap-1">
            {account.is_archived ? (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => archive(false)}>Restore</Button>
            ) : (
              <>
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>Archive</Button>
              </>
            )}
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-loss">{error}</p>}

      <ConfirmDialog
        open={confirming}
        title={`Archive ${account.name}?`}
        confirmLabel="Archive account"
        pending={pending}
        onConfirm={() => archive(true)}
        onCancel={() => { if (!pending) setConfirming(false); }}
        description={
          <>
            <p>It will disappear from account pickers and stop counting in your totals, budgets and reports. Its history stays, and you can restore it at any time.</p>
            {balance !== 0 && <p className="mt-2 font-medium text-warn">It still holds {formatMoney(balance, account.currency)}. Move that money to another account first if you want it to keep counting.</p>}
          </>
        }
      />
    </li>
  );
}

export function AccountSettings({ accounts }: { accounts: SettingsAccount[] }) {
  const active = accounts.filter((a) => !a.is_archived);
  const archived = accounts.filter((a) => a.is_archived);
  return (
    <div className="space-y-6">
      {active.length === 0
        ? <p className="text-sm text-mute">You have no active accounts.</p>
        : <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">{active.map((a) => <AccountRow key={a.id} account={a} />)}</ul>}
      {archived.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-ink">Archived</h3>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper/50">{archived.map((a) => <AccountRow key={a.id} account={a} />)}</ul>
        </div>
      )}
    </div>
  );
}
