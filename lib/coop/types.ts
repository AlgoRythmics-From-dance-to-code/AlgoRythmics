export type CoopGameType = 'merge-sort' | 'dance-sort' | 'n-queens' | 'capsule';
export type CoopDifficulty = 'easy' | 'medium' | 'hard';
export type CoopRoomStatus = 'lobby' | 'playing' | 'won' | 'lost';
export type CapsuleRole = 'operator' | 'navigator';
export type DanceSortAlgorithm = 'bubble' | 'selection' | 'insertion';

export interface CoopPlayer {
  userId: string;
  name: string;
  imageUrl: string | null;
  ready: boolean;
  role?: CapsuleRole;
  color: string;
  joinedAt: number;
}

export interface CoopFeedback {
  type: 'ok' | 'error' | 'info';
  messageKey: string;
  actorName?: string;
  at: number;
}

// ============================================================================
// Game 1: Co-op Merge Sort ("Divide & Conquer")
// ============================================================================
export interface MergeSortSlice {
  playerId: string;
  playerName: string;
  color: string;
  values: number[];
  sorted: boolean;
  cursor: number;
}

export interface MergeSortState {
  kind: 'merge-sort';
  phase: 'divide' | 'merge';
  originalArray: number[];
  slices: MergeSortSlice[];
  merged: Array<{ value: number; fromPlayerId: string; color: string }>;
  mistakes: number;
  moves: number;
  lastFeedback?: CoopFeedback;
}

// ============================================================================
// Game 2: Co-op Dance Sort ("Shared Choreography")
// ============================================================================
export interface DanceSortStep {
  i: number;
  j: number;
  shouldSwap: boolean;
  nextArray: number[];
}

export interface DanceSortState {
  kind: 'dance-sort';
  algorithm: DanceSortAlgorithm;
  array: number[];
  stepIndex: number;
  steps: DanceSortStep[];
  turnPlayerIndex: number;
  stepsInTurn: number;
  stepsPerTurn: number;
  streak: number;
  bestStreak: number;
  mistakes: number;
  moves: number;
  ping?: { index: number; fromName: string; at: number };
  lastFeedback?: CoopFeedback;
}

// ============================================================================
// Game 3: Co-op N-Queens ("Shared Chessboard")
// ============================================================================
export interface NQueensState {
  kind: 'n-queens';
  boardSize: 4 | 6 | 8;
  rowOwners: string[];
  queens: Array<number | null>;
  moves: number;
  backtracks: number;
  lastFeedback?: CoopFeedback;
}

// ============================================================================
// Game 4: Algo-Capsule (Asymmetric Defusal - Operator & Navigator)
// ============================================================================
export interface CapsuleSortingModule {
  solved: boolean;
  colorBadge: 'blue' | 'red' | 'green';
  algorithm: 'bubble' | 'selection';
  direction: 'asc' | 'desc';
  array: number[];
  stepIndex: number;
  steps: DanceSortStep[];
}

export interface CapsuleBinarySearchModule {
  solved: boolean;
  cells: number[];
  revealed: Record<string, number>;
  target: number;
  targetIndex: number;
  scansLeft: number;
  maxScans: number;
}

export interface CapsuleWire {
  id: string;
  color: 'teal' | 'amber' | 'rose' | 'indigo';
  label: string;
  complexity: string;
  cut: boolean;
}

export interface CapsuleBigOModule {
  solved: boolean;
  wires: CapsuleWire[];
  targetComplexity: string;
  ruleKey: 'cut_exact' | 'cut_fastest' | 'cut_slowest';
}

export interface CapsuleBlindQueensModule {
  solved: boolean;
  boardSize: 4;
  blockedCells: Array<[number, number]>;
  queens: Array<number | null>;
}

export interface CapsuleState {
  kind: 'capsule';
  timeLimitSec: number;
  startedAt: number;
  strikes: number;
  maxStrikes: number;
  modules: {
    sorting: CapsuleSortingModule;
    binarySearch: CapsuleBinarySearchModule;
    bigOWires: CapsuleBigOModule;
    blindQueens?: CapsuleBlindQueensModule;
  };
  lastFeedback?: CoopFeedback;
}

export type CoopGameState = MergeSortState | DanceSortState | NQueensState | CapsuleState;

export interface CoopRoomStateJson {
  players: CoopPlayer[];
  options: {
    danceAlgorithm?: DanceSortAlgorithm;
  };
  startedAt?: number;
  finishedAt?: number;
  game: CoopGameState | null;
}

export interface CoopRoomRow {
  id: number;
  code: string;
  game_type: CoopGameType;
  difficulty: CoopDifficulty;
  status: CoopRoomStatus;
  version: number;
  host_user_id: string;
  state_json: CoopRoomStateJson;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

// ============================================================================
// Redacted client-safe views for Algo-Capsule
// ============================================================================
export interface OperatorCapsuleView {
  kind: 'capsule';
  role: 'operator';
  timeLimitSec: number;
  startedAt: number;
  strikes: number;
  maxStrikes: number;
  modules: {
    sorting: {
      solved: boolean;
      colorBadge: 'blue' | 'red' | 'green';
      array: number[];
      stepIndex: number;
      totalSteps: number;
      currentPair: [number, number] | null;
    };
    binarySearch: {
      solved: boolean;
      cellCount: number;
      revealed: Record<string, number>;
      scansLeft: number;
      maxScans: number;
      foundIndex: number | null;
    };
    bigOWires: {
      solved: boolean;
      wires: Array<{
        id: string;
        color: 'teal' | 'amber' | 'rose' | 'indigo';
        label: string;
        cut: boolean;
      }>;
    };
    blindQueens?: {
      solved: boolean;
      boardSize: 4;
      queens: Array<number | null>;
    };
  };
  lastFeedback?: CoopFeedback;
}

export interface NavigatorCapsuleView {
  kind: 'capsule';
  role: 'navigator';
  timeLimitSec: number;
  startedAt: number;
  strikes: number;
  maxStrikes: number;
  modules: {
    sorting: {
      solved: boolean;
      stepIndex: number;
      totalSteps: number;
    };
    binarySearch: {
      solved: boolean;
      target: number;
      scansLeft: number;
      maxScans: number;
    };
    bigOWires: {
      solved: boolean;
      targetComplexity: string;
      ruleKey: 'cut_exact' | 'cut_fastest' | 'cut_slowest';
    };
    blindQueens?: {
      solved: boolean;
      boardSize: 4;
      blockedCells: Array<[number, number]>;
    };
  };
  lastFeedback?: CoopFeedback;
}

export type ClientCoopGameView =
  | MergeSortState
  | (Omit<DanceSortState, 'steps'> & {
      totalSteps: number;
      currentPair: [number, number] | null;
    })
  | NQueensState
  | OperatorCapsuleView
  | NavigatorCapsuleView;

export interface ClientCoopRoomResponse {
  code: string;
  gameType: CoopGameType;
  difficulty: CoopDifficulty;
  status: CoopRoomStatus;
  version: number;
  hostUserId: string;
  myUserId: string;
  players: CoopPlayer[];
  options: {
    danceAlgorithm?: DanceSortAlgorithm;
  };
  startedAt?: number;
  finishedAt?: number;
  game: ClientCoopGameView | null;
}

export const PLAYER_COLORS = [
  '#269984', // Brand Teal
  '#f59e0b', // Amber
  '#6366f1', // Indigo
  '#ec4899', // Pink
  '#10b981', // Emerald
  '#0ea5e9', // Sky
] as const;

export const GAME_PLAYER_LIMITS: Record<CoopGameType, { min: number; max: number }> = {
  'merge-sort': { min: 2, max: 4 },
  'dance-sort': { min: 2, max: 6 },
  'n-queens': { min: 2, max: 4 },
  capsule: { min: 2, max: 2 },
};
