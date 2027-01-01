import { NextRequest } from 'next/server';
import { ok, error } from '@/lib/api';
import { requireSceneActor } from '@/lib/scenes-route';
import { createScene, getScenes } from '@/lib/scenes-server';
import { validateSceneInput } from '@/lib/scenes';

export const dynamic = 'force-dynamic';

// GET /api/scenes — scene cards + builder actions (live confirmation),
// device options, actor access and schedule/cron honesty flags.
// Any member may view.
export async function GET() {
  const guard = await requireSceneActor();
  if ('response' in guard) return guard.response;
  return ok(await getScenes(guard.actor));
}

// POST /api/scenes — create a scene with its actions. ENGINEER+.
export async function POST(req: NextRequest) {
  const guard = await requireSceneActor('edit');
  if ('response' in guard) return guard.response;
  const validated = validateSceneInput(await req.json().catch(() => null));
  if ('error' in validated) return error(validated.error);
  const result = await createScene(guard.actor, validated);
  if ('error' in result) return error(result.error, result.status);
  return ok(result, 201);
}
