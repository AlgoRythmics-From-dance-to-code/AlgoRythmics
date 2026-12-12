import { NextRequest, NextResponse } from 'next/server';
import { requireCoopUser } from '../../../../../../lib/coop/auth';
import { getRoomByCode, updateRoomOptimistic } from '../../../../../../lib/coop/db';
import { applyGameAction, buildClientRoomResponse } from '../../../../../../lib/coop/engines';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const user = await requireCoopUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { code } = await context.params;
    const payload = await req.json().catch(() => ({}));

    for (let attempt = 0; attempt < 4; attempt++) {
      const row = await getRoomByCode(code);
      if (!row) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }
      if (row.status !== 'playing' || !row.state_json.game) {
        return NextResponse.json(buildClientRoomResponse(row, user.id));
      }

      const player = row.state_json.players.find((p) => p.userId === user.id);
      if (!player) {
        return NextResponse.json({ error: 'Not in room' }, { status: 403 });
      }

      const { nextState, status, error } = applyGameAction(
        row.state_json.game,
        row.state_json.players,
        player,
        payload,
      );

      if (error) {
        return NextResponse.json({ error }, { status: 400 });
      }

      const nextJson = {
        ...row.state_json,
        game: nextState,
        finishedAt: status === 'won' || status === 'lost' ? Date.now() : row.state_json.finishedAt,
      };

      const updated = await updateRoomOptimistic({
        code: row.code,
        expectedVersion: row.version,
        status,
        stateJson: nextJson,
      });

      if (updated) {
        return NextResponse.json(buildClientRoomResponse(updated, user.id));
      }
    }

    return NextResponse.json({ error: 'Concurrent action, please retry' }, { status: 409 });
  } catch (error) {
    console.error('[POST /api/coop/rooms/[code]/action] Error:', error);
    return NextResponse.json({ error: 'Failed to process action' }, { status: 500 });
  }
}
