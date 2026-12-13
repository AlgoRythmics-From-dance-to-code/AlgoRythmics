import type {
  CoopDifficulty,
  CoopPlayer,
  CoopRoomStatus,
  MergeSortSlice,
  MergeSortState,
} from '../types';

function isSortedAsc(arr: number[]): boolean {
  for (let i = 1; i < arr.length; i++) {
    if (arr[i - 1] > arr[i]) return false;
  }
  return true;
}

function generateUnsortedSlice(size: number, used: Set<number>): number[] {
  const arr: number[] = [];
  while (arr.length < size) {
    const n = Math.floor(Math.random() * 90) + 10;
    if (!used.has(n)) {
      used.add(n);
      arr.push(n);
    }
  }
  // Ensure slice is NOT already sorted so every player has real work to do
  if (isSortedAsc(arr) && arr.length >= 2) {
    const tmp = arr[0];
    arr[0] = arr[arr.length - 1];
    arr[arr.length - 1] = tmp;
  }
  return arr;
}

export function initMergeSortGame(
  players: CoopPlayer[],
  difficulty: CoopDifficulty,
): MergeSortState {
  const sliceSize = difficulty === 'hard' ? 5 : difficulty === 'medium' ? 4 : 3;
  const used = new Set<number>();
  const slices: MergeSortSlice[] = players.map((p) => {
    const values = generateUnsortedSlice(sliceSize, used);
    return {
      playerId: p.userId,
      playerName: p.name,
      color: p.color,
      values,
      sorted: false,
      cursor: 0,
    };
  });

  const originalArray = slices.flatMap((s) => s.values);

  return {
    kind: 'merge-sort',
    phase: 'divide',
    originalArray,
    slices,
    merged: [],
    mistakes: 0,
    moves: 0,
  };
}

export interface MergeSortActionPayload {
  type: 'swap_slice' | 'push_merge';
  indexA?: number;
  indexB?: number;
}

export function applyMergeSortAction(
  state: MergeSortState,
  player: CoopPlayer,
  payload: MergeSortActionPayload,
): { nextState: MergeSortState; status: CoopRoomStatus; error?: string } {
  const next: MergeSortState = structuredClone(state);
  const mySlice = next.slices.find((s) => s.playerId === player.userId);
  if (!mySlice) {
    return { nextState: state, status: 'playing', error: 'Player not in room' };
  }

  if (payload.type === 'swap_slice') {
    if (next.phase !== 'divide') {
      return { nextState: state, status: 'playing', error: 'Not in divide phase' };
    }
    if (mySlice.sorted) {
      return { nextState: state, status: 'playing', error: 'Slice already sorted' };
    }
    const { indexA, indexB } = payload;
    if (
      typeof indexA !== 'number' ||
      typeof indexB !== 'number' ||
      indexA < 0 ||
      indexB < 0 ||
      indexA >= mySlice.values.length ||
      indexB >= mySlice.values.length ||
      indexA === indexB
    ) {
      return { nextState: state, status: 'playing', error: 'Invalid indices' };
    }

    const tmp = mySlice.values[indexA];
    mySlice.values[indexA] = mySlice.values[indexB];
    mySlice.values[indexB] = tmp;
    next.moves += 1;

    if (isSortedAsc(mySlice.values)) {
      mySlice.sorted = true;
      next.lastFeedback = {
        type: 'ok',
        messageKey: 'coop.feedback.slice_sorted',
        actorName: player.name,
        at: Date.now(),
      };
    }

    // Transition to merge phase once ALL players sorted their slice
    if (next.slices.every((s) => s.sorted)) {
      next.phase = 'merge';
      next.lastFeedback = {
        type: 'info',
        messageKey: 'coop.feedback.merge_phase_started',
        actorName: player.name,
        at: Date.now(),
      };
    }

    return { nextState: next, status: 'playing' };
  }

  if (payload.type === 'push_merge') {
    if (next.phase !== 'merge') {
      return { nextState: state, status: 'playing', error: 'Not in merge phase' };
    }
    if (mySlice.cursor >= mySlice.values.length) {
      return { nextState: state, status: 'playing', error: 'Your slice is already merged' };
    }

    const myHead = mySlice.values[mySlice.cursor];
    // Find the true global minimum among all remaining slice heads
    let globalMin = Infinity;
    for (const s of next.slices) {
      if (s.cursor < s.values.length && s.values[s.cursor] < globalMin) {
        globalMin = s.values[s.cursor];
      }
    }

    next.moves += 1;
    if (myHead === globalMin) {
      next.merged.push({
        value: myHead,
        fromPlayerId: player.userId,
        color: mySlice.color,
      });
      mySlice.cursor += 1;
      next.lastFeedback = {
        type: 'ok',
        messageKey: 'coop.feedback.merge_good',
        actorName: player.name,
        at: Date.now(),
      };

      const allMerged = next.slices.every((s) => s.cursor >= s.values.length);
      return { nextState: next, status: allMerged ? 'won' : 'playing' };
    } else {
      next.mistakes += 1;
      next.lastFeedback = {
        type: 'error',
        messageKey: 'coop.feedback.merge_not_smallest',
        actorName: player.name,
        at: Date.now(),
      };
      return { nextState: next, status: 'playing' };
    }
  }

  return { nextState: state, status: 'playing', error: 'Unknown action' };
}
