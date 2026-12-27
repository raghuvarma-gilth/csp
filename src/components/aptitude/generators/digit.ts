import { createRng, pick, seedFor, shuffle } from "../rng";

export interface DigitLevel {
  level: number;
  slotCount: number;
  tokens: string[]; // e.g. ["(", "{0}", "+", "{1}", ")", "×", "{2}"]
  target: number;
  solutionDigits: number[]; // distinct digits from 1..9
}

type Op = "+" | "-" | "×" | "÷";

function applyOp(a: number, op: Op, b: number): number | null {
  if (op === "+") return a + b;
  if (op === "-") return a - b;
  if (op === "×") return a * b;
  if (op === "÷") {
    if (b === 0 || a % b !== 0) return null;
    return a / b;
  }
  return null;
}

export function evaluateDigitTokens(tokens: readonly string[], inputs: (number | null)[]): number | null {
  if (inputs.some((v) => v === null)) return null;
  const expr = tokens
    .map((t) => {
      if (t.startsWith("{") && t.endsWith("}")) {
        const idx = Number(t.slice(1, -1));
        return String(inputs[idx]);
      }
      if (t === "×") return "*";
      if (t === "÷") return "/";
      return t;
    })
    .join(" ");

  // Tokens contain only numbers, (), +, -, *, /
  if (!/^[0-9+\-*/()\s]+$/.test(expr)) return null;
  try {
    const val = Function(`"use strict"; return (${expr});`)() as number;
    if (typeof val !== "number" || !Number.isFinite(val)) return null;
    return val;
  } catch {
    return null;
  }
}

export function generateDigitLevel(level: number, seedOverride?: number): DigitLevel {
  const rng = createRng(seedOverride ?? seedFor(5, level));
  const slotCount = level <= 20 ? 2 : level <= 55 ? 3 : 4;
  const allDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  for (let attempt = 0; attempt < 150; attempt++) {
    const digits = shuffle(allDigits, rng).slice(0, slotCount);

    if (slotCount === 2) {
      const ops: Op[] = level <= 6 ? ["+", "×"] : ["+", "-", "×", "÷"];
      const op = pick(ops, rng);
      const val = applyOp(digits[0], op, digits[1]);
      if (val !== null && val > 0 && val <= 90) {
        return {
          level,
          slotCount,
          tokens: ["{0}", op, "{1}"],
          target: val,
          solutionDigits: digits,
        };
      }
    } else if (slotCount === 3) {
      const ops1: Op[] = ["+", "-", "×"];
      const ops2: Op[] = level <= 20 ? ["+", "-", "×"] : ["+", "-", "×", "÷"];
      const op1 = pick(ops1, rng);
      const op2 = pick(ops2, rng);
      const left = applyOp(digits[0], op1, digits[1]);
      if (left === null || left <= 0) continue;
      const val = applyOp(left, op2, digits[2]);
      if (val !== null && val > 0 && val <= 150) {
        const needsParens = (op1 === "+" || op1 === "-") && (op2 === "×" || op2 === "÷");
        const tokens = needsParens
          ? ["(", "{0}", op1, "{1}", ")", op2, "{2}"]
          : ["{0}", op1, "{1}", op2, "{2}"];
        return {
          level,
          slotCount,
          tokens,
          target: val,
          solutionDigits: digits,
        };
      }
    } else {
      const ops1: Op[] = ["+", "-", "×"];
      const ops2: Op[] = ["+", "-", "×", "÷"];
      const op1 = pick(ops1, rng);
      const op2 = pick(ops1, rng);
      const op3 = pick(ops2, rng);
      const left = applyOp(digits[0], op1, digits[1]);
      const right = applyOp(digits[2], op2, digits[3]);
      if (left === null || right === null || left <= 0 || right <= 0) continue;
      const val = applyOp(left, op3, right);
      if (val !== null && val > 0 && val <= 200) {
        return {
          level,
          slotCount,
          tokens: ["(", "{0}", op1, "{1}", ")", op3, "(", "{2}", op2, "{3}", ")"],
          target: val,
          solutionDigits: digits,
        };
      }
    }
  }

  return {
    level,
    slotCount: 3,
    tokens: ["(", "{0}", "+", "{1}", ")", "×", "{2}"],
    target: 21,
    solutionDigits: [3, 4, 3].length === 3 ? [2, 5, 3] : [2, 5, 3],
  };
}
