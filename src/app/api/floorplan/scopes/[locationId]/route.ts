import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireFloorplanActor } from '@/lib/floorplan-route';
import { validateFloorplanImageUrl } from '@/lib/floorplan';

export const dynamic = 'force-dynamic';

// PATCH /api/floorplan/scopes/[locationId] { imageUrl } — set or clear a
// floor's background image URL (stored in Location.metadata; there is no
// blob storage, so this is a URL, never an upload). ENGINEER+; the location
// must be a FLOOR in the actor's org. Other metadata keys are preserved.
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ locationId: string }> }) {
  const guard = await requireFloorplanActor(true);
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { locationId } = await ctx.params;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || !('imageUrl' in body)) {
    return error('Expected { imageUrl }');
  }
  const validated = validateFloorplanImageUrl((body as Record<string, unknown>).imageUrl);
  if ('error' in validated) return error(validated.error);
  const { imageUrl } = validated;

  const floor = await db.location.findFirst({
    where: { id: locationId, organizationId: actor.organizationId, type: 'FLOOR' },
  });
  if (!floor) return error('Floor not found in this organization', 404);

  let metadata: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(floor.metadata);
    if (parsed && typeof parsed === 'object') metadata = parsed;
  } catch {
    metadata = {};
  }
  if (imageUrl) metadata.floorplanImageUrl = imageUrl;
  else delete metadata.floorplanImageUrl;

  await db.location.update({
    where: { id: floor.id },
    data: { metadata: JSON.stringify(metadata) },
  });
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action: 'floorplan.image_update',
      targetType: 'ORGANIZATION',
      targetId: floor.id,
      targetName: floor.name,
      metadata: JSON.stringify({ imageUrl }),
    },
  });
  return ok({ scope: { id: floor.id, name: floor.name, imageUrl } });
}
