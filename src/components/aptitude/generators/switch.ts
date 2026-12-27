import { createRng, seedFor, shuffle } from "../rng";

export interface SwitchOption {
  id: string;
  code: number[]; // 1-based permutation e.g. [3, 1, 4, 2]
  label: string;
}

export interface SwitchLevel {
  level: number;
  symbolCount: number;
  layerCount: number;
  mysteryLayerIndex: number; // 0-based index of the ? layer
  topRow: string[];
  bottomRow: string[];
  layers: (number[] | null)[]; // null indicates the mystery (?) layer
  correctCode: number[];
  options: SwitchOption[];
}

const SYMBOLS = ["▲", "●", "■", "◆", "★", "✚"];

/** Applies a 1-based switch permutation: output[pos] = input[perm[pos] - 1] */
export function applySwitchPermutation(input: readonly string[], perm: readonly number[]): string[] {
  return perm.map((srcOneBased) => input[srcOneBased - 1]);
}

function makePermutation(len: number, rng: () => number): number[] {
  const base = Array.from({ length: len }, (_, i) => i + 1);
  const candidate = shuffle(base, rng);
  // Avoid identity permutation so every switch layer visibly transforms order
  if (candidate.every((v, idx) => v === idx + 1)) {
    [candidate[0], candidate[1]] = [candidate[1], candidate[0]];
  }
  return candidate;
}

function formatCode(code: readonly number[]): string {
  return code.join(" ");
}

export function generateSwitchLevel(level: number, seedOverride?: number): SwitchLevel {
  const rng = createRng(seedOverride ?? seedFor(3, level));
  const symbolCount = level <= 25 ? 4 : level <= 60 ? 5 : 6;
  const layerCount = level <= 20 ? 1 : level <= 55 ? 2 : 3;

  const topRow = shuffle(SYMBOLS.slice(0, symbolCount), rng);
  const fullLayers: number[][] = Array.from({ length: layerCount }, () =>
    makePermutation(symbolCount, rng),
  );

  const mysteryLayerIndex = Math.floor(rng() * layerCount);

  const evaluateWithCandidate = (candidateMystery: number[]): string[] => {
    let cur = [...topRow];
    for (let i = 0; i < layerCount; i++) {
      const code = i === mysteryLayerIndex ? candidateMystery : fullLayers[i];
      cur = applySwitchPermutation(cur, code);
    }
    return cur;
  };

  const correctCode = fullLayers[mysteryLayerIndex];
  const bottomRow = evaluateWithCandidate(correctCode);
  const layers = fullLayers.map((layer, idx) => (idx === mysteryLayerIndex ? null : layer));

  // Generate 3 distinct distractors that do NOT produce bottomRow
  const optionCodes: number[][] = [correctCode];
  const usedLabels = new Set<string>([formatCode(correctCode)]);

  let safety = 0;
  while (optionCodes.length < 4 && safety < 200) {
    safety++;
    const cand = makePermutation(symbolCount, rng);
    const label = formatCode(cand);
    if (usedLabels.has(label)) continue;
    const out = evaluateWithCandidate(cand);
    if (out.every((v, idx) => v === bottomRow[idx])) continue;
    usedLabels.add(label);
    optionCodes.push(cand);
  }

  const options: SwitchOption[] = shuffle(
    optionCodes.map((code, idx) => ({
      id: `opt-${idx}`,
      code,
      label: formatCode(code),
    })),
    rng,
  );

  return {
    level,
    symbolCount,
    layerCount,
    mysteryLayerIndex,
    topRow,
    bottomRow,
    layers,
    correctCode,
    options,
  };
}
