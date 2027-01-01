import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { error } from '@/lib/api';
import { requireReportsActor } from '@/lib/reports-route';
import { downloadResponse, generateExport } from '@/lib/reports-server';
import { isReportKind, normalizeFormat } from '@/lib/reports';

export const dynamic = 'force-dynamic';

// GET /api/reports/exports/[id]/download — re-download a logged export.
// File bytes are not stored, so this regenerates from the recorded
// kind/range/device/format: same window, current data for that window.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireReportsActor();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await params;
  const row = await db.reportExport.findFirst({
    where: { id, organizationId: actor.organizationId },
  });
  if (!row) return error('Export not found', 404);
  if (row.status === 'FAILED') {
    return error(`This export failed (${row.error ?? 'unknown error'}) — run it again`, 409);
  }
  const kind = isReportKind(row.kind) ? row.kind : 'telemetry';
  try {
    const generated = await generateExport(actor.organizationId, {
      kind,
      format: normalizeFormat(kind, row.format),
      rangeStart: row.rangeStart,
      rangeEnd: row.rangeEnd,
      deviceId: row.deviceId,
      energyRate: row.energyRate,
    });
    return downloadResponse({ ...generated, filename: row.filename }, row.id);
  } catch (err) {
    return error(err instanceof Error ? err.message : 'Download failed', 400);
  }
}
