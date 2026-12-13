"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormError, FormNotice } from "@/components/auth/field";
import { signOut } from "@/app/actions/auth";
import { signOutOtherSessions } from "@/app/actions/settings";

export function SessionPanel() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  return (
    <div className="max-w-md space-y-4">
      <FormError message={error} />
      <FormNotice message={notice} />
      <p className="text-sm text-mute">Signed in somewhere you no longer use, like a shared or lost device? Sign out everywhere except here.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={pending} onClick={() => {
          setError(undefined); setNotice(undefined);
          start(async () => { const res = await signOutOtherSessions(); if (res.ok) setNotice(res.message); else setError(res.error); });
        }}>{pending ? "Working…" : "Sign out other devices"}</Button>
        <form action={signOut}><Button type="submit" variant="ghost">Sign out of this device</Button></form>
      </div>
    </div>
  );
}
