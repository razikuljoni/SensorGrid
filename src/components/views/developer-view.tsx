'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Braces,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RotateCw,
  ShieldAlert,
  Trash2,
  Webhook as WebhookIcon,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { qk, useDeveloper } from '@/lib/hooks';
import { timeAgo } from '@/lib/status';
import { cn } from '@/lib/utils';
import {
  API_SCOPES,
  API_SCOPE_LABEL,
  WEBHOOK_EVENTS,
  type ApiScope,
  type KeyEnvironment,
  type WebhookEventName,
} from '@/lib/developer';
import type { ApiKeyDTO, DeveloperResponseDTO, WebhookDeliveryDTO, WebhookDTO } from '@/lib/types';

// ─── Developer ───────────────────────────────────────────────────────────────
// API keys (scoped, hashed at rest, secret shown once), webhooks (signed,
// SSRF-guarded, retried with backoff), and the delivery log. OWNER/ADMIN
// only — the API returns 403 for other roles and this screen says so.

type Tab = 'keys' | 'webhooks' | 'deliveries' | 'docs';

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? `Request failed (${r.status})`);
  return j as T;
}

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: '2-digit' });
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function lastDeliveryLabel(webhook: WebhookDTO): string {
  const last = webhook.lastDelivery;
  if (!last) return 'No deliveries yet';
  if (last.status === 'DELIVERED') {
    return `${last.responseStatus ?? 200} · ${last.durationMs ?? 0}ms · ${timeLabel(last.createdAt)}`;
  }
  if (last.status === 'RETRYING' || last.status === 'PENDING') {
    return `${last.responseStatus ?? '—'} · attempt ${last.attempt}/${last.maxAttempts}`;
  }
  return `${last.responseStatus ?? 'Failed'} · ${timeLabel(last.createdAt)}`;
}

function webhookStatus(webhook: WebhookDTO): { label: string; className: string } {
  if (!webhook.enabled)
    return { label: 'Disabled', className: 'border-border bg-muted/40 text-text-secondary' };
  const last = webhook.lastDelivery;
  if (last?.status === 'RETRYING' || last?.status === 'PENDING') {
    return { label: 'Retrying', className: 'border-warning/40 bg-warning/10 text-warning' };
  }
  if (last?.status === 'FAILED') {
    return { label: 'Failing', className: 'border-danger/40 bg-danger/10 text-danger' };
  }
  return { label: 'Active', className: 'border-success/40 bg-success/10 text-success' };
}

const DELIVERY_BADGE: Record<WebhookDeliveryDTO['status'], string> = {
  DELIVERED: 'border-success/40 bg-success/10 text-success',
  RETRYING: 'border-warning/40 bg-warning/10 text-warning',
  PENDING: 'border-warning/40 bg-warning/10 text-warning',
  FAILED: 'border-danger/40 bg-danger/10 text-danger',
};

export function DeveloperView() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useDeveloper();
  const [tab, setTab] = React.useState<Tab>('keys');
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [createKeyOpen, setCreateKeyOpen] = React.useState(false);
  const [keyName, setKeyName] = React.useState('');
  const [keyEnv, setKeyEnv] = React.useState<KeyEnvironment>('live');
  const [keyScopes, setKeyScopes] = React.useState<ApiScope[]>(['devices:read']);
  const [creatingKey, setCreatingKey] = React.useState(false);

  const [addHookOpen, setAddHookOpen] = React.useState(false);
  const [hookUrl, setHookUrl] = React.useState('');
  const [hookEvents, setHookEvents] = React.useState<WebhookEventName[]>(['alert.triggered']);
  const [addingHook, setAddingHook] = React.useState(false);

  const [freshSecret, setFreshSecret] = React.useState<{
    title: string;
    secret: string;
  } | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<ApiKeyDTO | null>(null);
  const [deleteHookTarget, setDeleteHookTarget] = React.useState<WebhookDTO | null>(null);

  const refresh = React.useCallback(() => qc.invalidateQueries({ queryKey: qk.developer }), [qc]);

  const copySecret = async (secret: string) => {
    try {
      await navigator.clipboard.writeText(secret);
      toast.success('Copied', {
        description: 'Store it somewhere safe — it will not be shown again.',
      });
    } catch {
      toast.error('Could not copy automatically', {
        description: 'Select the secret and copy it manually.',
      });
    }
  };

  const handleCreateKey = async () => {
    if (!keyName.trim() || keyScopes.length === 0 || creatingKey) return;
    setCreatingKey(true);
    try {
      const res = await api<{ apiKey: ApiKeyDTO; secret: string }>('/api/developer/keys', {
        method: 'POST',
        body: JSON.stringify({ name: keyName.trim(), scopes: keyScopes, environment: keyEnv }),
      });
      setCreateKeyOpen(false);
      setKeyName('');
      setFreshSecret({ title: `API key “${res.apiKey.name}” created`, secret: res.secret });
      await refresh();
    } catch (err) {
      toast.error('Could not create key', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusyId(revokeTarget.id);
    try {
      await api(`/api/developer/keys/${revokeTarget.id}`, { method: 'DELETE' });
      toast.success(`Key “${revokeTarget.name}” revoked`, {
        description: 'Requests using it are rejected immediately.',
      });
      setRevokeTarget(null);
      await refresh();
    } catch (err) {
      toast.error('Could not revoke key', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleAddWebhook = async () => {
    if (!hookUrl.trim() || hookEvents.length === 0 || addingHook) return;
    setAddingHook(true);
    try {
      const res = await api<{ webhook: WebhookDTO; secret: string }>('/api/developer/webhooks', {
        method: 'POST',
        body: JSON.stringify({ url: hookUrl.trim(), events: hookEvents }),
      });
      setAddHookOpen(false);
      setHookUrl('');
      setFreshSecret({ title: 'Webhook endpoint added — signing secret', secret: res.secret });
      await refresh();
    } catch (err) {
      toast.error('Could not add endpoint', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setAddingHook(false);
    }
  };

  const handleTestPing = async (webhook: WebhookDTO) => {
    setBusyId(webhook.id);
    try {
      const res = await api<{ delivery: WebhookDeliveryDTO | null }>(
        `/api/developer/webhooks/${webhook.id}/test`,
        { method: 'POST' }
      );
      const d = res.delivery;
      if (d?.status === 'DELIVERED') {
        toast.success('Test ping delivered', {
          description: `${d.responseStatus} · ${d.durationMs ?? 0}ms`,
        });
      } else {
        toast.error('Test ping failed', {
          description: d?.error ?? 'The endpoint did not accept the delivery.',
        });
      }
      await refresh();
    } catch (err) {
      toast.error('Test ping failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleWebhook = async (webhook: WebhookDTO, enabled: boolean) => {
    setBusyId(webhook.id);
    try {
      await api(`/api/developer/webhooks/${webhook.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      await refresh();
    } catch (err) {
      toast.error('Could not update webhook', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteWebhook = async () => {
    if (!deleteHookTarget) return;
    setBusyId(deleteHookTarget.id);
    try {
      await api(`/api/developer/webhooks/${deleteHookTarget.id}`, { method: 'DELETE' });
      toast.success('Webhook endpoint removed');
      setDeleteHookTarget(null);
      await refresh();
    } catch (err) {
      toast.error('Could not remove webhook', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRetryDelivery = async (delivery: WebhookDeliveryDTO) => {
    setBusyId(delivery.id);
    try {
      const res = await api<{ delivery: WebhookDeliveryDTO | null }>(
        `/api/developer/deliveries/${delivery.id}/retry`,
        { method: 'POST' }
      );
      if (res.delivery?.status === 'DELIVERED') {
        toast.success('Delivery succeeded on retry');
      } else {
        toast.error('Retry failed', { description: res.delivery?.error ?? undefined });
      }
      await refresh();
    } catch (err) {
      toast.error('Retry failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const orgName = data?.organization.name ?? 'SensorGrid HQ';
  const apiKeys = data?.apiKeys ?? [];
  const webhooks = data?.webhooks ?? [];
  const deliveries = data?.deliveries ?? [];
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'keys', label: 'API Keys' },
    { id: 'webhooks', label: 'Webhooks' },
    { id: 'deliveries', label: 'Delivery Log' },
    { id: 'docs', label: 'Docs' },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Heading */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          System <span className="mx-0.5">›</span> Developer
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Developer</h2>
        <p className="mt-1 text-sm text-text-muted">
          Programmatic access to {orgName} — keys are scoped, secrets shown once.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Developer sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors',
              tab === t.id
                ? 'border-transparent bg-accent text-accent-foreground'
                : 'border-border text-text-secondary hover:bg-muted/60 hover:text-foreground'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Fresh secret — shown once */}
      {freshSecret && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-success/30 bg-success/10 px-3 py-2.5">
          <KeyRound className="size-4 shrink-0 text-success" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">
              {freshSecret.title} · copy it now, it will not be shown again
            </p>
            <p className="truncate font-mono text-xs text-text-secondary">{freshSecret.secret}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => copySecret(freshSecret.secret)}>
            <Copy className="size-3.5" /> Copy
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label="Dismiss secret"
            onClick={() => setFreshSecret(null)}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}

      {isError && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-text-secondary">
          <ShieldAlert className="size-4 shrink-0" />
          <span className="flex-1">
            {error instanceof Error ? error.message : 'Could not load developer settings.'} Owners
            and admins manage API keys &amp; webhooks.
          </span>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}

      {(tab === 'keys' || tab === 'webhooks') && !isError && (
        <>
          {tab === 'keys' && (
            <section aria-label="API keys">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-semibold">API Keys</h3>
                <Button size="sm" onClick={() => setCreateKeyOpen(true)}>
                  <Plus className="size-3.5" /> Create key
                </Button>
              </div>
              <Card className="overflow-hidden p-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
                        <th className="px-5 py-3.5 font-medium">Name</th>
                        <th className="px-3 py-3.5 font-medium">Key</th>
                        <th className="px-3 py-3.5 font-medium">Scopes</th>
                        <th className="px-3 py-3.5 font-medium">Created</th>
                        <th className="px-3 py-3.5 font-medium">Last used</th>
                        <th className="px-5 py-3.5">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {isLoading &&
                        [0, 1, 2].map((i) => (
                          <tr key={i} className="border-b border-border/60 last:border-0">
                            <td className="px-5 py-4">
                              <Skeleton className="h-4 w-36" />
                            </td>
                            <td className="px-3 py-4">
                              <Skeleton className="h-4 w-40" />
                            </td>
                            <td className="px-3 py-4">
                              <Skeleton className="h-6 w-24 rounded-full" />
                            </td>
                            <td className="px-3 py-4">
                              <Skeleton className="h-4 w-14" />
                            </td>
                            <td className="px-3 py-4">
                              <Skeleton className="h-4 w-14" />
                            </td>
                            <td className="px-5 py-4" />
                          </tr>
                        ))}
                      {!isLoading && apiKeys.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-text-muted">
                            No API keys yet. Create one to read devices or telemetry from your own
                            tools.
                          </td>
                        </tr>
                      )}
                      {!isLoading &&
                        apiKeys.map((key) => (
                          <tr
                            key={key.id}
                            className={cn(
                              'border-b border-border/60 last:border-0',
                              key.revokedAt && 'opacity-55'
                            )}
                          >
                            <td className="px-5 py-3.5 font-medium">{key.name}</td>
                            <td className="px-3 py-3.5 font-mono text-xs text-primary">
                              {key.maskedKey}
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="flex flex-wrap gap-1.5">
                                {key.scopes.map((scope) => (
                                  <Badge
                                    key={scope}
                                    variant="outline"
                                    className="font-mono text-[10px] font-normal"
                                  >
                                    {scope}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                            <td className="px-3 py-3.5 text-text-secondary">
                              {dateLabel(key.createdAt)}
                            </td>
                            <td className="px-3 py-3.5 text-text-secondary">
                              {key.lastUsedAt ? timeAgo(key.lastUsedAt) : 'Never'}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              {key.revokedAt ? (
                                <Badge
                                  variant="outline"
                                  className="border-danger/40 bg-danger/10 text-danger"
                                >
                                  Revoked
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === key.id}
                                  onClick={() => setRevokeTarget(key)}
                                >
                                  Revoke
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </section>
          )}

          <section aria-label="Webhooks">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">Webhooks</h3>
              <Button size="sm" variant="outline" onClick={() => setAddHookOpen(true)}>
                <Plus className="size-3.5" /> Add endpoint
              </Button>
            </div>
            <Card className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
                      <th className="px-5 py-3.5 font-medium">Endpoint</th>
                      <th className="px-3 py-3.5 font-medium">Events</th>
                      <th className="px-3 py-3.5 font-medium">Status</th>
                      <th className="px-3 py-3.5 font-medium">Last delivery</th>
                      <th className="px-5 py-3.5">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading &&
                      [0, 1].map((i) => (
                        <tr key={i} className="border-b border-border/60 last:border-0">
                          <td className="px-5 py-4">
                            <Skeleton className="h-4 w-64" />
                          </td>
                          <td className="px-3 py-4">
                            <Skeleton className="h-4 w-40" />
                          </td>
                          <td className="px-3 py-4">
                            <Skeleton className="h-6 w-16 rounded-full" />
                          </td>
                          <td className="px-3 py-4">
                            <Skeleton className="h-4 w-28" />
                          </td>
                          <td className="px-5 py-4" />
                        </tr>
                      ))}
                    {!isLoading && webhooks.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-text-muted">
                          No webhook endpoints yet. Add one to receive alert, device, and automation
                          events.
                        </td>
                      </tr>
                    )}
                    {!isLoading &&
                      webhooks.map((webhook) => {
                        const status = webhookStatus(webhook);
                        return (
                          <tr key={webhook.id} className="border-b border-border/60 last:border-0">
                            <td className="max-w-[320px] px-5 py-3.5">
                              <p className="truncate font-mono text-xs text-primary">
                                {webhook.url}
                              </p>
                              <p className="mt-0.5 font-mono text-[10px] text-text-muted">
                                {webhook.maskedSecret}
                              </p>
                            </td>
                            <td className="px-3 py-3.5 font-mono text-xs text-text-secondary">
                              {webhook.events.join(', ')}
                            </td>
                            <td className="px-3 py-3.5">
                              <Badge variant="outline" className={status.className}>
                                <span className="mr-1 inline-block size-1.5 rounded-full bg-current" />
                                {status.label}
                              </Badge>
                            </td>
                            <td className="px-3 py-3.5 text-text-secondary">
                              {lastDeliveryLabel(webhook)}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-2">
                                <Switch
                                  checked={webhook.enabled}
                                  disabled={busyId === webhook.id}
                                  onCheckedChange={(v) => handleToggleWebhook(webhook, v)}
                                  aria-label={`Enable webhook ${webhook.url}`}
                                />
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === webhook.id}
                                  onClick={() => handleTestPing(webhook)}
                                >
                                  {busyId === webhook.id ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <WebhookIcon className="size-3.5" />
                                  )}
                                  Test ping
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setTab('deliveries')}
                                >
                                  View log
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-8 text-danger hover:bg-danger/10"
                                  aria-label={`Delete webhook ${webhook.url}`}
                                  onClick={() => setDeleteHookTarget(webhook)}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-border/60 px-5 py-3 text-xs text-text-muted">
                Deliveries are signed (X-SensorGrid-Signature), retried with backoff, and logged
                below. Retries run on manual retry, when this screen loads, or via the retry-due
                endpoint — there is no background worker.
              </p>
            </Card>
          </section>

          {tab === 'keys' && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold">Quick start</h3>
              <pre className="mt-3 overflow-x-auto rounded-lg bg-muted/50 px-4 py-3 font-mono text-xs leading-relaxed">
                {`curl ${origin}/api/devices \\\n  -H "Authorization: Bearer sg_live_…"`}
              </pre>
            </Card>
          )}
        </>
      )}

      {tab === 'deliveries' && !isError && (
        <section aria-label="Delivery log">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">Delivery Log</h3>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              <RotateCw className="size-3.5" /> Refresh
            </Button>
          </div>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
                    <th className="px-5 py-3.5 font-medium">Event</th>
                    <th className="px-3 py-3.5 font-medium">Endpoint</th>
                    <th className="px-3 py-3.5 font-medium">Status</th>
                    <th className="px-3 py-3.5 font-medium">Attempt</th>
                    <th className="px-3 py-3.5 font-medium">Response</th>
                    <th className="px-3 py-3.5 font-medium">When</th>
                    <th className="px-5 py-3.5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading &&
                    [0, 1, 2].map((i) => (
                      <tr key={i} className="border-b border-border/60 last:border-0">
                        <td className="px-5 py-4">
                          <Skeleton className="h-4 w-32" />
                        </td>
                        <td className="px-3 py-4">
                          <Skeleton className="h-4 w-52" />
                        </td>
                        <td className="px-3 py-4">
                          <Skeleton className="h-6 w-20 rounded-full" />
                        </td>
                        <td className="px-3 py-4">
                          <Skeleton className="h-4 w-10" />
                        </td>
                        <td className="px-3 py-4">
                          <Skeleton className="h-4 w-16" />
                        </td>
                        <td className="px-3 py-4">
                          <Skeleton className="h-4 w-16" />
                        </td>
                        <td className="px-5 py-4" />
                      </tr>
                    ))}
                  {!isLoading && deliveries.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-text-muted">
                        No deliveries yet. Send a test ping from the Webhooks tab.
                      </td>
                    </tr>
                  )}
                  {!isLoading &&
                    deliveries.map((delivery) => (
                      <tr key={delivery.id} className="border-b border-border/60 last:border-0">
                        <td className="px-5 py-3.5 font-mono text-xs">{delivery.event}</td>
                        <td className="max-w-[260px] truncate px-3 py-3.5 font-mono text-xs text-text-secondary">
                          {delivery.webhookUrl}
                        </td>
                        <td className="px-3 py-3.5">
                          <Badge variant="outline" className={DELIVERY_BADGE[delivery.status]}>
                            {delivery.status.charAt(0) + delivery.status.slice(1).toLowerCase()}
                          </Badge>
                        </td>
                        <td className="px-3 py-3.5 text-text-secondary">
                          {delivery.attempt}/{delivery.maxAttempts}
                        </td>
                        <td className="px-3 py-3.5 text-text-secondary">
                          {delivery.responseStatus ?? '—'}
                          {delivery.durationMs !== null && ` · ${delivery.durationMs}ms`}
                          {delivery.error && (
                            <span className="block max-w-[220px] truncate text-xs text-danger">
                              {delivery.error}
                            </span>
                          )}
                          {delivery.nextRetryAt && delivery.status === 'RETRYING' && (
                            <span className="block text-xs text-text-muted">
                              next retry {timeLabel(delivery.nextRetryAt)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-text-secondary">
                          {dateLabel(delivery.createdAt)} · {timeLabel(delivery.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {delivery.status !== 'DELIVERED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === delivery.id}
                              onClick={() => handleRetryDelivery(delivery)}
                            >
                              {busyId === delivery.id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <RotateCw className="size-3.5" />
                              )}
                              Retry
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      )}

      {tab === 'docs' && (
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Braces className="size-4" /> Quick start
            </h3>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-muted/50 px-4 py-3 font-mono text-xs leading-relaxed">
              {`curl ${origin}/api/devices \\\n  -H "Authorization: Bearer sg_live_…"`}
            </pre>
            <p className="mt-3 text-xs leading-relaxed text-text-muted">
              Keys are scoped and hashed at rest; the secret is shown once at creation. A revoked or
              expired key gets 401, a missing scope gets 403.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {API_SCOPES.map((scope) => (
                <div key={scope} className="flex items-baseline gap-2 text-sm">
                  <code className="font-mono text-xs text-primary">{scope}</code>
                  <span className="text-xs text-text-muted">{API_SCOPE_LABEL[scope]}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="text-sm font-semibold">Verifying webhook signatures</h3>
            <p className="mt-2 text-xs leading-relaxed text-text-muted">
              Each delivery carries X-SensorGrid-Signature: sha256=&lt;HMAC&gt; over
              “&lt;timestamp&gt;.&lt;raw body&gt;”, keyed with SHA-256 of your signing secret.
              Reject timestamps older than five minutes and compare in constant time.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-muted/50 px-4 py-3 font-mono text-xs leading-relaxed">
              {`const key = createHash('sha256').update(secret).digest();\nconst expected = 'sha256=' + createHmac('sha256', key)\n  .update(\`\${timestamp}.\${rawBody}\`).digest('hex');`}
            </pre>
            <p className="mt-3 text-xs leading-relaxed text-text-muted">
              Endpoints must be public HTTPS (private IPs are blocked). Failed deliveries retry with
              backoff up to 5 attempts; schedule POST /api/developer/deliveries/retry-due from cron
              for reliable delivery — there is no background worker. Full reference:
              docs/developer-api.md in the repo.
            </p>
          </Card>
        </div>
      )}

      {/* Create key dialog */}
      <Dialog open={createKeyOpen} onOpenChange={setCreateKeyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create API key</DialogTitle>
            <DialogDescription>
              The secret is shown once. Only a hash is stored, so it cannot be recovered later.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div>
              <label htmlFor="key-name" className="text-xs font-medium text-text-secondary">
                Name
              </label>
              <Input
                id="key-name"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder="Grafana datasource"
                className="mt-1.5"
              />
            </div>
            <div>
              <span className="text-xs font-medium text-text-secondary">Environment</span>
              <div className="mt-1.5 flex gap-2">
                {(['live', 'test'] as KeyEnvironment[]).map((env) => (
                  <button
                    key={env}
                    type="button"
                    onClick={() => setKeyEnv(env)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors',
                      keyEnv === env
                        ? 'border-transparent bg-accent text-accent-foreground'
                        : 'border-border text-text-secondary hover:bg-muted/60'
                    )}
                  >
                    sg_{env}_
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="text-xs font-medium text-text-secondary">Scopes</span>
              <div className="mt-2 flex flex-col gap-2">
                {API_SCOPES.map((scope) => (
                  <label key={scope} className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <Checkbox
                      checked={keyScopes.includes(scope)}
                      onCheckedChange={(checked) =>
                        setKeyScopes((prev) =>
                          checked ? [...prev, scope] : prev.filter((s) => s !== scope)
                        )
                      }
                    />
                    <code className="font-mono text-xs">{scope}</code>
                    <span className="text-xs text-text-muted">{API_SCOPE_LABEL[scope]}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateKeyOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!keyName.trim() || keyScopes.length === 0 || creatingKey}
              onClick={handleCreateKey}
            >
              {creatingKey ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              Create key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add webhook dialog */}
      <Dialog open={addHookOpen} onOpenChange={setAddHookOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add webhook endpoint</DialogTitle>
            <DialogDescription>
              Public HTTPS only — private and local addresses are blocked. The signing secret is
              shown once.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div>
              <label htmlFor="hook-url" className="text-xs font-medium text-text-secondary">
                Endpoint URL
              </label>
              <Input
                id="hook-url"
                value={hookUrl}
                onChange={(e) => setHookUrl(e.target.value)}
                placeholder="https://hooks.example.com/sensorgrid"
                className="mt-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <span className="text-xs font-medium text-text-secondary">Events</span>
              <div className="mt-2 flex flex-col gap-2">
                {WEBHOOK_EVENTS.map((event) => (
                  <label key={event} className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <Checkbox
                      checked={hookEvents.includes(event)}
                      onCheckedChange={(checked) =>
                        setHookEvents((prev) =>
                          checked ? [...prev, event] : prev.filter((e) => e !== event)
                        )
                      }
                    />
                    <code className="font-mono text-xs">{event}</code>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddHookOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!hookUrl.trim() || hookEvents.length === 0 || addingHook}
              onClick={handleAddWebhook}
            >
              {addingHook ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              Add endpoint
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke confirm */}
      <AlertDialog open={!!revokeTarget} onOpenChange={(open) => !open && setRevokeTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke “{revokeTarget?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Requests using {revokeTarget?.maskedKey} will be rejected immediately. This cannot be
              undone — create a new key if you need access again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRevoke}>Revoke key</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete webhook confirm */}
      <AlertDialog
        open={!!deleteHookTarget}
        onOpenChange={(open) => !open && setDeleteHookTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this endpoint?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteHookTarget?.url} will stop receiving events and its delivery log will be
              deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteWebhook}>Remove endpoint</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
