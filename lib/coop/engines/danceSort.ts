import type {
  CoopDifficulty,
  CoopPlayer,
  CoopRoomStatus,
  DanceSortAlgorithm,
  DanceSortState,
  DanceSortStep,
} from '../types';

function generateDistinctNumbers(count: number): number[] {
  const used = new Set<number>();
  const arr: number[] = [];
  while (arr.length < count) {
    const n = Math.floor(Math.random() * 85) + 10;
    if (!used.has(n)) {
      used.add(n);
      arr.push(n);
    }
  }
  // Ensure array isn't already sorted
  let sorted = true;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i - 1] > arr[i]) sorted = false;
  }
  if (sorted && arr.length >= 2) {
    const t = arr[0];
    arr[0] = arr[arr.length - 1];
    arr[arr.length - 1] = t;
  }
  return arr;
}

export function buildSortingSteps(
  initial: number[],
  algorithm: DanceSortAlgorithm,
  direction: 'asc' | 'desc' = 'asc',
): DanceSortStep[] {
  const arr = [...initial];
  const steps: DanceSortStep[] = [];
  const shouldOrderSwap = (a: number, b: number) => (direction === 'asc' ? a > b : a < b);

  if (algorithm === 'bubble') {
    for (let end = arr.length - 1; end > 0; end--) {
      let swappedInPass = false;
      for (let i = 0; i < end; i++) {
        const shouldSwap = shouldOrderSwap(arr[i], arr[i + 1]);
        if (shouldSwap) {
          const t = arr[i];
          arr[i] = arr[i + 1];
          arr[i + 1] = t;
          swappedInPass = true;
        }
        steps.push({ i, j: i + 1, shouldSwap, nextArray: [...arr] });
      }
      if (!swappedInPass) break;
    }
  } else if (algorithm === 'selection') {
    for (let i = 0; i < arr.length - 1; i++) {
      let best = i;
      for (let j = i + 1; j < arr.length; j++) {
        if (shouldOrderSwap(arr[best], arr[j])) {
          best = j;
        }
      }
      const shouldSwap = best !== i;
      if (shouldSwap) {
        const t = arr[i];
        arr[i] = arr[best];
        arr[best] = t;
        steps.push({ i, j: best, shouldSwap: true, nextArray: [...arr] });
      } else {
        steps.push({ i, j: i + 1, shouldSwap: false, nextArray: [...arr] });
      }
    }
  } else {
    // Insertion sort (adjacent shifts)
    for (let i = 1; i < arr.length; i++) {
      let j = i;
      while (j > 0) {
        const shouldSwap = shouldOrderSwap(arr[j - 1], arr[j]);
        if (shouldSwap) {
          const t = arr[j - 1];
          arr[j - 1] = arr[j];
          arr[j] = t;
          steps.push({ i: j - 1, j, shouldSwap: true, nextArray: [...arr] });
          j--;
        } else {
          steps.push({ i: j - 1, j, shouldSwap: false, nextArray: [...arr] });
          break;
        }
      }
    }
  }

  return steps;
}

export function initDanceSortGame(
  _players: CoopPlayer[],
  difficulty: CoopDifficulty,
  algorithm: DanceSortAlgorithm = 'bubble',
): DanceSortState {
  const count = difficulty === 'hard' ? 7 : difficulty === 'medium' ? 6 : 5;
  const initial = generateDistinctNumbers(count);
  const steps = buildSortingSteps(initial, algorithm, 'asc');

  return {
    kind: 'dance-sort',
    algorithm,
    array: initial,
    stepIndex: 0,
    steps,
    turnPlayerIndex: 0,
    stepsInTurn: 0,
    stepsPerTurn: 2,
    streak: 0,
    bestStreak: 0,
    mistakes: 0,
    moves: 0,
  };
}

export interface DanceSortActionPayload {
  type: 'decide' | 'ping';
  choice?: 'swap' | 'keep';
  index?: number;
}

export function applyDanceSortAction(
  state: DanceSortState,
  players: CoopPlayer[],
  player: CoopPlayer,
  payload: DanceSortActionPayload,
): { nextState: DanceSortState; status: CoopRoomStatus; error?: string } {
  const next: DanceSortState = structuredClone(state);

  if (payload.type === 'ping') {
    if (
      typeof payload.index !== 'number' ||
      payload.index < 0 ||
      payload.index >= next.array.length
    ) {
      return { nextState: state, status: 'playing', error: 'Invalid ping index' };
    }
    next.ping = { index: payload.index, fromName: player.name, at: Date.now() };
    return { nextState: next, status: 'playing' };
  }

  if (payload.type === 'decide') {
    const activePlayer = players[next.turnPlayerIndex % players.length];
    if (!activePlayer || activePlayer.userId !== player.userId) {
      return { nextState: state, status: 'playing', error: 'Not your turn' };
    }

    const currentStep = next.steps[next.stepIndex];
    if (!currentStep) {
      return { nextState: next, status: 'won' };
    }

    const expectedChoice = currentStep.shouldSwap ? 'swap' : 'keep';
    next.moves += 1;

    if (payload.choice === expectedChoice) {
      next.array = [...currentStep.nextArray];
      next.stepIndex += 1;
      next.streak += 1;
      if (next.streak > next.bestStreak) next.bestStreak = next.streak;
      next.stepsInTurn += 1;
      next.ping = undefined;

      if (next.stepsInTurn >= next.stepsPerTurn) {
        next.stepsInTurn = 0;
        next.turnPlayerIndex = (next.turnPlayerIndex + 1) % players.length;
      }

      next.lastFeedback = {
        type: 'ok',
        messageKey: currentStep.shouldSwap
          ? 'coop.feedback.dance_swap_ok'
          : 'coop.feedback.dance_keep_ok',
        actorName: player.name,
        at: Date.now(),
      };

      const isDone = next.stepIndex >= next.steps.length;
      return { nextState: next, status: isDone ? 'won' : 'playing' };
    } else {
      next.mistakes += 1;
      next.streak = 0;
      next.lastFeedback = {
        type: 'error',
        messageKey: 'coop.feedback.dance_wrong',
        actorName: player.name,
        at: Date.now(),
      };
      return { nextState: next, status: 'playing' };
    }
  }

  return { nextState: state, status: 'playing', error: 'Unknown action' };
}
