import { NextRequest, NextResponse } from 'next/server';
import { requireCoopUser } from '../../../../lib/coop/auth';
import { createRoom } from '../../../../lib/coop/db';
import { buildClientRoomResponse } from '../../../../lib/coop/engines';
import {
  PLAYER_COLORS,
  type CoopDifficulty,
  type CoopGameType,
  type CoopRoomStateJson,
  type DanceSortAlgorithm,
} from '../../../../lib/coop/types';

const VALID_GAME_TYPES: CoopGameType[] = ['merge-sort', 'dance-sort', 'n-queens', 'capsule'];
const VALID_DIFFICULTIES: CoopDifficulty[] = ['easy', 'medium', 'hard'];
const VALID_ALGORITHMS: DanceSortAlgorithm[] = ['bubble', 'selection', 'insertion'];

export async function POST(req: NextRequest) {
  try {
    const user = await requireCoopUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      gameType?: string;
      difficulty?: string;
      danceAlgorithm?: string;
    };

    const gameType: CoopGameType = VALID_GAME_TYPES.includes(body.gameType as CoopGameType)
      ? (body.gameType as CoopGameType)
      : 'capsule';
    const difficulty: CoopDifficulty = VALID_DIFFICULTIES.includes(
      body.difficulty as CoopDifficulty,
    )
      ? (body.difficulty as CoopDifficulty)
      : 'easy';
    const danceAlgorithm: DanceSortAlgorithm = VALID_ALGORITHMS.includes(
      body.danceAlgorithm as DanceSortAlgorithm,
    )
      ? (body.danceAlgorithm as DanceSortAlgorithm)
      : 'bubble';

    const stateJson: CoopRoomStateJson = {
      players: [
        {
          userId: user.id,
          name: user.name,
          imageUrl: user.imageUrl,
          ready: true,
          role: gameType === 'capsule' ? 'operator' : undefined,
          color: PLAYER_COLORS[0],
          joinedAt: Date.now(),
        },
      ],
      options: {
        danceAlgorithm,
      },
      game: null,
    };

    const row = await createRoom({
      gameType,
      difficulty,
      hostUserId: user.id,
      stateJson,
    });

    return NextResponse.json(buildClientRoomResponse(row, user.id), { status: 201 });
  } catch (error) {
    console.error('[POST /api/coop/rooms] Error:', error);
    return NextResponse.json({ error: 'Failed to create room' }, { status: 500 });
  }
}
