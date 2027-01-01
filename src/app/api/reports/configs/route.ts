import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireReportsActor } from '@/lib/reports-route';
import { configNextRun, toReportConfigDTO, validateConfigInput } from '@/lib/reports-server';

export const dynamic = 'force-dynamic';

// POST /api/reports/configs — save a report config (ENGINEER+).
export async function POST(req: NextRequest) {
  const guard = await requireReportsActor(true);
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const body = await req.json().catch(() => ({}));
  const validated = validateConfigInput(body);
  if ('error' in validated) return error(validated.error);
  const input = validated.input;

  if (input.deviceId) {
    const device = await db.device.findFirst({
      where: { id: input.deviceId, organizationId: actor.organizationId },
      select: { id: true },
    });
    if (!device) return error('Device not found in this organization');
  }

  const config = await db.reportConfig.create({
    data: {
      organizationId: actor.organizationId,
      createdById: actor.userId,
      deviceId: input.deviceId,
      name: input.name,
      description: input.description,
      kind: input.kind,
      format: input.format,
      rangeDays: input.rangeDays,
      energyRate: input.energyRate,
      schedule: input.schedule,
      scheduleTime: input.scheduleTime,
      scheduleDay: input.scheduleDay,
      recipients: JSON.stringify(input.recipients),
      enabled: input.enabled,
      nextRunAt: configNextRun(input),
    },
    include: { device: { select: { name: true } } },
  });
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action: 'report.config_create',
      targetType: 'ORGANIZATION',
      targetId: config.id,
      targetName: config.name,
      metadata: JSON.stringify({ kind: input.kind, schedule: input.schedule }),
    },
  });
  return ok({ config: toReportConfigDTO(config) }, 201);
}
