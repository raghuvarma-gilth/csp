import { createRng, pick, randInt, seedFor, shuffle } from "../rng";

export interface BubbleItem {
  id: string;
  expression: string;
  value: number;
}

export interface BubblesLevel {
  level: number;
  bubbles: BubbleItem[];
  sortedOrderIds: string[];
}

function makeExpression(rng: () => number, level: number): { expression: string; value: number } {
  if (level <= 20) {
    const mode = randInt(rng, 0, 2);
    if (mode === 0) {
      const a = randInt(rng, 4, 24);
      const b = randInt(rng, 3, 19);
      return { expression: `${a} + ${b}`, value: a + b };
    }
    if (mode === 1) {
      const a = randInt(rng, 14, 38);
      const b = randInt(rng, 3, 13);
      return { expression: `${a} - ${b}`, value: a - b };
    }
    const a = randInt(rng, 2, 8);
    const b = randInt(rng, 2, 9);
    return { expression: `${a} × ${b}`, value: a * b };
  }

  if (level <= 55) {
    const mode = randInt(rng, 0, 3);
    if (mode === 0) {
      const a = randInt(rng, 4, 13);
      const b = randInt(rng, 3, 11);
      return { expression: `${a} × ${b}`, value: a * b };
    }
    if (mode === 1) {
      const b = randInt(rng, 2, 9);
      const q = randInt(rng, 4, 18);
      return { expression: `${b * q} ÷ ${b}`, value: q };
    }
    if (mode === 2) {
      const n = randInt(rng, 3, 11);
      return { expression: `${n}² - ${randInt(rng, 1, 7)}`, value: n * n - 1 }; // overridden cleanly below
    }
    const a = randInt(rng, 25, 65);
    const b = randInt(rng, 11, 24);
    return { expression: `${a} - ${b}`, value: a - b };
  }

  // Levels 56..100: squares, percentages, multi-step arithmetic
  const mode = randInt(rng, 0, 3);
  if (mode === 0) {
    const pct = pick([10, 20, 25, 50], rng);
    const mult = pct === 25 ? 4 : pct === 20 ? 5 : pct === 50 ? 2 : 10;
    const base = mult * randInt(rng, 3, 18);
    return { expression: `${pct}% of ${base}`, value: (pct * base) / 100 };
  }
  if (mode === 1) {
    const n = randInt(rng, 4, 12);
    const k = randInt(rng, 2, 9);
    return { expression: `${n}² + ${k}`, value: n * n + k };
  }
  if (mode === 2) {
    const a = randInt(rng, 3, 12);
    const b = randInt(rng, 4, 11);
    const c = randInt(rng, 2, 15);
    return { expression: `${a}×${b} - ${c}`, value: a * b - c };
  }
  const d = randInt(rng, 3, 12);
  const q = randInt(rng, 6, 19);
  const add = randInt(rng, 2, 14);
  return { expression: `${d * q}÷${d} + ${add}`, value: q + add };
}

export function generateBubblesLevel(level: number, seedOverride?: number): BubblesLevel {
  const rng = createRng(seedOverride ?? seedFor(8, level));
  const bubbleCount = level <= 15 ? 4 : level <= 40 ? 5 : level <= 70 ? 6 : 7;

  const items: BubbleItem[] = [];
  const usedValues = new Set<number>();
  let safety = 0;

  while (items.length < bubbleCount && safety < 200) {
    safety++;
    let { expression, value } = makeExpression(rng, level);
    if (level > 20 && level <= 55 && expression.includes("² - ")) {
      const n = Number(expression.split("²")[0]);
      const k = randInt(rng, 1, 7);
      expression = `${n}² - ${k}`;
      value = n * n - k;
    }
    if (usedValues.has(value)) continue;
    usedValues.add(value);
    items.push({
      id: `b-${items.length}`,
      expression,
      value,
    });
  }

  const sortedOrderIds = [...items]
    .sort((a, b) => a.value - b.value)
    .map((b) => b.id);

  return {
    level,
    bubbles: shuffle(items, rng),
    sortedOrderIds,
  };
}
