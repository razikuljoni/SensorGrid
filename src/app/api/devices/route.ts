import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { toDeviceDTO, DEMO_ORG_ID, error } from '@/lib/api';
import { authenticateApiKey } from '@/lib/developer-server';

export const dynamic = 'force-dynamic';

// GET /api/devices?status=ONLINE&locationId=loc-living&q=living
export async function GET(req: Request) {
  // Bearer sg_… keys are authenticated + scope-checked; no key falls
  // through to the signed-in/demo actor path.
  const auth = await authenticateApiKey(req, 'devices:read');
  if (auth.kind === 'error') return error(auth.message, auth.status);
  const url = new URL(req.url);
  const status = url.searchParams.get('status');
  const locationId = url.searchParams.get('locationId');
  const q = url.searchParams.get('q')?.toLowerCase();

  const devices = await db.device.findMany({
    where: {
      organizationId: DEMO_ORG_ID,
      ...(status ? { status } : {}),
      ...(locationId ? { locationId } : {}),
      ...(q ? { OR: [{ name: { contains: q } }, { tags: { contains: q } }] } : {}),
    },
    include: {
      location: true,
      sensors: true,
      twin: true,
    },
    orderBy: { name: 'asc' },
  });
  return NextResponse.json({ devices: devices.map(toDeviceDTO) });
}
