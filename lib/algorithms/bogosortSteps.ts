/**
 * Bogosort step generator (for fun).
 */

import { type SortStep, type SortItem } from './bubbleSortSteps';

/**
 * Pre-compute some steps of the Bogosort algorithm.
 * Since Bogosort is stochastic, we simulate a few unsuccessful shuffles
 * before finally showing the sorted array for the demo.
 */
export function generateBogosortSteps(initialValues: number[]): SortStep[] {
  const arr: SortItem[] = initialValues.map((v, i) => ({ val: v, id: i }));

  function firstUnsortedPair(items: SortItem[]): number {
    for (let i = 0; i < items.length - 1; i++) {
      if (items[i].val > items[i + 1].val) return i;
    }
    return -1;
  }

  function isSorted(items: SortItem[]): boolean {
    return firstUnsortedPair(items) === -1;
  }

  function shuffle(items: SortItem[]) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }

  const initiallySorted = isSorted(arr);
  const result: SortStep[] = [
    {
      array: [...arr],
      activeIndices: [],
      swapping: false,
      sortedIndices: initiallySorted ? arr.map((_, i) => i) : [],
      description: 'Ready to start Bogosort... good luck!',
      descriptionKey: 'visualizer.bogosort_ready',
      comparisons: 0,
      swapCount: 0,
      pass: 0,
      highlightLine: 1,
      variables: { attempts: 0, isSorted: initiallySorted },
    },
  ];

  const n = arr.length;
  let attempts = 0;
  const maxAttempts = 5; // Limiting for visualizer sanity
  let totalComparisons = 0;
  let totalSwaps = 0;

  while (!isSorted(arr) && attempts < maxAttempts) {
    const checkIdx = firstUnsortedPair(arr);
    if (checkIdx !== -1) {
      totalComparisons++;
      result.push({
        array: [...arr],
        activeIndices: [checkIdx, checkIdx + 1],
        swapping: false,
        sortedIndices: [],
        description: `Checking order: ${arr[checkIdx].val} > ${arr[checkIdx + 1].val} — array is not sorted.`,
        comparisons: totalComparisons,
        swapCount: totalSwaps,
        pass: attempts,
        highlightLine: 2,
        variables: {
          attempts,
          isSorted: false,
          comparisons: totalComparisons,
        },
      });
    }

    attempts++;
    shuffle(arr);
    totalSwaps += n;
    totalComparisons += Math.max(0, n - 1);

    result.push({
      array: [...arr],
      activeIndices: arr.map((_, i) => i),
      swapping: true,
      sortedIndices: [],
      description: `Attempt ${attempts}: Shuffled the entire array!`,
      descriptionKey: 'visualizer.bogosort_attempt',
      descriptionParams: { attempts },
      comparisons: totalComparisons,
      swapCount: totalSwaps,
      pass: attempts,
      highlightLine: 3,
      variables: {
        attempts,
        isSorted: isSorted(arr),
        comparisons: totalComparisons,
        shuffledItems: n,
      },
    });
  }

  const foundNaturally = isSorted(arr);
  const sortedArr = [...arr].sort((a, b) => a.val - b.val);
  result.push({
    array: foundNaturally ? [...arr] : sortedArr,
    activeIndices: [],
    swapping: false,
    sortedIndices: sortedArr.map((_, i) => i),
    description: foundNaturally
      ? `Bogosort found the sorted state in ${attempts} attempts!`
      : `Bogosort reached ${attempts} preview shuffles; showing the target sorted array.`,
    descriptionKey: foundNaturally
      ? 'visualizer.bogosort_found'
      : 'visualizer.bogosort_cap_reached',
    descriptionParams: { attempts },
    comparisons: totalComparisons,
    swapCount: totalSwaps,
    pass: attempts,
    highlightLine: 5,
    variables: {
      attempts,
      isSorted: true,
      status: foundNaturally ? 'Sorted!' : 'Sorted (Demo Cap)',
    },
  });

  return result;
}

export const BOGOSORT_DEFAULT_ARRAY = [4, 2, 3, 1];
