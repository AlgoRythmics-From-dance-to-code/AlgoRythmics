import type {
  ClientCoopGameView,
  ClientCoopRoomResponse,
  CoopDifficulty,
  CoopGameState,
  CoopGameType,
  CoopPlayer,
  CoopRoomRow,
  CoopRoomStatus,
  DanceSortAlgorithm,
} from '../types';
import { applyMergeSortAction, initMergeSortGame, MergeSortActionPayload } from './mergeSort';
import { applyDanceSortAction, initDanceSortGame, DanceSortActionPayload } from './danceSort';
import { applyNQueensAction, initNQueensGame, NQueensActionPayload } from './nQueens';
import {
  applyCapsuleAction,
  initCapsuleGame,
  isCapsuleTimedOut,
  redactCapsuleForRole,
  CapsuleActionPayload,
} from './capsule';

export function initGameState(
  gameType: CoopGameType,
  players: CoopPlayer[],
  difficulty: CoopDifficulty,
  options?: { danceAlgorithm?: DanceSortAlgorithm },
): CoopGameState {
  switch (gameType) {
    case 'merge-sort':
      return initMergeSortGame(players, difficulty);
    case 'dance-sort':
      return initDanceSortGame(players, difficulty, options?.danceAlgorithm || 'bubble');
    case 'n-queens':
      return initNQueensGame(players, difficulty);
    case 'capsule':
      return initCapsuleGame(difficulty);
  }
}

export function applyGameAction(
  game: CoopGameState,
  players: CoopPlayer[],
  player: CoopPlayer,
  payload: unknown,
): { nextState: CoopGameState; status: CoopRoomStatus; error?: string } {
  switch (game.kind) {
    case 'merge-sort':
      return applyMergeSortAction(game, player, payload as MergeSortActionPayload);
    case 'dance-sort':
      return applyDanceSortAction(game, players, player, payload as DanceSortActionPayload);
    case 'n-queens':
      return applyNQueensAction(game, player, payload as NQueensActionPayload);
    case 'capsule':
      return applyCapsuleAction(game, player, payload as CapsuleActionPayload);
  }
}

export function buildClientRoomResponse(
  row: CoopRoomRow,
  viewerUserId: string,
): ClientCoopRoomResponse {
  const { players, options, startedAt, finishedAt, game } = row.state_json;
  let status: CoopRoomStatus = row.status;

  let clientGame: ClientCoopGameView | null = null;
  if (game) {
    if (game.kind === 'capsule') {
      if (status === 'playing' && isCapsuleTimedOut(game)) {
        status = 'lost';
      }
      const viewer = players.find((p) => p.userId === viewerUserId);
      const role = viewer?.role || 'navigator';
      clientGame = redactCapsuleForRole(game, role);
    } else if (game.kind === 'dance-sort') {
      const { steps, ...rest } = game;
      const step = steps[game.stepIndex];
      clientGame = {
        ...rest,
        totalSteps: steps.length,
        currentPair: step ? [step.i, step.j] : null,
      };
    } else {
      clientGame = game;
    }
  }

  return {
    code: row.code,
    gameType: row.game_type,
    difficulty: row.difficulty,
    status,
    version: row.version,
    hostUserId: row.host_user_id,
    myUserId: viewerUserId,
    players,
    options: options || {},
    startedAt,
    finishedAt,
    game: clientGame,
  };
}
