import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireEnergyActor } from '@/lib/energy-route';
import { validateTariffInput } from '@/lib/energy';
import { resolveTariff } from '@/lib/energy-server';

export const dynamic = 'force-dynamic';

// PATCH /api/energy/tariff { tariffPerKwh, currency } — save the org
// energy tariff used for every estimated cost. ENGINEER+ (OWNER/ADMIN/
// ENGINEER); VIEWER/OPERATOR get 403. Audited as energy.tariff_update.
export async function PATCH(req: NextRequest) {
  const guard = await requireEnergyActor(true);
  if ('response' in guard) return guard.response;
  const { actor } = guard;

  const body = await req.json().catch(() => null);
  const validated = validateTariffInput(body);
  if ('error' in validated) return error(validated.error);
  const { tariffPerKwh, currency } = validated;

  const before = await db.organization.findUniqueOrThrow({
    where: { id: actor.organizationId },
    select: { name: true, energyTariffPerKwh: true, energyCurrency: true, timezone: true },
  });
  const updated = await db.organization.update({
    where: { id: actor.organizationId },
    data: { energyTariffPerKwh: tariffPerKwh, energyCurrency: currency },
    select: { energyTariffPerKwh: true, energyCurrency: true, timezone: true },
  });
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action: 'energy.tariff_update',
      targetType: 'ORGANIZATION',
      targetId: actor.organizationId,
      targetName: before.name,
      metadata: JSON.stringify({
        from: { tariffPerKwh: before.energyTariffPerKwh, currency: before.energyCurrency },
        to: { tariffPerKwh, currency },
      }),
    },
  });
  return ok({ tariff: resolveTariff(updated) });
}
