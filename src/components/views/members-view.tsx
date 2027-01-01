'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  MoreHorizontal,
  RotateCw,
  ShieldAlert,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { qk, useMembers } from '@/lib/hooks';
import { timeAgo } from '@/lib/status';
import { cn } from '@/lib/utils';
import {
  INVITABLE_ROLES,
  ORG_ROLES,
  ROLE_ACCESS,
  ROLE_LABEL,
  ROLE_MATRIX,
  inviteRejection,
  isValidEmail,
  memberRemovalRejection,
  roleChangeRejection,
  roleHasCapability,
} from '@/lib/roles';
import type { InvitationDTO, MembersResponseDTO, OrgMemberDTO, OrgRole } from '@/lib/types';

// ─── Members & Roles ─────────────────────────────────────────────────────────
// Roster, invitations, and the role matrix for the actor's organization.
// There is no mailer yet, so inviting creates a shareable link the inviter
// sends themselves — the UI says exactly that instead of pretending an email
// went out. Guard rules come from src/lib/roles.ts, the same functions the
// API enforces, so disabled actions here match 403s there.

const ROLE_BADGE: Record<OrgRole, string> = {
  OWNER: 'border-success/40 bg-success/10 text-success',
  ADMIN: 'border-info/40 bg-info/10 text-info',
  ENGINEER: 'border-primary/40 bg-primary/10 text-primary',
  OPERATOR: 'border-warning/40 bg-warning/10 text-warning',
  VIEWER: 'border-border bg-muted/40 text-text-secondary',
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? `Request failed (${r.status})`);
  return j as T;
}

function lastActiveLabel(member: OrgMemberDTO): string {
  if (member.isYou) return 'Now';
  if (!member.lastActiveAt) return '—';
  const then = new Date(member.lastActiveAt);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(new Date()) - startOfDay(then)) / 86_400_000);
  if (dayDiff === 1) return 'Yesterday';
  return timeAgo(member.lastActiveAt);
}

function inviteDateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function MembersView() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useMembers();

  const [email, setEmail] = React.useState('');
  const [inviteRole, setInviteRole] = React.useState<OrgRole>('OPERATOR');
  const [inviting, setInviting] = React.useState(false);
  const [freshLink, setFreshLink] = React.useState<{
    email: string;
    url: string;
    expiresAt: string;
  } | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = React.useState<OrgMemberDTO | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<InvitationDTO | null>(null);

  const applyResponse = React.useCallback(
    (next: MembersResponseDTO) => qc.setQueryData(qk.members, next),
    [qc]
  );

  const copyLink = React.useCallback(async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Invite link copied', {
        description: 'Share it with the invitee — no email was sent.',
      });
    } catch {
      toast.error('Could not copy automatically', {
        description: 'Select the link and copy it manually.',
      });
    }
  }, []);

  const fullUrl = (path: string) => `${window.location.origin}${path}`;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email) || inviting) return;
    setInviting(true);
    try {
      const { invitation } = await api<{ invitation: InvitationDTO }>('/api/org/members/invite', {
        method: 'POST',
        body: JSON.stringify({ email, role: inviteRole }),
      });
      setEmail('');
      if (invitation.invitePath) {
        setFreshLink({
          email: invitation.email,
          url: fullUrl(invitation.invitePath),
          expiresAt: invitation.expiresAt,
        });
      }
      toast.success(`Invitation created for ${invitation.email}`, {
        description: 'No email was sent — copy the link and share it yourself.',
      });
      await qc.invalidateQueries({ queryKey: qk.members });
    } catch (err) {
      toast.error('Could not create invitation', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: OrgMemberDTO, role: OrgRole) => {
    if (role === member.role) return;
    setBusyId(member.id);
    try {
      applyResponse(
        await api<MembersResponseDTO>(`/api/org/members/${member.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ role }),
        })
      );
      toast.success(`${member.name} is now ${ROLE_LABEL[role]}`);
    } catch (err) {
      toast.error('Could not change role', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
      await qc.invalidateQueries({ queryKey: qk.members });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    try {
      applyResponse(
        await api<MembersResponseDTO>(`/api/org/members/${removeTarget.id}`, {
          method: 'DELETE',
        })
      );
      toast.success(`${removeTarget.name} removed from the workspace`);
      setRemoveTarget(null);
    } catch (err) {
      toast.error('Could not remove member', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleResend = async (invitation: InvitationDTO) => {
    setBusyId(invitation.id);
    try {
      const next = await api<MembersResponseDTO>(
        `/api/org/members/invitations/${invitation.id}/resend`,
        { method: 'POST' }
      );
      applyResponse(next);
      const renewed = next.invitations.find((i) => i.id === invitation.id);
      if (renewed?.invitePath) {
        setFreshLink({
          email: renewed.email,
          url: fullUrl(renewed.invitePath),
          expiresAt: renewed.expiresAt,
        });
      }
      toast.success('New invite link created', {
        description: 'The previous link no longer works. No email was sent — share the new link.',
      });
    } catch (err) {
      toast.error('Could not resend invitation', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusyId(revokeTarget.id);
    try {
      applyResponse(
        await api<MembersResponseDTO>(`/api/org/members/invitations/${revokeTarget.id}`, {
          method: 'DELETE',
        })
      );
      toast.success(`Invitation for ${revokeTarget.email} revoked`);
      setRevokeTarget(null);
    } catch (err) {
      toast.error('Could not revoke invitation', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const actor = data?.actor;
  const canManage = actor?.canManage ?? false;
  const members = data?.members ?? [];
  const invitations = data?.invitations ?? [];
  const ownerCount = members.filter((m) => m.role === 'OWNER').length;
  const grantableInviteRoles = actor
    ? INVITABLE_ROLES.filter((r) => inviteRejection(actor.role, r) === null)
    : INVITABLE_ROLES;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Heading */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          System <span className="mx-0.5">›</span> Members
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Members &amp; Roles</h2>
        <p className="mt-1 text-sm text-text-muted">
          Invite your team and control who can view, operate, or administer the fleet.
        </p>
      </div>

      {/* Invite row */}
      {canManage ? (
        <div>
          <form onSubmit={handleInvite} className="flex flex-wrap items-center gap-2.5">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Invite by email…"
              aria-label="Invite by email"
              className="h-10 w-full max-w-sm"
            />
            <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as OrgRole)}>
              <SelectTrigger
                aria-label="Invitation role"
                className={cn('h-8 rounded-full border px-3 text-xs', ROLE_BADGE[inviteRole])}
              >
                <span>
                  Role: <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                {grantableInviteRoles.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit" disabled={!isValidEmail(email) || inviting} className="h-10">
              {inviting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UserPlus className="size-4" />
              )}
              Create invite link
            </Button>
            <p className="ml-auto text-xs text-text-muted">
              {members.length} member{members.length === 1 ? '' : 's'} · {invitations.length}{' '}
              pending
            </p>
          </form>
          <p className="mt-2 text-xs text-text-muted">
            No email is sent — you get a link to share with the invitee. Links expire after 7 days
            and can be used once.
          </p>
        </div>
      ) : (
        actor && (
          <p className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-text-secondary">
            <ShieldAlert className="size-3.5 shrink-0" />
            Your role ({ROLE_LABEL[actor.role]}) can view the roster. Owners and admins invite,
            change roles, and remove members. {members.length} members · {invitations.length}{' '}
            pending.
          </p>
        )
      )}

      {/* Fresh invite link */}
      {freshLink && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-success/30 bg-success/10 px-3 py-2.5">
          <Link2 className="size-4 shrink-0 text-success" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">
              Invite link for {freshLink.email} · expires {inviteDateLabel(freshLink.expiresAt)}
            </p>
            <p className="truncate font-mono text-xs text-text-secondary">{freshLink.url}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => copyLink(freshLink.url)}>
            <Copy className="size-3.5" /> Copy link
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label="Dismiss invite link"
            onClick={() => setFreshLink(null)}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}

      {/* Roster */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
                <th className="px-5 py-3.5 font-medium">Member</th>
                <th className="px-3 py-3.5 font-medium">Role</th>
                <th className="px-3 py-3.5 font-medium">Access</th>
                <th className="px-3 py-3.5 font-medium">Last active</th>
                <th className="px-5 py-3.5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading &&
                [0, 1, 2, 3].map((i) => (
                  <tr key={i} className="border-b border-border/60 last:border-0">
                    <td className="px-5 py-4">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="mt-1.5 h-3 w-48" />
                    </td>
                    <td className="px-3 py-4">
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </td>
                    <td className="px-3 py-4">
                      <Skeleton className="h-4 w-44" />
                    </td>
                    <td className="px-3 py-4">
                      <Skeleton className="h-4 w-16" />
                    </td>
                    <td className="px-5 py-4" />
                  </tr>
                ))}

              {isError && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center">
                    <p className="text-sm text-text-secondary">Could not load members.</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
                      Try again
                    </Button>
                  </td>
                </tr>
              )}

              {!isLoading &&
                !isError &&
                members.map((member) => {
                  const guardCtx = actor
                    ? {
                        actorRole: actor.role,
                        targetRole: member.role,
                        isSelf: member.isYou,
                        ownerCount,
                      }
                    : null;
                  const editable =
                    !!guardCtx &&
                    canManage &&
                    ORG_ROLES.some(
                      (r) => r !== member.role && roleChangeRejection(guardCtx, r) === null
                    );
                  const removalRejection = guardCtx ? memberRemovalRejection(guardCtx) : null;
                  return (
                    <tr key={member.id} className="border-b border-border/60 last:border-0">
                      <td className="px-5 py-3.5">
                        <p className="font-medium">
                          {member.name}
                          {member.isYou && (
                            <span className="ml-2 text-xs font-normal text-text-muted">you</span>
                          )}
                        </p>
                        <p className="text-xs text-text-muted">{member.email}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        {editable ? (
                          <Select
                            value={member.role}
                            onValueChange={(v) => handleRoleChange(member, v as OrgRole)}
                            disabled={busyId === member.id}
                          >
                            <SelectTrigger
                              aria-label={`Role for ${member.name}`}
                              className={cn(
                                'h-7 w-[132px] rounded-full border px-2.5 text-xs',
                                ROLE_BADGE[member.role]
                              )}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ORG_ROLES.map((r) => {
                                const rejection = guardCtx
                                  ? roleChangeRejection(guardCtx, r)
                                  : null;
                                return (
                                  <SelectItem
                                    key={r}
                                    value={r}
                                    disabled={r !== member.role && rejection !== null}
                                  >
                                    {ROLE_LABEL[r]}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge
                            variant="outline"
                            className={cn('rounded-full', ROLE_BADGE[member.role])}
                          >
                            {ROLE_LABEL[member.role]}
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-text-secondary">
                        {ROLE_ACCESS[member.role]}
                      </td>
                      <td className="px-3 py-3.5 text-text-secondary">{lastActiveLabel(member)}</td>
                      <td className="px-5 py-3.5 text-right">
                        {canManage && !member.isYou && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                aria-label={`Actions for ${member.name}`}
                                disabled={busyId === member.id}
                              >
                                {busyId === member.id ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <MoreHorizontal className="size-4" />
                                )}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                variant="destructive"
                                disabled={removalRejection !== null}
                                onSelect={() => setRemoveTarget(member)}
                              >
                                <Trash2 className="size-3.5" />
                                Remove member
                                {removalRejection && (
                                  <span className="ml-1 text-xs text-text-muted">
                                    ({removalRejection})
                                  </span>
                                )}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </td>
                    </tr>
                  );
                })}

              {!isLoading &&
                !isError &&
                invitations.map((invitation) => (
                  <tr key={invitation.id} className="border-b border-border/60 last:border-0">
                    <td className="px-5 py-3.5">
                      <p className="font-medium">{invitation.email}</p>
                      <p className="text-xs text-text-muted">
                        Invitation created {inviteDateLabel(invitation.createdAt)} · expires{' '}
                        {inviteDateLabel(invitation.expiresAt)}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          'rounded-full',
                          invitation.expired
                            ? 'border-danger/40 bg-danger/10 text-danger'
                            : 'border-warning/40 bg-warning/10 text-warning'
                        )}
                      >
                        {invitation.expired ? 'Expired' : 'Pending'} · {ROLE_LABEL[invitation.role]}
                      </Badge>
                    </td>
                    <td className="px-3 py-3.5 text-text-secondary">
                      {ROLE_ACCESS[invitation.role]}
                    </td>
                    <td className="px-3 py-3.5 text-text-secondary">—</td>
                    <td className="px-5 py-3.5">
                      {canManage && (
                        <div className="flex items-center justify-end gap-1.5">
                          {invitation.invitePath && !invitation.expired && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8"
                              onClick={() => copyLink(fullUrl(invitation.invitePath!))}
                            >
                              <Copy className="size-3.5" /> Copy link
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8"
                            disabled={busyId === invitation.id}
                            onClick={() => handleResend(invitation)}
                          >
                            {busyId === invitation.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <RotateCw className="size-3.5" />
                            )}
                            Resend
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-danger hover:bg-danger/10 hover:text-danger"
                            disabled={busyId === invitation.id}
                            onClick={() => setRevokeTarget(invitation)}
                          >
                            Revoke
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}

              {!isLoading && !isError && members.length === 0 && invitations.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-text-muted">
                    No members yet. Invite your first teammate above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Role matrix */}
      <Card className="p-5">
        <h3 className="text-base font-semibold">Role matrix</h3>
        <p className="mt-0.5 text-sm text-text-muted">
          What each role can do in this workspace. Member changes are enforced server-side on the
          members API.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
                <th className="py-2.5 pr-3 font-medium">Capability</th>
                {ORG_ROLES.map((r) => (
                  <th key={r} className="px-3 py-2.5 font-medium">
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLE_MATRIX.map((capability) => (
                <tr key={capability.label} className="border-b border-border/60 last:border-0">
                  <td className="py-3 pr-3">{capability.label}</td>
                  {ORG_ROLES.map((r) => (
                    <td key={r} className="px-3 py-3">
                      {roleHasCapability(r, capability) ? (
                        <Check
                          className="size-4 text-success"
                          aria-label={`${ROLE_LABEL[r]} allowed`}
                        />
                      ) : (
                        <span
                          className="text-text-muted"
                          aria-label={`${ROLE_LABEL[r]} not allowed`}
                        >
                          —
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Remove confirmation */}
      <AlertDialog open={!!removeTarget} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removeTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will immediately lose access to {data?.organization.name ?? 'this workspace'}.
              Their account is kept, and you can invite them again later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemove}
              className="bg-danger text-white hover:bg-danger/90"
            >
              Remove member
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Revoke confirmation */}
      <AlertDialog open={!!revokeTarget} onOpenChange={(o) => !o && setRevokeTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              The invite link for {revokeTarget?.email} will stop working immediately. You can
              create a new invitation for them at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevoke}
              className="bg-danger text-white hover:bg-danger/90"
            >
              Revoke invitation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
