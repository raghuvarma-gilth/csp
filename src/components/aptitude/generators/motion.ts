import { createRng, randInt, seedFor } from "../rng";

export interface MotionCellPos {
  r: number;
  c: number;
}

export interface MotionBlock {
  id: number;
  r: number;
  c: number;
  color: string;
}

export interface MotionLevel {
  level: number;
  rows: number;
  cols: number;
  target: MotionCellPos;
  initialBall: MotionCellPos;
  walls: MotionCellPos[];
  initialBlocks: MotionBlock[];
  optimalMoves: number;
}

const BLOCK_COLORS = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#06b6d4", "#ec4899"];
const DIRS = [
  { dr: -1, dc: 0 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 },
  { dr: 0, dc: 1 },
];

function posKey(r: number, c: number) {
  return r * 16 + c;
}

function encodeState(ball: number, blocks: number[]): string {
  const sorted = [...blocks].sort((a, b) => a - b);
  return `${ball}|${sorted.join(",")}`;
}

export function solveMotionBfs(
  rows: number,
  cols: number,
  target: MotionCellPos,
  walls: MotionCellPos[],
  initialBall: MotionCellPos,
  initialBlocks: MotionBlock[],
  maxStates = 14000,
): number | null {
  const wallSet = new Set(walls.map((w) => posKey(w.r, w.c)));
  const targetK = posKey(target.r, target.c);
  const startBall = posKey(initialBall.r, initialBall.c);
  const startBlocks = initialBlocks.map((b) => posKey(b.r, b.c));

  if (startBall === targetK) return 0;

  const startKey = encodeState(startBall, startBlocks);
  const visited = new Set<string>([startKey]);
  const queue: { ball: number; blocks: number[]; dist: number }[] = [
    { ball: startBall, blocks: startBlocks, dist: 0 },
  ];

  let head = 0;
  while (head < queue.length && visited.size < maxStates) {
    const cur = queue[head++];
    const occupied = new Set<number>(wallSet);
    occupied.add(cur.ball);
    for (const bk of cur.blocks) occupied.add(bk);

    // Move ball
    const br = Math.floor(cur.ball / 16);
    const bc = cur.ball % 16;
    for (const { dr, dc } of DIRS) {
      const nr = br + dr;
      const nc = bc + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const nk = posKey(nr, nc);
      if (occupied.has(nk)) continue;
      if (nk === targetK) return cur.dist + 1;
      const stateKey = encodeState(nk, cur.blocks);
      if (!visited.has(stateKey)) {
        visited.add(stateKey);
        queue.push({ ball: nk, blocks: cur.blocks, dist: cur.dist + 1 });
      }
    }

    // Move each block
    for (let i = 0; i < cur.blocks.length; i++) {
      const r = Math.floor(cur.blocks[i] / 16);
      const c = cur.blocks[i] % 16;
      for (const { dr, dc } of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const nk = posKey(nr, nc);
        if (occupied.has(nk)) continue;
        const nextBlocks = [...cur.blocks];
        nextBlocks[i] = nk;
        const stateKey = encodeState(cur.ball, nextBlocks);
        if (!visited.has(stateKey)) {
          visited.add(stateKey);
          queue.push({ ball: cur.ball, blocks: nextBlocks, dist: cur.dist + 1 });
        }
      }
    }
  }

  return null;
}

export function generateMotionLevel(level: number): MotionLevel {
  const rng = createRng(seedFor(1, level));
  const rows = level <= 15 ? 4 : level <= 36 ? 5 : 6;
  const cols = level <= 15 ? 4 : level <= 36 ? 5 : 6;
  const totalCells = rows * cols;
  const wallCount = level <= 10 ? 2 : level <= 25 ? 3 : level <= 40 ? 4 : 5;
  const emptyCount = level <= 10 ? 4 : level <= 30 ? 4 : 3;
  const scrambleSteps = Math.min(70, 10 + level * 2);

  for (let attempt = 0; attempt < 24; attempt++) {
    const target: MotionCellPos =
      attempt % 2 === 0
        ? { r: 0, c: cols - 1 }
        : { r: randInt(rng, 0, rows - 1), c: randInt(rng, Math.floor(cols / 2), cols - 1) };

    const targetK = posKey(target.r, target.c);
    const allCells: MotionCellPos[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (posKey(r, c) !== targetK) allCells.push({ r, c });
      }
    }

    // Shuffle cells
    for (let i = allCells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [allCells[i], allCells[j]] = [allCells[j], allCells[i]];
    }

    const walls = allCells.slice(0, wallCount);
    const wallSet = new Set(walls.map((w) => posKey(w.r, w.c)));
    const playable = allCells.slice(wallCount);
    const blockCount = Math.max(3, totalCells - 1 - wallCount - emptyCount);
    const blockCells = playable.slice(0, blockCount);

    let ball: MotionCellPos = { ...target };
    const blocks: MotionBlock[] = blockCells.map((p, idx) => ({
      id: idx + 1,
      r: p.r,
      c: p.c,
      color: BLOCK_COLORS[idx % BLOCK_COLORS.length],
    }));

    let lastPiece = -1;
    let lastDirIdx = -1;

    for (let s = 0; s < scrambleSteps; s++) {
      const occupied = new Set<number>(wallSet);
      occupied.add(posKey(ball.r, ball.c));
      for (const b of blocks) occupied.add(posKey(b.r, b.c));

      const candidates: { pieceIdx: number; nr: number; nc: number; dirIdx: number }[] = [];

      // Piece 0 is ball, 1..N are blocks
      for (let dirIdx = 0; dirIdx < DIRS.length; dirIdx++) {
        const nr = ball.r + DIRS[dirIdx].dr;
        const nc = ball.c + DIRS[dirIdx].dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !occupied.has(posKey(nr, nc))) {
          candidates.push({ pieceIdx: 0, nr, nc, dirIdx });
        }
      }
      for (let bi = 0; bi < blocks.length; bi++) {
        for (let dirIdx = 0; dirIdx < DIRS.length; dirIdx++) {
          const nr = blocks[bi].r + DIRS[dirIdx].dr;
          const nc = blocks[bi].c + DIRS[dirIdx].dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !occupied.has(posKey(nr, nc))) {
            candidates.push({ pieceIdx: bi + 1, nr, nc, dirIdx });
          }
        }
      }

      if (candidates.length === 0) break;
      const nonReverse = candidates.filter(
        (c) => !(c.pieceIdx === lastPiece && (c.dirIdx ^ 1) === lastDirIdx),
      );
      const pool = nonReverse.length > 0 ? nonReverse : candidates;
      const chosen = pool[Math.floor(rng() * pool.length)];
      if (chosen.pieceIdx === 0) {
        ball = { r: chosen.nr, c: chosen.nc };
      } else {
        blocks[chosen.pieceIdx - 1] = {
          ...blocks[chosen.pieceIdx - 1],
          r: chosen.nr,
          c: chosen.nc,
        };
      }
      lastPiece = chosen.pieceIdx;
      lastDirIdx = chosen.dirIdx;
    }

    const manhattan = Math.abs(ball.r - target.r) + Math.abs(ball.c - target.c);
    if (manhattan < (level <= 8 ? 2 : 3)) continue;

    const bfsDist = solveMotionBfs(rows, cols, target, walls, ball, blocks, 10000);
    if (bfsDist !== null && bfsDist >= Math.min(4, 2 + Math.floor(level / 8))) {
      return {
        level,
        rows,
        cols,
        target,
        initialBall: ball,
        walls,
        initialBlocks: blocks,
        optimalMoves: bfsDist,
      };
    }
  }

  // Deterministic guaranteed fallback board (4x4 simple solvable layout)
  const fallbackTarget = { r: 0, c: 3 };
  const fallbackBall = { r: 3, c: 0 };
  const fallbackWalls = [
    { r: 1, c: 1 },
    { r: 2, c: 2 },
  ];
  const fallbackBlocks: MotionBlock[] = [
    { id: 1, r: 0, c: 2, color: BLOCK_COLORS[0] },
    { id: 2, r: 1, c: 3, color: BLOCK_COLORS[1] },
    { id: 3, r: 2, c: 0, color: BLOCK_COLORS[2] },
  ];
  const dist =
    solveMotionBfs(4, 4, fallbackTarget, fallbackWalls, fallbackBall, fallbackBlocks, 10000) ?? 7;

  return {
    level,
    rows: 4,
    cols: 4,
    target: fallbackTarget,
    initialBall: fallbackBall,
    walls: fallbackWalls,
    initialBlocks: fallbackBlocks,
    optimalMoves: dist,
  };
}
