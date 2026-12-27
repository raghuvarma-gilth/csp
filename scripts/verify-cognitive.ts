import assert from "node:assert/strict";
import { COGNITIVE_GAMES, MAX_GAME_LEVEL } from "../src/components/aptitude/types";
import { generateMotionLevel, solveMotionBfs } from "../src/components/aptitude/generators/motion";
import { generateGridLevel } from "../src/components/aptitude/generators/grid";
import { generateSwitchLevel, applySwitchPermutation } from "../src/components/aptitude/generators/switch";
import { generateQueensLevel, validateQueensPlacement } from "../src/components/aptitude/generators/queens";
import { generateDigitLevel, evaluateDigitTokens } from "../src/components/aptitude/generators/digit";
import { generatePipesLevel, checkPipesConnected } from "../src/components/aptitude/generators/pipes";
import { generateInductiveLevel } from "../src/components/aptitude/generators/inductive";
import { generateBubblesLevel } from "../src/components/aptitude/generators/bubbles";

let checks = 0;
function check(cond: unknown, msg: string) {
  assert.ok(cond, msg);
  checks++;
}

check(COGNITIVE_GAMES.length === 8, "Expected 8 cognitive games");
check(MAX_GAME_LEVEL === 100, "Expected MAX_GAME_LEVEL === 100");

for (let level = 1; level <= MAX_GAME_LEVEL; level++) {
  // 1. Motion Challenge
  const m = generateMotionLevel(level);
  const mBfs = solveMotionBfs(m.rows, m.cols, m.target, m.walls, m.initialBall, m.initialBlocks, 20000);
  check(mBfs !== null && mBfs > 0, `Motion level ${level} is not solvable or already solved`);

  // 2. Grid Challenge
  const g = generateGridLevel(level);
  check(g.dotSequence.length === g.dotCount && g.dotCount >= 2, `Grid level ${level} dotCount mismatch`);
  check(new Set(g.dotSequence).size === g.dotSequence.length, `Grid level ${level} duplicate dot positions`);
  check(g.symmetryChecks.length === g.dotCount, `Grid level ${level} symmetry checks mismatch`);

  // 3. Switch Challenge
  const sw = generateSwitchLevel(level);
  check(sw.options.length === 4, `Switch level ${level} should have 4 options`);
  let out = [...sw.topRow];
  for (let i = 0; i < sw.layers.length; i++) {
    out = applySwitchPermutation(out, sw.layers[i] ?? sw.correctCode);
  }
  check(out.every((v, idx) => v === sw.bottomRow[idx]), `Switch level ${level} evaluation mismatch`);

  // 4. Queens Challenge
  const q = generateQueensLevel(level);
  const qResult = validateQueensPlacement(
    q.size,
    q.regions,
    q.solution.map((c, r) => ({ r, c })),
  );
  check(qResult.valid, `Queens level ${level} invalid solution: ${qResult.reason}`);

  // 5. Digit Challenge
  const d = generateDigitLevel(level);
  check(new Set(d.solutionDigits).size === d.slotCount, `Digit level ${level} repeated digits`);
  const dVal = evaluateDigitTokens(d.tokens, d.solutionDigits);
  check(dVal === d.target, `Digit level ${level} evaluated to ${dVal} instead of ${d.target}`);

  // 6. Pipes Challenge
  const p = generatePipesLevel(level);
  check(!checkPipesConnected(p.tiles, p.size).connected, `Pipes level ${level} started already solved`);

  // 7. Inductive Challenge
  const ind = generateInductiveLevel(level);
  check(ind.options.length === 4, `Inductive level ${level} should have 4 options`);
  check(
    ind.options.some((o) => o.id === ind.correctOptionId),
    `Inductive level ${level} missing correct option`,
  );

  // 8. Bubbles Challenge
  const b = generateBubblesLevel(level);
  const vals = b.bubbles.map((x) => x.value);
  check(new Set(vals).size === b.bubbles.length, `Bubbles level ${level} duplicate values`);
  for (let i = 1; i < b.sortedOrderIds.length; i++) {
    const prev = b.bubbles.find((x) => x.id === b.sortedOrderIds[i - 1])!.value;
    const cur = b.bubbles.find((x) => x.id === b.sortedOrderIds[i])!.value;
    check(prev < cur, `Bubbles level ${level} sortedOrderIds not strictly ascending`);
  }
}

console.log(
  `Cognitive Games verification passed: 8 games x ${MAX_GAME_LEVEL} levels (${8 * MAX_GAME_LEVEL} levels), ${checks} checks.`,
);
