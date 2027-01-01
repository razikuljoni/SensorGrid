import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireDeveloperAdmin } from '@/lib/developer-route';
import { attemptDelivery, toDeliveryDTO } from '@/lib/developer-server';

export const dynamic = 'force-dynamic';

// POST /api/developer/deliveries/[id]/retry — retry one delivery now,
// regardless of its backoff schedule. Delivered rows are a no-op.
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await ctx.params;
  const delivery = await db.webhookDelivery.findFirst({
    where: { id, webhook: { organizationId: actor.organizationId } },
  });
  if (!delivery) return error('Delivery not found', 404);
  if (delivery.status !== 'DELIVERED') {
    // Manual retry resets the attempt budget only once it is exhausted,
    // so a FAILED delivery can be revived but backoff still means something.
    if (delivery.attempt >= delivery.maxAttempts) {
      await db.webhookDelivery.update({
        where: { id: delivery.id },
        data: { attempt: 0, status: 'PENDING', nextRetryAt: null },
      });
    }
    await attemptDelivery(delivery.id);
  }
  const recorded = await db.webhookDelivery.findUnique({
    where: { id: delivery.id },
    include: { webhook: { select: { url: true } } },
  });
  return ok({ delivery: recorded ? toDeliveryDTO(recorded) : null });
}
