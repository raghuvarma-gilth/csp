import { createRng, randInt, seedFor, shuffle } from "../rng";

export interface SymmetryRound {
  patternSize: number;
  leftGrid: boolean[][];
  rightGrid: boolean[][];
  isSymmetric: boolean;
}

export interface GridLevel {
  level: number;
  gridSize: number;
  dotCount: number;
  flashDurationMs: number;
  dotSequence: number[]; // flat indices 0..(gridSize*gridSize - 1)
  symmetryChecks: SymmetryRound[];
}

function makeSymmetryRound(rng: () => number, patternSize: number, forceSymmetric: boolean): SymmetryRound {
  const leftGrid: boolean[][] = Array.from({ length: patternSize }, () =>
    Array.from({ length: patternSize }, () => rng() < 0.45),
  );

  // Ensure pattern is non-trivial (at least 2 lit cells)
  let litCount = leftGrid.flat().filter(Boolean).length;
  while (litCount < 2) {
    leftGrid[randInt(rng, 0, patternSize - 1)][randInt(rng, 0, patternSize - 1)] = true;
    litCount = leftGrid.flat().filter(Boolean).length;
  }

  // Right grid starts as horizontal mirror
  const rightGrid: boolean[][] = leftGrid.map((row) => [...row].reverse());

  if (!forceSymmetric) {
    // Flip 1 cell (or 2) so it is definitely NOT horizontally symmetric to leftGrid
    const r = randInt(rng, 0, patternSize - 1);
    const c = randInt(rng, 0, patternSize - 1);
    rightGrid[r][c] = !rightGrid[r][c];
  }

  // Recompute actual truth value just in case
  let actualSym = true;
  for (let r = 0; r < patternSize; r++) {
    for (let c = 0; c < patternSize; c++) {
      if (leftGrid[r][c] !== rightGrid[r][patternSize - 1 - c]) {
        actualSym = false;
      }
    }
  }

  return {
    patternSize,
    leftGrid,
    rightGrid,
    isSymmetric: actualSym,
  };
}

export function generateGridLevel(level: number, seedOverride?: number): GridLevel {
  const rng = createRng(seedOverride ?? seedFor(2, level));
  const gridSize = level <= 35 ? 4 : 5;
  const dotCount =
    level <= 10 ? 2 : level <= 28 ? 3 : level <= 52 ? 4 : level <= 76 ? 5 : 6;
  const flashDurationMs = Math.max(450, 950 - level * 5);
  const patternSize = level <= 30 ? 3 : 4;

  const allIndices = Array.from({ length: gridSize * gridSize }, (_, i) => i);
  const dotSequence = shuffle(allIndices, rng).slice(0, dotCount);

  const symmetryChecks = dotSequence.map(() =>
    makeSymmetryRound(rng, patternSize, rng() < 0.5),
  );

  return {
    level,
    gridSize,
    dotCount,
    flashDurationMs,
    dotSequence,
    symmetryChecks,
  };
}
