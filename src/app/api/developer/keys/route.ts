import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireDeveloperAdmin } from '@/lib/developer-route';
import {
  auditDeveloperAction,
  generateApiKey,
  toApiKeyDTO,
} from '@/lib/developer-server';
import { parseScopes, type KeyEnvironment } from '@/lib/developer';

export const dynamic = 'force-dynamic';

// POST /api/developer/keys — create a scoped API key. The plaintext secret
// is returned exactly once in this response; only its hash is stored.
export async function POST(req: NextRequest) {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const body = await req.json().catch(() => ({}));

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 80) return error('Key name is required (max 80 characters)');
  const parsed = parseScopes(body.scopes);
  if ('error' in parsed) return error(parsed.error);
  const environment: KeyEnvironment = body.environment === 'test' ? 'test' : 'live';
  const expiresInDays =
    typeof body.expiresInDays === 'number' && body.expiresInDays > 0
      ? Math.min(Math.floor(body.expiresInDays), 3650)
      : null;

  const generated = generateApiKey(environment);
  const key = await db.apiKey.create({
    data: {
      organizationId: actor.organizationId,
      createdById: actor.userId,
      name,
      environment,
      prefix: generated.prefix,
      keyHash: generated.keyHash,
      lastFour: generated.lastFour,
      scopes: JSON.stringify(parsed.scopes),
      expiresAt: expiresInDays ? new Date(Date.now() + expiresInDays * 86_400_000) : null,
    },
    include: { createdBy: { select: { name: true } } },
  });
  await auditDeveloperAction(actor, 'developer.api_key.create', key.id, key.name, {
    scopes: parsed.scopes,
    environment,
  });
  return ok({ apiKey: toApiKeyDTO(key), secret: generated.plaintext }, 201);
}
