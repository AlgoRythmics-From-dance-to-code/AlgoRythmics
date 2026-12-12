import type { CoopDifficulty, CoopPlayer, CoopRoomStatus, NQueensState } from '../types';

export function hasQueenConflict(queens: Array<number | null>, row: number, col: number): boolean {
  for (let r = 0; r < queens.length; r++) {
    if (r === row) continue;
    const c = queens[r];
    if (c === null) continue;
    if (c === col || Math.abs(r - row) === Math.abs(c - col)) {
      return true;
    }
  }
  return false;
}

export function isNQueensSolved(queens: Array<number | null>): boolean {
  for (let r = 0; r < queens.length; r++) {
    const c = queens[r];
    if (c === null) return false;
    if (hasQueenConflict(queens, r, c)) return false;
  }
  return true;
}

export function initNQueensGame(
  players: CoopPlayer[],
  difficulty: CoopDifficulty,
): NQueensState {
  const boardSize: 4 | 6 | 8 = difficulty === 'hard' ? 8 : difficulty === 'medium' ? 6 : 4;
  const rowOwners: string[] = [];
  for (let r = 0; r < boardSize; r++) {
    rowOwners.push(players[r % players.length].userId);
  }

  return {
    kind: 'n-queens',
    boardSize,
    rowOwners,
    queens: Array.from({ length: boardSize }, () => null),
    moves: 0,
    backtracks: 0,
  };
}

export interface NQueensActionPayload {
  type: 'toggle_queen' | 'clear_my_rows';
  row?: number;
  col?: number;
}

export function applyNQueensAction(
  state: NQueensState,
  player: CoopPlayer,
  payload: NQueensActionPayload,
): { nextState: NQueensState; status: CoopRoomStatus; error?: string } {
  const next: NQueensState = structuredClone(state);

  if (payload.type === 'clear_my_rows') {
    let removed = 0;
    for (let r = 0; r < next.boardSize; r++) {
      if (next.rowOwners[r] === player.userId && next.queens[r] !== null) {
        next.queens[r] = null;
        removed += 1;
      }
    }
    if (removed > 0) {
      next.backtracks += removed;
      next.lastFeedback = {
        type: 'info',
        messageKey: 'coop.feedback.queens_backtrack',
        actorName: player.name,
        at: Date.now(),
      };
    }
    return { nextState: next, status: 'playing' };
  }

  if (payload.type === 'toggle_queen') {
    const { row, col } = payload;
    if (
      typeof row !== 'number' ||
      typeof col !== 'number' ||
      row < 0 ||
      row >= next.boardSize ||
      col < 0 ||
      col >= next.boardSize
    ) {
      return { nextState: state, status: 'playing', error: 'Invalid coordinates' };
    }

    if (next.rowOwners[row] !== player.userId) {
      return { nextState: state, status: 'playing', error: 'Not your row' };
    }

    next.moves += 1;
    if (next.queens[row] === col) {
      next.queens[row] = null;
      next.backtracks += 1;
      next.lastFeedback = {
        type: 'info',
        messageKey: 'coop.feedback.queens_removed',
        actorName: player.name,
        at: Date.now(),
      };
    } else {
      const hadQueen = next.queens[row] !== null;
      next.queens[row] = col;
      if (hadQueen) next.backtracks += 1;

      const conflict = hasQueenConflict(next.queens, row, col);
      next.lastFeedback = {
        type: conflict ? 'error' : 'ok',
        messageKey: conflict ? 'coop.feedback.queens_conflict' : 'coop.feedback.queens_placed',
        actorName: player.name,
        at: Date.now(),
      };
    }

    const solved = isNQueensSolved(next.queens);
    return { nextState: next, status: solved ? 'won' : 'playing' };
  }

  return { nextState: state, status: 'playing', error: 'Unknown action' };
}
