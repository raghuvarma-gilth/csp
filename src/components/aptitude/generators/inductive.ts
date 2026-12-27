import { createRng, pick, seedFor, shuffle } from "../rng";

export type InductiveShape = "triangle" | "square" | "circle" | "diamond" | "hexagon";
export type InductiveFill = "solid" | "outline" | "striped";

export interface PatternFigure {
  shape: InductiveShape;
  fill: InductiveFill;
  color: string;
  count: number; // 1..4
  rotation: number; // 0, 90, 180, 270
}

export interface InductiveOption {
  id: string;
  figure: PatternFigure;
}

export interface InductiveLevel {
  level: number;
  exampleA: PatternFigure;
  exampleB: PatternFigure;
  promptC: PatternFigure;
  correctOptionId: string;
  options: InductiveOption[];
  ruleSummary: string;
}

const SHAPES: InductiveShape[] = ["triangle", "square", "circle", "diamond", "hexagon"];
const FILLS: InductiveFill[] = ["solid", "outline", "striped"];
const COLORS = ["#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ec4899"];

function figureKey(f: PatternFigure): string {
  return `${f.shape}|${f.fill}|${f.color}|${f.count}|${f.rotation}`;
}

export function generateInductiveLevel(level: number, seedOverride?: number): InductiveLevel {
  const rng = createRng(seedOverride ?? seedFor(7, level));
  const ruleCount = level <= 25 ? 1 : level <= 60 ? 2 : 3;

  const baseA: PatternFigure = {
    shape: pick(SHAPES, rng),
    fill: pick(FILLS, rng),
    color: pick(COLORS, rng),
    count: Math.floor(rng() * 3) + 1,
    rotation: pick([0, 90, 180, 270], rng),
  };

  const baseC: PatternFigure = {
    shape: pick(SHAPES.filter((s) => s !== baseA.shape), rng),
    fill: pick(FILLS.filter((f) => f !== baseA.fill), rng),
    color: pick(COLORS.filter((c) => c !== baseA.color), rng),
    count: Math.floor(rng() * 3) + 1,
    rotation: pick([0, 90, 180, 270], rng),
  };

  const availableRules = shuffle(["shapeShift", "fillShift", "colorShift", "countPlusOne", "rotate90"], rng);
  const chosenRules = availableRules.slice(0, ruleCount);

  const applyRules = (fig: PatternFigure): PatternFigure => {
    const next = { ...fig };
    if (chosenRules.includes("shapeShift")) {
      next.shape = SHAPES[(SHAPES.indexOf(fig.shape) + 1) % SHAPES.length];
    }
    if (chosenRules.includes("fillShift")) {
      next.fill = FILLS[(FILLS.indexOf(fig.fill) + 1) % FILLS.length];
    }
    if (chosenRules.includes("colorShift")) {
      next.color = COLORS[(COLORS.indexOf(fig.color) + 1) % COLORS.length];
    }
    if (chosenRules.includes("countPlusOne")) {
      next.count = (fig.count % 4) + 1;
    }
    if (chosenRules.includes("rotate90")) {
      next.rotation = (fig.rotation + 90) % 360;
    }
    return next;
  };

  const exampleB = applyRules(baseA);
  const targetD = applyRules(baseC);

  const ruleDescriptions: Record<string, string> = {
    shapeShift: "shape advances by +1 step",
    fillShift: "fill style cycles",
    colorShift: "color shifts to the next hue",
    countPlusOne: "item count increments by +1 (wrapping 4 -> 1)",
    rotate90: "orientation rotates +90° clockwise",
  };
  const ruleSummary = chosenRules.map((r) => ruleDescriptions[r]).join(" + ");

  const distractors: PatternFigure[] = [];
  const seen = new Set<string>([figureKey(targetD)]);

  let safety = 0;
  while (distractors.length < 3 && safety < 100) {
    safety++;
    const mutated = { ...targetD };
    const fieldToCorrupt = pick(["shape", "fill", "color", "count", "rotation"] as const, rng);
    if (fieldToCorrupt === "shape") mutated.shape = pick(SHAPES, rng);
    else if (fieldToCorrupt === "fill") mutated.fill = pick(FILLS, rng);
    else if (fieldToCorrupt === "color") mutated.color = pick(COLORS, rng);
    else if (fieldToCorrupt === "count") mutated.count = Math.floor(rng() * 4) + 1;
    else mutated.rotation = pick([0, 90, 180, 270], rng);

    const k = figureKey(mutated);
    if (!seen.has(k)) {
      seen.add(k);
      distractors.push(mutated);
    }
  }

  const allFigures = shuffle(
    [
      { tag: "correct", fig: targetD },
      ...distractors.map((fig, idx) => ({ tag: `wrong-${idx}`, fig })),
    ],
    rng,
  );

  const options: InductiveOption[] = allFigures.map((item, idx) => ({
    id: `opt-${idx}`,
    figure: item.fig,
  }));
  const correctIdx = allFigures.findIndex((item) => item.tag === "correct");

  return {
    level,
    exampleA: baseA,
    exampleB,
    promptC: baseC,
    correctOptionId: options[correctIdx].id,
    options,
    ruleSummary,
  };
}
