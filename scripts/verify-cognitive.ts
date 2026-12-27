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
  const goalBlockedAtStart = m.initialBlocks.some((blk) =>
    blk.orientation === "h"
      ? m.target.r === blk.r && m.target.c >= blk.c && m.target.c < blk.c + blk.length
      : m.target.c === blk.c && m.target.r >= blk.r && m.target.r < blk.r + blk.length,
  );
  check(!goalBlockedAtStart, `Motion level ${level} goal cell starts covered by a bar`);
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

// Verify randomized seedOverride generation produces valid, distinct questions across all ranges
for (const sampleLevel of [15, 50, 88]) {
  const seedA = 100001 + sampleLevel;
  const seedB = 900009 + sampleLevel;
  const mA = generateMotionLevel(sampleLevel, seedA);
  const mB = generateMotionLevel(sampleLevel, seedB);
  check(
    solveMotionBfs(mA.rows, mA.cols, mA.target, mA.walls, mA.initialBall, mA.initialBlocks, 20000) !== null,
    `Randomized Motion seedA failed at range level ${sampleLevel}`,
  );
  check(
    solveMotionBfs(mB.rows, mB.cols, mB.target, mB.walls, mB.initialBall, mB.initialBlocks, 20000) !== null,
    `Randomized Motion seedB failed at range level ${sampleLevel}`,
  );

  const gA = generateGridLevel(sampleLevel, seedA);
  const gB = generateGridLevel(sampleLevel, seedB);
  check(gA.dotSequence.join(",") !== gB.dotSequence.join(","), `Grid seeds collided at ${sampleLevel}`);

  const sA = generateSwitchLevel(sampleLevel, seedA);
  const sB = generateSwitchLevel(sampleLevel, seedB);
  check(sA.topRow.join("") !== sB.topRow.join("") || sA.correctCode.join("") !== sB.correctCode.join(""), `Switch seeds identical at ${sampleLevel}`);

  const qA = generateQueensLevel(sampleLevel, seedA);
  check(
    validateQueensPlacement(qA.size, qA.regions, qA.solution.map((c, r) => ({ r, c }))).valid,
    `Randomized Queens invalid at ${sampleLevel}`,
  );

  const dA = generateDigitLevel(sampleLevel, seedA);
  check(evaluateDigitTokens(dA.tokens, dA.solutionDigits) === dA.target, `Randomized Digit invalid at ${sampleLevel}`);

  const pA = generatePipesLevel(sampleLevel, seedA);
  check(!checkPipesConnected(pA.tiles, pA.size).connected, `Randomized Pipes started solved at ${sampleLevel}`);

  const iA = generateInductiveLevel(sampleLevel, seedA);
  check(iA.options.some((o) => o.id === iA.correctOptionId), `Randomized Inductive missing answer at ${sampleLevel}`);

  const bA = generateBubblesLevel(sampleLevel, seedA);
  check(new Set(bA.bubbles.map((x) => x.value)).size === bA.bubbles.length, `Randomized Bubbles duplicate values at ${sampleLevel}`);
}

console.log(`Randomized range seed verification also passed (total ${checks} checks).`);
