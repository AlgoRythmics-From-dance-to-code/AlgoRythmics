import { NextRequest, NextResponse } from 'next/server';
import { requireCoopUser } from '../../../../../../lib/coop/auth';
import { getRoomByCode, updateRoomOptimistic } from '../../../../../../lib/coop/db';
import { buildClientRoomResponse, initGameState } from '../../../../../../lib/coop/engines';
import { GAME_PLAYER_LIMITS } from '../../../../../../lib/coop/types';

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
    const body = (await req.json().catch(() => ({}))) as {
      swapRoles?: boolean;
      backToLobby?: boolean;
    };

    for (let attempt = 0; attempt < 3; attempt++) {
      const row = await getRoomByCode(code);
      if (!row) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }

      const isPlayer = row.state_json.players.some((p) => p.userId === user.id);
      if (!isPlayer) {
        return NextResponse.json({ error: 'Not in room' }, { status: 403 });
      }

      // Only host can start from lobby; any player can trigger rematch / swap after game ends
      if (row.status === 'lobby' && row.host_user_id !== user.id) {
        return NextResponse.json({ error: 'Only host can start the game' }, { status: 403 });
      }

      const nextJson = structuredClone(row.state_json);

      if (body.backToLobby) {
        nextJson.game = null;
        nextJson.startedAt = undefined;
        nextJson.finishedAt = undefined;
        const updated = await updateRoomOptimistic({
          code: row.code,
          expectedVersion: row.version,
          status: 'lobby',
          stateJson: nextJson,
        });
        if (updated) {
          return NextResponse.json(buildClientRoomResponse(updated, user.id));
        }
        continue;
      }

      const limits = GAME_PLAYER_LIMITS[row.game_type];
      if (nextJson.players.length < limits.min) {
        return NextResponse.json(
          { error: `Need at least ${limits.min} players to start` },
          { status: 400 },
        );
      }

      // Ensure capsule roles are properly assigned (and optionally swapped on rematch)
      if (row.game_type === 'capsule' && nextJson.players.length === 2) {
        if (body.swapRoles) {
          for (const p of nextJson.players) {
            p.role = p.role === 'operator' ? 'navigator' : 'operator';
          }
        }
        const hasOp = nextJson.players.some((p) => p.role === 'operator');
        const hasNav = nextJson.players.some((p) => p.role === 'navigator');
        if (!hasOp || !hasNav) {
          nextJson.players[0].role = 'operator';
          nextJson.players[1].role = 'navigator';
        }
      }

      nextJson.game = initGameState(
        row.game_type,
        nextJson.players,
        row.difficulty,
        nextJson.options,
      );
      nextJson.startedAt = Date.now();
      nextJson.finishedAt = undefined;

      const updated = await updateRoomOptimistic({
        code: row.code,
        expectedVersion: row.version,
        status: 'playing',
        stateJson: nextJson,
      });

      if (updated) {
        return NextResponse.json(buildClientRoomResponse(updated, user.id));
      }
    }

    return NextResponse.json({ error: 'Concurrent update, please retry' }, { status: 409 });
  } catch (error) {
    console.error('[POST /api/coop/rooms/[code]/start] Error:', error);
    return NextResponse.json({ error: 'Failed to start game' }, { status: 500 });
  }
}
