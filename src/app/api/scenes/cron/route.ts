import { NextRequest } from 'next/server';
import { ok, error } from '@/lib/api';
import { runDueScenes } from '@/lib/scenes-server';

export const dynamic = 'force-dynamic';

// Scheduled scenes runner. Point a scheduler at this every few minutes:
//   Vercel Cron (vercel.json) or any cron: GET/POST with
//   Authorization: Bearer $CRON_SECRET
// Applies armed scenes whose daily time (org timezone) has passed today
// and which have not run since — same-day catch-up only. Without
// CRON_SECRET set the endpoint refuses to run rather than guessing, and
// the Scenes screen says scheduled scenes will not fire on their own.
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return error('CRON_SECRET is not set — scheduled scenes are disabled', 503);
  }
  const auth = req.headers.get('authorization') ?? '';
  if (auth !== `Bearer ${secret}`) {
    return error('Unauthorized', 401);
  }
  const result = await runDueScenes();
  return ok({ ok: true, ...result });
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
