import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { error } from '@/lib/api';
import { requireReportsActor } from '@/lib/reports-route';
import { downloadResponse, runExport } from '@/lib/reports-server';
import { isReportKind, normalizeFormat } from '@/lib/reports';

export const dynamic = 'force-dynamic';

// POST /api/reports/configs/[id]/run — run a saved config now (ENGINEER+)
// and download the file. Logs to Recent exports as source=run-now and stamps
// lastRunAt; the schedule itself is untouched.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireReportsActor(true);
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await params;
  const config = await db.reportConfig.findFirst({
    where: { id, organizationId: actor.organizationId },
  });
  if (!config) return error('Report not found', 404);
  const kind = isReportKind(config.kind) ? config.kind : 'telemetry';
  const rangeEnd = new Date();
  const rangeStart = new Date(rangeEnd.getTime() - config.rangeDays * 86_400_000);
  try {
    const { generated, exportId } = await runExport(
      { organizationId: actor.organizationId, userId: actor.userId },
      {
        kind,
        format: normalizeFormat(kind, config.format),
        rangeStart,
        rangeEnd,
        deviceId: config.deviceId,
        energyRate: config.energyRate,
        rangeDays: config.rangeDays,
        source: 'run-now',
        configId: config.id,
      }
    );
    await db.reportConfig.update({
      where: { id: config.id },
      data: { lastRunAt: rangeEnd, lastRunNote: `Ran manually · ${generated.rowCount} rows` },
    });
    return downloadResponse(generated, exportId);
  } catch (err) {
    return error(err instanceof Error ? err.message : 'Report run failed', 400);
  }
}
