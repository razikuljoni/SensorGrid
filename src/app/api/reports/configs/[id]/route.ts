import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireReportsActor } from '@/lib/reports-route';
import { configNextRun, toReportConfigDTO, validateConfigInput } from '@/lib/reports-server';

export const dynamic = 'force-dynamic';

async function findConfig(orgId: string, id: string) {
  return db.reportConfig.findFirst({
    where: { id, organizationId: orgId },
    include: { device: { select: { name: true } } },
  });
}

// PATCH /api/reports/configs/[id] — edit a config, or pause/resume it with
// { enabled: boolean } (ENGINEER+). nextRunAt is recomputed on every change.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireReportsActor(true);
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await params;
  const existing = await findConfig(actor.organizationId, id);
  if (!existing) return error('Report not found', 404);
  const body = await req.json().catch(() => ({}));

  // Pause/resume shorthand.
  if (Object.keys(body).length === 1 && typeof body.enabled === 'boolean') {
    const updated = await db.reportConfig.update({
      where: { id },
      data: {
        enabled: body.enabled,
        nextRunAt: body.enabled
          ? configNextRun({
              name: existing.name,
              description: existing.description,
              kind: existing.kind as never,
              format: existing.format as never,
              rangeDays: existing.rangeDays,
              deviceId: existing.deviceId,
              energyRate: existing.energyRate,
              schedule: existing.schedule as never,
              scheduleTime: existing.scheduleTime,
              scheduleDay: existing.scheduleDay,
              recipients: [],
              enabled: true,
            })
          : null,
      },
      include: { device: { select: { name: true } } },
    });
    return ok({ config: toReportConfigDTO(updated) });
  }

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
  const updated = await db.reportConfig.update({
    where: { id },
    data: {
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
  return ok({ config: toReportConfigDTO(updated) });
}

// DELETE /api/reports/configs/[id] — remove a config (ENGINEER+). Past
// exports stay in the log with their config link cleared.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireReportsActor(true);
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await params;
  const existing = await findConfig(actor.organizationId, id);
  if (!existing) return error('Report not found', 404);
  await db.reportConfig.delete({ where: { id } });
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action: 'report.config_delete',
      targetType: 'ORGANIZATION',
      targetId: id,
      targetName: existing.name,
      metadata: JSON.stringify({ kind: existing.kind }),
    },
  });
  return ok({ deleted: true });
}
