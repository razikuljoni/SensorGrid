import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { db } from '@/lib/db';
import { isInvitationExpired, ROLE_ACCESS, ROLE_LABEL } from '@/lib/roles';
import type { OrgRole } from '@/lib/types';
import { AcceptInvite } from '@/components/invite/accept-invite';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Accept invitation — SensorGrid',
  robots: { index: false, follow: false },
};

// /invite/[token] — landing page for a shareable invitation link. The token
// is validated server-side; invalid, revoked, used, and expired links each
// get a plain explanation instead of a form that would fail on submit.
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invitation = await db.invitation.findUnique({ where: { token } });
  const org = invitation
    ? await db.organization.findUnique({ where: { id: invitation.organizationId } })
    : null;

  const problem = !invitation
    ? 'This invitation link is invalid.'
    : invitation.status === 'REVOKED'
      ? 'This invitation was revoked. Ask the person who invited you for a new link.'
      : invitation.status === 'ACCEPTED'
        ? 'This invitation was already used. If that was you, open the dashboard.'
        : isInvitationExpired(invitation.expiresAt)
          ? 'This invitation has expired. Ask the person who invited you to resend it.'
          : !org
            ? 'This workspace no longer exists.'
            : null;

  const role = (invitation?.role ?? 'VIEWER') as OrgRole;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 shadow-xl">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            S
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            {problem ? 'Invitation unavailable' : `Join ${org!.name}`}
          </h1>
          <p className="text-xs text-text-muted">SensorGrid · Connect. Observe. Automate.</p>
        </div>

        {problem ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <ShieldAlert className="size-8 text-warning" />
            <p className="text-sm text-text-secondary">{problem}</p>
            <Link href="/app" className="text-sm font-medium text-primary hover:underline">
              Open SensorGrid
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-5 text-center text-sm text-text-secondary">
              You&apos;ve been invited as <strong>{ROLE_LABEL[role]}</strong> —{' '}
              {ROLE_ACCESS[role].charAt(0).toLowerCase() + ROLE_ACCESS[role].slice(1)}.
            </p>
            <AcceptInvite
              token={token}
              email={invitation!.email}
              roleLabel={ROLE_LABEL[role]}
              organizationName={org!.name}
            />
          </>
        )}
      </div>
    </main>
  );
}
