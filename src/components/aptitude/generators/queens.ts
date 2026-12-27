import { createRng, seedFor, shuffle } from "../rng";

export interface QueensLevel {
  level: number;
  size: number;
  regions: number[][]; // size x size region ids 0..(size-1)
  solution: number[]; // solution[r] = col
  starterQueens: { r: number; c: number }[];
}

export const QUEEN_REGION_COLORS = [
  "rgba(139, 92, 246, 0.28)",
  "rgba(16, 185, 129, 0.28)",
  "rgba(245, 158, 11, 0.28)",
  "rgba(59, 130, 246, 0.28)",
  "rgba(236, 72, 153, 0.28)",
  "rgba(6, 182, 212, 0.28)",
  "rgba(239, 68, 68, 0.28)",
  "rgba(132, 204, 22, 0.28)",
];

function solveNonAdjacentQueens(size: number, rng: () => number): number[] {
  const cols = new Array<number>(size).fill(-1);
  const usedCols = new Set<number>();

  const backtrack = (row: number): boolean => {
    if (row === size) return true;
    const order = shuffle(
      Array.from({ length: size }, (_, i) => i),
      rng,
    );
    for (const c of order) {
      if (usedCols.has(c)) continue;
      // LinkedIn / Placement Queens rule: cannot touch previous row even diagonally
      if (row > 0 && Math.abs(cols[row - 1] - c) <= 1) continue;
      cols[row] = c;
      usedCols.add(c);
      if (backtrack(row + 1)) return true;
      usedCols.delete(c);
      cols[row] = -1;
    }
    return false;
  };

  if (!backtrack(0)) {
    throw new Error(`Could not find Queens solution for size ${size}`);
  }
  return cols;
}

export function validateQueensPlacement(
  size: number,
  regions: number[][],
  queens: { r: number; c: number }[],
): { valid: boolean; reason?: string; conflicts: Set<string> } {
  const conflicts = new Set<string>();
  const rowCounts = new Map<number, number>();
  const colCounts = new Map<number, number>();
  const regCounts = new Map<number, number>();

  for (const q of queens) {
    rowCounts.set(q.r, (rowCounts.get(q.r) ?? 0) + 1);
    colCounts.set(q.c, (colCounts.get(q.c) ?? 0) + 1);
    const reg = regions[q.r][q.c];
    regCounts.set(reg, (regCounts.get(reg) ?? 0) + 1);
  }

  for (let i = 0; i < queens.length; i++) {
    for (let j = i + 1; j < queens.length; j++) {
      const a = queens[i];
      const b = queens[j];
      const sameRow = a.r === b.r;
      const sameCol = a.c === b.c;
      const sameRegion = regions[a.r][a.c] === regions[b.r][b.c];
      const touching = Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1;
      if (sameRow || sameCol || sameRegion || touching) {
        conflicts.add(`${a.r},${a.c}`);
        conflicts.add(`${b.r},${b.c}`);
      }
    }
  }

  if (conflicts.size > 0) {
    return { valid: false, reason: "Queens conflict (same row, column, region, or touching).", conflicts };
  }
  if (queens.length !== size) {
    return { valid: false, reason: `Place ${size} queens (${queens.length}/${size} placed).`, conflicts };
  }
  return { valid: true, conflicts };
}

export function generateQueensLevel(level: number, seedOverride?: number): QueensLevel {
  const rng = createRng(seedOverride ?? seedFor(4, level));
  const size = level <= 12 ? 4 : level <= 30 ? 5 : level <= 55 ? 6 : level <= 80 ? 7 : 8;
  const solution = solveNonAdjacentQueens(size, rng);

  // Grow contiguous regions outward from each Queen position
  const regions: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => -1),
  );
  const frontier: { r: number; c: number; reg: number }[] = [];

  for (let r = 0; r < size; r++) {
    const c = solution[r];
    regions[r][c] = r;
    frontier.push({ r, c, reg: r });
  }

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  // Randomized multi-source region growth
  while (frontier.length > 0) {
    const pickIdx = Math.floor(rng() * frontier.length);
    const cur = frontier[pickIdx];
    const neighbors = shuffle(dirs, rng)
      .map(([dr, dc]) => ({ r: cur.r + dr, c: cur.c + dc }))
      .filter(
        ({ r, c }) => r >= 0 && r < size && c >= 0 && c < size && regions[r][c] === -1,
      );

    if (neighbors.length === 0) {
      frontier.splice(pickIdx, 1);
      continue;
    }

    const next = neighbors[0];
    regions[next.r][next.c] = cur.reg;
    frontier.push({ r: next.r, c: next.c, reg: cur.reg });
  }

  const starterCount = level <= 6 ? 1 : 0;
  const starterQueens =
    starterCount > 0 ? [{ r: 0, c: solution[0] }] : [];

  return {
    level,
    size,
    regions,
    solution,
    starterQueens,
  };
}
