'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { qk } from '@/lib/hooks';
import {
  ENERGY_CURRENCIES,
  formatTariff,
  validateTariffInput,
  type EnergyCurrency,
} from '@/lib/energy';
import type { EnergyTariffDTO, OrgRole } from '@/lib/types';

// Shared tariff editor for the Energy screen and Settings. Saving reprices
// every estimated cost in the workspace, so the API requires ENGINEER+
// (OWNER/ADMIN/ENGINEER); other roles see the current tariff read-only with
// the reason, mirroring the server guard exactly.

export function EnergyTariffEditor({
  tariff,
  canEdit,
  role,
  compact = false,
}: {
  tariff: EnergyTariffDTO;
  canEdit: boolean;
  role: OrgRole;
  compact?: boolean;
}) {
  const qc = useQueryClient();
  const [draftRate, setDraftRate] = React.useState<string | null>(null);
  const [draftCurrency, setDraftCurrency] = React.useState<EnergyCurrency | null>(null);
  const [saving, setSaving] = React.useState(false);

  const rate = draftRate ?? String(tariff.tariffPerKwh);
  const currency = draftCurrency ?? tariff.currency;
  const dirty = draftRate !== null || draftCurrency !== null;

  const save = async () => {
    const validated = validateTariffInput({ tariffPerKwh: rate, currency });
    if ('error' in validated) {
      toast.error('Invalid tariff', { description: validated.error });
      return;
    }
    setSaving(true);
    try {
      const r = await fetch('/api/energy/tariff', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validated),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.error ?? `Request failed (${r.status})`);
      toast.success('Energy tariff saved', {
        description: `Estimated costs now use ${formatTariff(validated.tariffPerKwh, validated.currency)}.`,
      });
      setDraftRate(null);
      setDraftCurrency(null);
      qc.invalidateQueries({ queryKey: ['energy'] });
      qc.invalidateQueries({ queryKey: qk.reports });
      qc.invalidateQueries({ queryKey: qk.org });
    } catch (e) {
      toast.error('Could not save tariff', {
        description: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={compact ? 'flex flex-col gap-2' : 'flex flex-col gap-3'}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
            Tariff per kWh
          </span>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={rate}
            disabled={!canEdit || saving}
            onChange={(e) => setDraftRate(e.target.value)}
            className="h-9 w-32 tabular-nums"
            aria-label="Tariff per kilowatt-hour"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
            Currency
          </span>
          <select
            value={currency}
            disabled={!canEdit || saving}
            onChange={(e) => setDraftCurrency(e.target.value as EnergyCurrency)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-50"
            aria-label="Tariff currency"
          >
            {ENERGY_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        {canEdit && (
          <Button size="sm" className="h-9" disabled={saving || !dirty} onClick={save}>
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Save tariff
          </Button>
        )}
      </div>
      <p className="text-xs text-text-muted">
        {tariff.source === 'organization'
          ? `Saved workspace tariff: ${formatTariff(tariff.tariffPerKwh, tariff.currency)}.`
          : tariff.source === 'environment'
            ? `Using ${formatTariff(tariff.tariffPerKwh, tariff.currency)} from ENERGY_RATE_PER_KWH — save a tariff to store it on the workspace.`
            : `Using the built-in default ${formatTariff(tariff.tariffPerKwh, tariff.currency)} — save a tariff to store it on the workspace.`}{' '}
        Day boundaries follow {tariff.timezone}.
        {!canEdit &&
          ` You can view the tariff as ${role}; editing needs ENGINEER or above.`}
      </p>
    </div>
  );
}
