import { NextRequest, NextResponse } from 'next/server';
import { requireCoopUser } from '../../../../../lib/coop/auth';
import { getRoomByCode, updateRoomOptimistic } from '../../../../../lib/coop/db';
import { buildClientRoomResponse } from '../../../../../lib/coop/engines';
import { isCapsuleTimedOut } from '../../../../../lib/coop/engines/capsule';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const user = await requireCoopUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { code } = await context.params;
    const row = await getRoomByCode(code);
    if (!row) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    // Persist timeout for capsule rooms if timer expired
    if (
      row.status === 'playing' &&
      row.state_json.game?.kind === 'capsule' &&
      isCapsuleTimedOut(row.state_json.game)
    ) {
      const nextJson = { ...row.state_json, finishedAt: Date.now() };
      const updated = await updateRoomOptimistic({
        code: row.code,
        expectedVersion: row.version,
        status: 'lost',
        stateJson: nextJson,
      });
      if (updated) {
        return NextResponse.json(buildClientRoomResponse(updated, user.id));
      }
    }

    const clientVersion = Number(req.nextUrl.searchParams.get('v') || '0');
    if (clientVersion > 0 && clientVersion === row.version) {
      return NextResponse.json({ unchanged: true, version: row.version });
    }

    return NextResponse.json(buildClientRoomResponse(row, user.id));
  } catch (error) {
    console.error('[GET /api/coop/rooms/[code]] Error:', error);
    return NextResponse.json({ error: 'Failed to load room' }, { status: 500 });
  }
}
