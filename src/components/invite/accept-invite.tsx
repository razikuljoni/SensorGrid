'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Accept form for /invite/[token]. The token was already validated on the
// server; submitting redeems it through POST /api/invitations/accept, which
// re-validates (single-use, expiry) before creating the membership.
export function AcceptInvite({
  token,
  email,
  roleLabel,
  organizationName,
}: {
  token: string;
  email: string;
  roleLabel: string;
  organizationName: string;
}) {
  const [name, setName] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [accepted, setAccepted] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const r = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, name: name.trim() }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.error ?? 'Could not accept the invitation');
      setAccepted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept the invitation');
    } finally {
      setSubmitting(false);
    }
  };

  if (accepted) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <CheckCircle2 className="size-10 text-success" />
        <p className="text-base font-semibold">You&apos;re in, {name.trim().split(' ')[0]}.</p>
        <p className="text-sm text-text-muted">
          You joined {organizationName} as {roleLabel}. Your access is ready in the dashboard.
        </p>
        <Button asChild className="mt-2 w-full">
          <Link href="/app?view=members">Open SensorGrid</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" type="email" value={email} disabled />
        <p className="text-xs text-text-muted">This invitation was issued for this address.</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-name">Your name</Label>
        <Input
          id="invite-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Farhana Ahmed"
          autoComplete="name"
          autoFocus
        />
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {error}
        </p>
      )}
      <Button type="submit" disabled={!name.trim() || submitting} className="w-full">
        {submitting && <Loader2 className="size-4 animate-spin" />}
        Join {organizationName} as {roleLabel}
      </Button>
    </form>
  );
}
