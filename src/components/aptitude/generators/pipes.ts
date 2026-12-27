import { createRng, pick, seedFor, shuffle } from "../rng";

// Directions: 0 = North, 1 = East, 2 = South, 3 = West
export type PipeShape = "straight" | "elbow" | "tee" | "end";

export interface PipeTile {
  r: number;
  c: number;
  shape: PipeShape;
  rotation: number; // 0, 1, 2, 3 (90 deg clockwise steps)
  fixed: boolean;
  isSource?: boolean;
  isTarget?: boolean;
}

export interface PipesLevel {
  level: number;
  size: number;
  tiles: PipeTile[][];
}

const BASE_OPENINGS: Record<PipeShape, [boolean, boolean, boolean, boolean]> = {
  straight: [true, false, true, false], // N, S
  elbow: [true, true, false, false], // N, E
  tee: [true, true, true, false], // N, E, S
  end: [false, true, false, false], // E
};

export function getOpenings(shape: PipeShape, rotation: number): [boolean, boolean, boolean, boolean] {
  const base = BASE_OPENINGS[shape];
  const r = ((rotation % 4) + 4) % 4;
  return [
    base[(4 - r) % 4],
    base[(5 - r) % 4],
    base[(6 - r) % 4],
    base[(7 - r) % 4],
  ];
}

function findShapeAndRot(needed: [boolean, boolean, boolean, boolean]): {
  shape: PipeShape;
  rotation: number;
} {
  const shapes: PipeShape[] = ["end", "straight", "elbow", "tee"];
  for (const shape of shapes) {
    for (let rot = 0; rot < 4; rot++) {
      const open = getOpenings(shape, rot);
      if (open.every((v, idx) => v === needed[idx])) {
        return { shape, rotation: rot };
      }
    }
  }
  return { shape: "straight", rotation: 0 };
}

export function checkPipesConnected(
  tiles: PipeTile[][],
  size: number,
): { connected: boolean; powered: Set<string> } {
  const source = tiles[0][0];
  const target = tiles[size - 1][size - 1];
  const powered = new Set<string>(["0,0"]);
  const queue: { r: number; c: number }[] = [{ r: 0, c: 0 }];

  const dr = [-1, 0, 1, 0];
  const dc = [0, 1, 0, -1];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curOpen = getOpenings(tiles[cur.r][cur.c].shape, tiles[cur.r][cur.c].rotation);

    for (let d = 0; d < 4; d++) {
      if (!curOpen[d]) continue;
      const nr = cur.r + dr[d];
      const nc = cur.c + dc[d];
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const key = `${nr},${nc}`;
      if (powered.has(key)) continue;

      const opp = (d + 2) % 4;
      const nextOpen = getOpenings(tiles[nr][nc].shape, tiles[nr][nc].rotation);
      if (nextOpen[opp]) {
        powered.add(key);
        queue.push({ r: nr, c: nc });
      }
    }
  }

  void source;
  return {
    connected: powered.has(`${target.r},${target.c}`),
    powered,
  };
}

export function generatePipesLevel(level: number, seedOverride?: number): PipesLevel {
  const rng = createRng(seedOverride ?? seedFor(6, level));
  const size = level <= 25 ? 4 : level <= 60 ? 5 : 6;
  const dr = [-1, 0, 1, 0];
  const dc = [0, 1, 0, -1];

  // Find a winding self-avoiding path from (0,0) to (size-1, size-1)
  let chosenPath: { r: number; c: number }[] = [];
  const minPathLen = Math.min(size * size - 1, size * 2 - 1 + Math.floor(level / 15));

  for (let attempt = 0; attempt < 40; attempt++) {
    const visited = new Set<string>(["0,0"]);
    const path: { r: number; c: number }[] = [{ r: 0, c: 0 }];

    const dfs = (r: number, c: number): boolean => {
      if (r === size - 1 && c === size - 1) {
        return path.length >= minPathLen || attempt > 20;
      }
      const dirs = shuffle([0, 1, 2, 3], rng);
      for (const d of dirs) {
        const nr = r + dr[d];
        const nc = c + dc[d];
        const key = `${nr},${nc}`;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && !visited.has(key)) {
          visited.add(key);
          path.push({ r: nr, c: nc });
          if (dfs(nr, nc)) return true;
          path.pop();
          visited.delete(key);
        }
      }
      return false;
    };

    if (dfs(0, 0)) {
      chosenPath = path;
      break;
    }
  }

  if (chosenPath.length === 0) {
    // Guaranteed staircase fallback
    for (let r = 0; r < size; r++) chosenPath.push({ r, c: 0 });
    for (let c = 1; c < size; c++) chosenPath.push({ r: size - 1, c });
  }

  // Build solved grid first
  const solved: PipeTile[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({
      r,
      c,
      shape: pick(["straight", "elbow", "tee"] as PipeShape[], rng),
      rotation: Math.floor(rng() * 4),
      fixed: false,
    })),
  );

  for (let i = 0; i < chosenPath.length; i++) {
    const { r, c } = chosenPath[i];
    const needed: [boolean, boolean, boolean, boolean] = [false, false, false, false];
    for (const neighborIdx of [i - 1, i + 1]) {
      if (neighborIdx < 0 || neighborIdx >= chosenPath.length) continue;
      const nb = chosenPath[neighborIdx];
      for (let d = 0; d < 4; d++) {
        if (r + dr[d] === nb.r && c + dc[d] === nb.c) needed[d] = true;
      }
    }
    const { shape, rotation } = findShapeAndRot(needed);
    solved[r][c] = {
      r,
      c,
      shape,
      rotation,
      fixed: i === 0 || i === chosenPath.length - 1,
      isSource: i === 0,
      isTarget: i === chosenPath.length - 1,
    };
  }

  // Scramble non-endpoint tiles cleanly so user must rotate to connect
  const scrambled: PipeTile[][] = solved.map((row) =>
    row.map((tile) => {
      if (tile.fixed) return { ...tile };
      const offset = 1 + Math.floor(rng() * 3);
      return { ...tile, rotation: (tile.rotation + offset) % 4 };
    }),
  );

  // Guarantee puzzle is not already solved initially
  if (checkPipesConnected(scrambled, size).connected) {
    const mid = chosenPath[Math.floor(chosenPath.length / 2)];
    scrambled[mid.r][mid.c].rotation = (scrambled[mid.r][mid.c].rotation + 1) % 4;
  }

  return { level, size, tiles: scrambled };
}
