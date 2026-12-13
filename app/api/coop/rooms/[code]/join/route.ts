import { NextRequest, NextResponse } from 'next/server';
import { requireCoopUser } from '../../../../../../lib/coop/auth';
import { getRoomByCode, updateRoomOptimistic } from '../../../../../../lib/coop/db';
import { buildClientRoomResponse } from '../../../../../../lib/coop/engines';
import {
  GAME_PLAYER_LIMITS,
  PLAYER_COLORS,
  type CapsuleRole,
  type CoopDifficulty,
  type DanceSortAlgorithm,
} from '../../../../../../lib/coop/types';

export async function POST(req: NextRequest, context: { params: Promise<{ code: string }> }) {
  try {
    const user = await requireCoopUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { code } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      action?: 'join' | 'leave' | 'toggle_ready' | 'set_role' | 'update_options';
      role?: CapsuleRole;
      difficulty?: CoopDifficulty;
      danceAlgorithm?: DanceSortAlgorithm;
    };
    const action = body.action || 'join';

    for (let attempt = 0; attempt < 3; attempt++) {
      const row = await getRoomByCode(code);
      if (!row) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }

      const nextJson = structuredClone(row.state_json);
      const players = nextJson.players;
      const existingIdx = players.findIndex((p) => p.userId === user.id);
      let nextDifficulty: CoopDifficulty | undefined;

      if (action === 'join') {
        if (existingIdx !== -1) {
          // Already in room -> just return current room
          return NextResponse.json(buildClientRoomResponse(row, user.id));
        }
        if (row.status !== 'lobby') {
          return NextResponse.json({ error: 'Game already in progress' }, { status: 409 });
        }
        const limit = GAME_PLAYER_LIMITS[row.game_type];
        if (players.length >= limit.max) {
          return NextResponse.json({ error: 'Room is full' }, { status: 409 });
        }

        const usedColors = new Set(players.map((p) => p.color));
        const color =
          PLAYER_COLORS.find((c) => !usedColors.has(c)) ||
          PLAYER_COLORS[players.length % PLAYER_COLORS.length];

        let role: CapsuleRole | undefined;
        if (row.game_type === 'capsule') {
          const hasOperator = players.some((p) => p.role === 'operator');
          role = hasOperator ? 'navigator' : 'operator';
        }

        players.push({
          userId: user.id,
          name: user.name,
          imageUrl: user.imageUrl,
          ready: true,
          role,
          color,
          joinedAt: Date.now(),
        });
      } else if (action === 'leave') {
        if (existingIdx === -1) {
          return NextResponse.json(buildClientRoomResponse(row, user.id));
        }
        players.splice(existingIdx, 1);
      } else if (action === 'toggle_ready') {
        if (existingIdx === -1) {
          return NextResponse.json({ error: 'Not in room' }, { status: 403 });
        }
        players[existingIdx].ready = !players[existingIdx].ready;
      } else if (action === 'set_role') {
        if (existingIdx === -1 || row.game_type !== 'capsule' || row.status !== 'lobby') {
          return NextResponse.json({ error: 'Cannot change role now' }, { status: 400 });
        }
        const desiredRole: CapsuleRole = body.role === 'navigator' ? 'navigator' : 'operator';
        const otherRole: CapsuleRole = desiredRole === 'operator' ? 'navigator' : 'operator';
        players[existingIdx].role = desiredRole;
        // Automatically swap the other player to the complementary role
        for (let i = 0; i < players.length; i++) {
          if (i !== existingIdx) {
            players[i].role = otherRole;
          }
        }
      } else if (action === 'update_options') {
        if (row.host_user_id !== user.id || row.status !== 'lobby') {
          return NextResponse.json(
            { error: 'Only host can change options in lobby' },
            { status: 403 },
          );
        }
        if (body.difficulty && ['easy', 'medium', 'hard'].includes(body.difficulty)) {
          nextDifficulty = body.difficulty;
        }
        if (
          body.danceAlgorithm &&
          ['bubble', 'selection', 'insertion'].includes(body.danceAlgorithm)
        ) {
          nextJson.options = { ...nextJson.options, danceAlgorithm: body.danceAlgorithm };
        }
      }

      const updated = await updateRoomOptimistic({
        code: row.code,
        expectedVersion: row.version,
        difficulty: nextDifficulty,
        stateJson: nextJson,
      });

      if (updated) {
        return NextResponse.json(buildClientRoomResponse(updated, user.id));
      }
    }

    return NextResponse.json({ error: 'Concurrent update, please retry' }, { status: 409 });
  } catch (error) {
    console.error('[POST /api/coop/rooms/[code]/join] Error:', error);
    return NextResponse.json({ error: 'Failed to update room membership' }, { status: 500 });
  }
}
