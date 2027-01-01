import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireDeveloperAdmin } from '@/lib/developer-route';
import { auditDeveloperAction, toApiKeyDTO } from '@/lib/developer-server';

export const dynamic = 'force-dynamic';

// DELETE /api/developer/keys/[id] — revoke a key (soft delete: the row stays
// for audit/last-used history, authentication rejects it immediately).
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await ctx.params;
  const key = await db.apiKey.findFirst({
    where: { id, organizationId: actor.organizationId },
    include: { createdBy: { select: { name: true } } },
  });
  if (!key) return error('API key not found', 404);
  if (key.revokedAt) return ok({ apiKey: toApiKeyDTO(key) });
  const revoked = await db.apiKey.update({
    where: { id: key.id },
    data: { revokedAt: new Date() },
    include: { createdBy: { select: { name: true } } },
  });
  await auditDeveloperAction(actor, 'developer.api_key.revoke', key.id, key.name);
  return ok({ apiKey: toApiKeyDTO(revoked) });
}
