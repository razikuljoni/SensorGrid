import { NextRequest } from 'next/server';
import { error } from '@/lib/api';
import { requireReportsActor } from '@/lib/reports-route';
import { downloadResponse, runExport } from '@/lib/reports-server';
import { clampRangeDays, isReportKind, normalizeFormat } from '@/lib/reports';

export const dynamic = 'force-dynamic';

// POST /api/reports/export — generate a CSV/JSON export and download it.
// Body: { kind, rangeDays, deviceId?, format?, energyRate? }
// The export is logged to Recent exports; the file itself is the response.
export async function POST(req: NextRequest) {
  const guard = await requireReportsActor();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const body = await req.json().catch(() => ({}));
  if (!isReportKind(body.kind)) {
    return error('kind must be telemetry, alerts, energy or fleet');
  }
  const rangeDays = clampRangeDays(body.rangeDays, 7);
  const rangeEnd = new Date();
  const rangeStart = new Date(rangeEnd.getTime() - rangeDays * 86_400_000);
  const energyRate =
    body.energyRate === null || body.energyRate === undefined || body.energyRate === ''
      ? null
      : Number(body.energyRate);
  if (energyRate !== null && (!Number.isFinite(energyRate) || energyRate < 0)) {
    return error('energyRate must be a non-negative number');
  }
  try {
    const { generated, exportId } = await runExport(
      { organizationId: actor.organizationId, userId: actor.userId },
      {
        kind: body.kind,
        format: normalizeFormat(body.kind, body.format),
        rangeStart,
        rangeEnd,
        deviceId: typeof body.deviceId === 'string' && body.deviceId ? body.deviceId : null,
        energyRate,
        rangeDays,
        source: 'manual',
      }
    );
    return downloadResponse(generated, exportId);
  } catch (err) {
    return error(err instanceof Error ? err.message : 'Export failed', 400);
  }
}
