import { ALGORITHMS, VIDEOS } from '../constants';
import type { AlgorithmProgress } from '../../payload-types';

export const VALID_ALGORITHM_IDS = new Set<string>(ALGORITHMS.map((a) => a.id));
export const VIDEO_ALGORITHM_IDS = new Set<string>(VIDEOS.map((v) => v.id));

const SCORE_FIELDS = new Set(['controlBestScore', 'aliveBestScore']);

const NON_NEG_NUMBER_FIELDS = new Set([
  'videoWatchTimeMs',
  'animationTotalTimeMs',
  'animationPlayCount',
  'controlBestScore',
  'controlMistakes',
  'controlHintsUsed',
  'controlAttempts',
  'controlBestTimeMs',
  'controlTotalTimeMs',
  'createAttempts',
  'createBlanksCorrectFirst',
  'createBlanksTotal',
  'createMistakes',
  'createTotalTimeMs',
  'aliveBestScore',
  'aliveCodeSubmissions',
  'aliveTotalTimeMs',
]);

const BOOLEAN_FIELDS = new Set([
  'videoWatched',
  'animationCompleted',
  'controlCompleted',
  'createCompleted',
  'createHelpUsed',
  'aliveCompleted',
  'aliveHelpUsed',
]);

const DATE_FIELDS = new Set([
  'videoCompletedAt',
  'animationCompletedAt',
  'controlCompletedAt',
  'createCompletedAt',
  'aliveCompletedAt',
  'firstStartedAt',
]);

export interface TabResetFlags {
  isVideoReset: boolean;
  isAnimReset: boolean;
  isControlReset: boolean;
  isCreateReset: boolean;
  isAliveReset: boolean;
}

/**
 * Sanitizes incoming algorithm progress fields, dropping unknown or system keys
 * and ensuring numeric fields are finite non-negative numbers.
 */
export function sanitizeAlgorithmProgressUpdates(raw: Record<string, unknown>): {
  updates: Record<string, unknown>;
  resetFlags: TabResetFlags;
} {
  const allowResetAll = raw._allowReset === true;
  const updates: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (BOOLEAN_FIELDS.has(key)) {
      if (typeof value === 'boolean') updates[key] = value;
      continue;
    }
    if (NON_NEG_NUMBER_FIELDS.has(key)) {
      if (value === undefined) continue;
      const num = Number(value);
      let safe = Number.isFinite(num) && num >= 0 ? num : 0;
      if (SCORE_FIELDS.has(key)) {
        safe = Math.min(100, Math.round(safe));
      } else {
        safe = Math.round(safe);
      }
      updates[key] = safe;
      continue;
    }
    if (DATE_FIELDS.has(key)) {
      if (value === null) {
        updates[key] = null;
      } else if (typeof value === 'string' && value.trim()) {
        updates[key] = value;
      }
      continue;
    }
    if (key === 'aliveLastCode' && typeof value === 'string') {
      updates[key] = value.slice(0, 20000);
    }
  }

  const resetFlags: TabResetFlags = {
    isVideoReset:
      allowResetAll || (updates.videoWatched === false && updates.videoWatchTimeMs === 0),
    isAnimReset:
      allowResetAll || (updates.animationCompleted === false && updates.animationPlayCount === 0),
    isControlReset:
      allowResetAll || (updates.controlCompleted === false && updates.controlBestScore === 0),
    isCreateReset:
      allowResetAll || (updates.createCompleted === false && updates.createAttempts === 0),
    isAliveReset:
      allowResetAll || (updates.aliveCompleted === false && updates.aliveBestScore === 0),
  };

  return { updates, resetFlags };
}

/**
 * Merges sanitized updates with an existing AlgorithmProgress record, protecting
 * completion flags, monotonic time/counts, and positive best times unless reset.
 */
export function mergeAlgorithmProgressUpdates(
  existing: AlgorithmProgress | undefined,
  updates: Record<string, unknown>,
  resetFlags: TabResetFlags,
): void {
  if (!existing) return;

  const { isVideoReset, isAnimReset, isControlReset, isCreateReset, isAliveReset } = resetFlags;
  const existingRecord = existing as unknown as Record<string, unknown>;

  const flagResetMap = {
    videoWatched: isVideoReset,
    animationCompleted: isAnimReset,
    controlCompleted: isControlReset,
    createCompleted: isCreateReset,
    aliveCompleted: isAliveReset,
  } as const;

  for (const [flag, canReset] of Object.entries(flagResetMap)) {
    if (!canReset && existingRecord[flag] === true && updates[flag] === false) {
      delete updates[flag];
    }
  }

  const maxFields: Array<[string, boolean]> = [
    ['videoWatchTimeMs', isVideoReset],
    ['animationTotalTimeMs', isAnimReset],
    ['animationPlayCount', isAnimReset],
    ['controlBestScore', isControlReset],
    ['controlAttempts', isControlReset],
    ['controlTotalTimeMs', isControlReset],
    ['createAttempts', isCreateReset],
    ['createBlanksCorrectFirst', isCreateReset],
    ['createTotalTimeMs', isCreateReset],
    ['aliveBestScore', isAliveReset],
    ['aliveCodeSubmissions', isAliveReset],
    ['aliveTotalTimeMs', isAliveReset],
  ];

  for (const [field, isReset] of maxFields) {
    if (!isReset && updates[field] !== undefined) {
      const prev =
        typeof existingRecord[field] === 'number' ? (existingRecord[field] as number) : 0;
      updates[field] = Math.max(prev, updates[field] as number);
    }
  }

  // Best time is MIN (> 0). Ignore 0 values unless explicitly resetting control tab.
  if (!isControlReset && updates.controlBestTimeMs !== undefined) {
    const incomingBest = updates.controlBestTimeMs as number;
    const prevBest = existing.controlBestTimeMs || 0;
    if (incomingBest <= 0) {
      if (prevBest > 0) {
        delete updates.controlBestTimeMs;
      }
    } else if (prevBest > 0) {
      updates.controlBestTimeMs = Math.min(prevBest, incomingBest);
    }
  }
}

/**
 * Computes total time spent across all 5 algorithm tabs and overall completion %
 * (accounting for 4-tab algorithms without a video such as Bogosort).
 */
export function computeAlgorithmAggregates(
  algorithmId: string,
  existing: AlgorithmProgress | undefined,
  updates: Record<string, unknown>,
): { totalTimeSpentMs: number; overallProgress: number } {
  const merged = {
    ...((existing as unknown as Record<string, unknown> | undefined) || {}),
    ...updates,
  };

  const totalTimeSpentMs =
    (Number(merged.videoWatchTimeMs) || 0) +
    (Number(merged.animationTotalTimeMs) || 0) +
    (Number(merged.controlTotalTimeMs) || 0) +
    (Number(merged.createTotalTimeMs) || 0) +
    (Number(merged.aliveTotalTimeMs) || 0);

  const hasVideo = VIDEO_ALGORITHM_IDS.has(algorithmId);
  let overallProgress = 0;

  if (hasVideo) {
    if (merged.videoWatched) overallProgress += 20;
    if (merged.animationCompleted) overallProgress += 20;
    if (merged.controlCompleted) overallProgress += 20;
    if (merged.createCompleted) overallProgress += 20;
    if (merged.aliveCompleted) overallProgress += 20;
  } else {
    if (merged.animationCompleted) overallProgress += 25;
    if (merged.controlCompleted) overallProgress += 25;
    if (merged.createCompleted) overallProgress += 25;
    if (merged.aliveCompleted) overallProgress += 25;
  }

  return { totalTimeSpentMs, overallProgress };
}
