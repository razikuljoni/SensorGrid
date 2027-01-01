import { NextRequest } from 'next/server';
import { ok, error } from '@/lib/api';
import { runDueReports } from '@/lib/reports-server';

export const dynamic = 'force-dynamic';

// Scheduled reports runner. Point a scheduler at this hourly:
//   Vercel Cron (vercel.json) or any cron: GET/POST with
//   Authorization: Bearer $CRON_SECRET
// Runs due configs (generate + log + in-app notification; no email is sent —
// no mail provider is configured) and refreshes recent telemetry aggregates.
// Without CRON_SECRET set the endpoint refuses to run rather than guessing.
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return error('CRON_SECRET is not set — scheduled reports are disabled', 503);
  }
  const auth = req.headers.get('authorization') ?? '';
  if (auth !== `Bearer ${secret}`) {
    return error('Unauthorized', 401);
  }
  const result = await runDueReports();
  return ok({ ok: true, ...result });
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
