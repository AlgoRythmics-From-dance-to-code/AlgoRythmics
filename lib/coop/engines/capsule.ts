import type {
  CapsuleBigOModule,
  CapsuleBinarySearchModule,
  CapsuleBlindQueensModule,
  CapsuleRole,
  CapsuleSortingModule,
  CapsuleState,
  CapsuleWire,
  CoopDifficulty,
  CoopPlayer,
  CoopRoomStatus,
  NavigatorCapsuleView,
  OperatorCapsuleView,
} from '../types';
import { buildSortingSteps } from './danceSort';
import { hasQueenConflict, isNQueensSolved } from './nQueens';

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createSortingModule(difficulty: CoopDifficulty): CapsuleSortingModule {
  const count = difficulty === 'easy' ? 4 : 5;
  const used = new Set<number>();
  const array: number[] = [];
  while (array.length < count) {
    const n = Math.floor(Math.random() * 80) + 10;
    if (!used.has(n)) {
      used.add(n);
      array.push(n);
    }
  }

  const badges: Array<'blue' | 'red' | 'green'> = ['blue', 'red', 'green'];
  const colorBadge = badges[Math.floor(Math.random() * badges.length)];

  // Rules documented in Navigator's Manual:
  // - blue: Bubble Sort ascending
  // - red: Bubble Sort descending if first element is even, else ascending
  // - green: Selection Sort ascending
  let algorithm: 'bubble' | 'selection' = 'bubble';
  let direction: 'asc' | 'desc' = 'asc';
  if (colorBadge === 'red') {
    algorithm = 'bubble';
    direction = array[0] % 2 === 0 ? 'desc' : 'asc';
  } else if (colorBadge === 'green') {
    algorithm = 'selection';
    direction = 'asc';
  }

  // Ensure at least 2 swaps exist so the puzzle is meaningful
  let steps = buildSortingSteps(array, algorithm, direction);
  if (!steps.some((s) => s.shouldSwap)) {
    array.reverse();
    if (colorBadge === 'red') {
      direction = array[0] % 2 === 0 ? 'desc' : 'asc';
    }
    steps = buildSortingSteps(array, algorithm, direction);
  }

  return {
    solved: false,
    colorBadge,
    algorithm,
    direction,
    array,
    stepIndex: 0,
    steps,
  };
}

function createBinarySearchModule(): CapsuleBinarySearchModule {
  const used = new Set<number>();
  while (used.size < 16) {
    used.add(Math.floor(Math.random() * 89) + 10);
  }
  const cells = Array.from(used).sort((a, b) => a - b);
  const targetIndex = Math.floor(Math.random() * 16);

  return {
    solved: false,
    cells,
    revealed: {},
    target: cells[targetIndex],
    targetIndex,
    scansLeft: 5,
    maxScans: 5,
  };
}

const BIG_O_POOL: Array<{ label: string; complexity: string; rank: number }> = [
  { label: 'Binary Search', complexity: 'O(log n)', rank: 1 },
  { label: 'Linear Search', complexity: 'O(n)', rank: 2 },
  { label: 'Merge Sort', complexity: 'O(n log n)', rank: 3 },
  { label: 'Bubble Sort', complexity: 'O(n²)', rank: 4 },
  { label: 'N-Queens', complexity: 'O(n!)', rank: 5 },
];

function createBigOModule(): CapsuleBigOModule {
  const chosen = shuffle(BIG_O_POOL).slice(0, 4);
  const colors: Array<'teal' | 'amber' | 'rose' | 'indigo'> = ['teal', 'amber', 'rose', 'indigo'];
  const wires: CapsuleWire[] = chosen.map((item, idx) => ({
    id: `w${idx}`,
    color: colors[idx],
    label: item.label,
    complexity: item.complexity,
    cut: false,
  }));

  const ruleOptions: Array<'cut_exact' | 'cut_fastest' | 'cut_slowest'> = [
    'cut_exact',
    'cut_fastest',
    'cut_slowest',
  ];
  const ruleKey = ruleOptions[Math.floor(Math.random() * ruleOptions.length)];

  let targetComplexity: string;
  if (ruleKey === 'cut_fastest') {
    const fastest = chosen.reduce((a, b) => (a.rank < b.rank ? a : b));
    targetComplexity = fastest.complexity;
  } else if (ruleKey === 'cut_slowest') {
    const slowest = chosen.reduce((a, b) => (a.rank > b.rank ? a : b));
    targetComplexity = slowest.complexity;
  } else {
    const pick = chosen[Math.floor(Math.random() * chosen.length)];
    targetComplexity = pick.complexity;
  }

  return {
    solved: false,
    wires,
    targetComplexity,
    ruleKey,
  };
}

function createBlindQueensModule(): CapsuleBlindQueensModule {
  // 4x4 has exactly 2 valid solutions: [1, 3, 0, 2] and [2, 0, 3, 1]
  const pickFirst = Math.random() < 0.5;
  const solution = pickFirst ? [1, 3, 0, 2] : [2, 0, 3, 1];
  const otherSolution = pickFirst ? [2, 0, 3, 1] : [1, 3, 0, 2];

  // Block 1 cell from the other solution + 2 other non-solution cells
  const blockedCells: Array<[number, number]> = [[0, otherSolution[0]]];
  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (solution[r] === c) continue;
      if (r === 0 && c === otherSolution[0]) continue;
      candidates.push([r, c]);
    }
  }
  const extra = shuffle(candidates).slice(0, 2);
  blockedCells.push(...extra);

  return {
    solved: false,
    boardSize: 4,
    blockedCells,
    queens: [null, null, null, null],
  };
}

export function initCapsuleGame(difficulty: CoopDifficulty): CapsuleState {
  const timeLimitSec = difficulty === 'hard' ? 300 : difficulty === 'medium' ? 300 : 270;
  return {
    kind: 'capsule',
    timeLimitSec,
    startedAt: Date.now(),
    strikes: 0,
    maxStrikes: 3,
    modules: {
      sorting: createSortingModule(difficulty),
      binarySearch: createBinarySearchModule(),
      bigOWires: createBigOModule(),
      blindQueens: difficulty === 'easy' ? undefined : createBlindQueensModule(),
    },
  };
}

function checkAllModulesSolved(state: CapsuleState): boolean {
  const m = state.modules;
  return (
    m.sorting.solved &&
    m.binarySearch.solved &&
    m.bigOWires.solved &&
    (!m.blindQueens || m.blindQueens.solved)
  );
}

export function isCapsuleTimedOut(state: CapsuleState): boolean {
  return Date.now() - state.startedAt >= state.timeLimitSec * 1000;
}

export interface CapsuleActionPayload {
  type: 'sorting_decide' | 'binary_scan' | 'cut_wire' | 'queens_toggle';
  choice?: 'swap' | 'keep';
  cellIndex?: number;
  wireId?: string;
  row?: number;
  col?: number;
}

export function applyCapsuleAction(
  state: CapsuleState,
  player: CoopPlayer,
  payload: CapsuleActionPayload,
): { nextState: CapsuleState; status: CoopRoomStatus; error?: string } {
  if (player.role !== 'operator') {
    return {
      nextState: state,
      status: 'playing',
      error: 'Only the Operator can interact with modules',
    };
  }

  if (isCapsuleTimedOut(state)) {
    return { nextState: state, status: 'lost' };
  }

  const next: CapsuleState = structuredClone(state);
  const recordStrike = (messageKey: string) => {
    next.strikes += 1;
    next.lastFeedback = { type: 'error', messageKey, actorName: player.name, at: Date.now() };
  };

  if (payload.type === 'sorting_decide') {
    const mod = next.modules.sorting;
    if (mod.solved) return { nextState: next, status: 'playing' };
    const step = mod.steps[mod.stepIndex];
    if (!step) {
      mod.solved = true;
    } else {
      const expected = step.shouldSwap ? 'swap' : 'keep';
      if (payload.choice === expected) {
        mod.array = [...step.nextArray];
        mod.stepIndex += 1;
        if (mod.stepIndex >= mod.steps.length) {
          mod.solved = true;
          next.lastFeedback = {
            type: 'ok',
            messageKey: 'coop.feedback.capsule_module_solved',
            actorName: player.name,
            at: Date.now(),
          };
        } else {
          next.lastFeedback = {
            type: 'ok',
            messageKey: 'coop.feedback.capsule_step_ok',
            actorName: player.name,
            at: Date.now(),
          };
        }
      } else {
        recordStrike('coop.feedback.capsule_strike_sort');
      }
    }
  } else if (payload.type === 'binary_scan') {
    const mod = next.modules.binarySearch;
    if (mod.solved) return { nextState: next, status: 'playing' };
    const idx = payload.cellIndex;
    if (typeof idx !== 'number' || idx < 0 || idx >= mod.cells.length) {
      return { nextState: state, status: 'playing', error: 'Invalid cell index' };
    }
    if (String(idx) in mod.revealed) {
      return { nextState: state, status: 'playing', error: 'Cell already scanned' };
    }

    mod.revealed[String(idx)] = mod.cells[idx];
    mod.scansLeft = Math.max(0, mod.scansLeft - 1);

    if (idx === mod.targetIndex) {
      mod.solved = true;
      next.lastFeedback = {
        type: 'ok',
        messageKey: 'coop.feedback.capsule_module_solved',
        actorName: player.name,
        at: Date.now(),
      };
    } else if (mod.scansLeft === 0) {
      recordStrike('coop.feedback.capsule_strike_binary');
      // Reset radar with fresh cells so team can still win if strikes remain
      if (next.strikes < next.maxStrikes) {
        next.modules.binarySearch = createBinarySearchModule();
      }
    } else {
      next.lastFeedback = {
        type: 'info',
        messageKey: 'coop.feedback.capsule_scanned',
        actorName: player.name,
        at: Date.now(),
      };
    }
  } else if (payload.type === 'cut_wire') {
    const mod = next.modules.bigOWires;
    if (mod.solved) return { nextState: next, status: 'playing' };
    const wire = mod.wires.find((w) => w.id === payload.wireId);
    if (!wire || wire.cut) {
      return { nextState: state, status: 'playing', error: 'Invalid wire' };
    }
    wire.cut = true;
    if (wire.complexity === mod.targetComplexity) {
      mod.solved = true;
      next.lastFeedback = {
        type: 'ok',
        messageKey: 'coop.feedback.capsule_module_solved',
        actorName: player.name,
        at: Date.now(),
      };
    } else {
      recordStrike('coop.feedback.capsule_strike_wire');
    }
  } else if (payload.type === 'queens_toggle') {
    const mod = next.modules.blindQueens;
    if (!mod || mod.solved) return { nextState: next, status: 'playing' };
    const { row, col } = payload;
    if (
      typeof row !== 'number' ||
      typeof col !== 'number' ||
      row < 0 ||
      row >= mod.boardSize ||
      col < 0 ||
      col >= mod.boardSize
    ) {
      return { nextState: state, status: 'playing', error: 'Invalid coordinates' };
    }

    if (mod.queens[row] === col) {
      mod.queens[row] = null;
    } else {
      const isBlocked = mod.blockedCells.some(([br, bc]) => br === row && bc === col);
      if (isBlocked) {
        recordStrike('coop.feedback.capsule_strike_blocked_cell');
      } else {
        mod.queens[row] = col;
        const conflict = hasQueenConflict(mod.queens, row, col);
        if (!conflict && isNQueensSolved(mod.queens)) {
          mod.solved = true;
          next.lastFeedback = {
            type: 'ok',
            messageKey: 'coop.feedback.capsule_module_solved',
            actorName: player.name,
            at: Date.now(),
          };
        } else {
          next.lastFeedback = {
            type: conflict ? 'error' : 'ok',
            messageKey: conflict ? 'coop.feedback.queens_conflict' : 'coop.feedback.queens_placed',
            actorName: player.name,
            at: Date.now(),
          };
        }
      }
    }
  } else {
    return { nextState: state, status: 'playing', error: 'Unknown capsule action' };
  }

  if (next.strikes >= next.maxStrikes) {
    return { nextState: next, status: 'lost' };
  }
  if (checkAllModulesSolved(next)) {
    return { nextState: next, status: 'won' };
  }
  return { nextState: next, status: 'playing' };
}

/**
 * Strictly redacts secret fields per role so neither player's browser
 * ever receives the other player's hidden information.
 */
export function redactCapsuleForRole(
  state: CapsuleState,
  role: CapsuleRole,
): OperatorCapsuleView | NavigatorCapsuleView {
  if (role === 'operator') {
    const s = state.modules.sorting;
    const step = s.steps[s.stepIndex];
    const b = state.modules.binarySearch;
    const w = state.modules.bigOWires;
    const q = state.modules.blindQueens;

    return {
      kind: 'capsule',
      role: 'operator',
      timeLimitSec: state.timeLimitSec,
      startedAt: state.startedAt,
      strikes: state.strikes,
      maxStrikes: state.maxStrikes,
      modules: {
        sorting: {
          solved: s.solved,
          colorBadge: s.colorBadge,
          array: s.array,
          stepIndex: s.stepIndex,
          totalSteps: s.steps.length,
          currentPair: step ? [step.i, step.j] : null,
        },
        binarySearch: {
          solved: b.solved,
          cellCount: b.cells.length,
          revealed: b.revealed,
          scansLeft: b.scansLeft,
          maxScans: b.maxScans,
          foundIndex: b.solved ? b.targetIndex : null,
        },
        bigOWires: {
          solved: w.solved,
          wires: w.wires.map(({ id, color, label, cut }) => ({ id, color, label, cut })),
        },
        blindQueens: q
          ? {
              solved: q.solved,
              boardSize: q.boardSize,
              queens: q.queens,
            }
          : undefined,
      },
      lastFeedback: state.lastFeedback,
    };
  }

  // Navigator view — sees manuals, target number, Big-O rule, and blocked queen coordinates,
  // but NEVER sees the Operator's array, opened radar cells, wire labels, or placed queens.
  return {
    kind: 'capsule',
    role: 'navigator',
    timeLimitSec: state.timeLimitSec,
    startedAt: state.startedAt,
    strikes: state.strikes,
    maxStrikes: state.maxStrikes,
    modules: {
      sorting: {
        solved: state.modules.sorting.solved,
        stepIndex: state.modules.sorting.stepIndex,
        totalSteps: state.modules.sorting.steps.length,
      },
      binarySearch: {
        solved: state.modules.binarySearch.solved,
        target: state.modules.binarySearch.target,
        scansLeft: state.modules.binarySearch.scansLeft,
        maxScans: state.modules.binarySearch.maxScans,
      },
      bigOWires: {
        solved: state.modules.bigOWires.solved,
        targetComplexity: state.modules.bigOWires.targetComplexity,
        ruleKey: state.modules.bigOWires.ruleKey,
      },
      blindQueens: state.modules.blindQueens
        ? {
            solved: state.modules.blindQueens.solved,
            boardSize: state.modules.blindQueens.boardSize,
            blockedCells: state.modules.blindQueens.blockedCells,
          }
        : undefined,
    },
    lastFeedback: state.lastFeedback,
  };
}
