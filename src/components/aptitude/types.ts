export type GameId =
  | "motion"
  | "grid"
  | "switch"
  | "queens"
  | "digit"
  | "pipes"
  | "inductive"
  | "bubbles";

export const MAX_GAME_LEVEL = 100;

export interface GameMeta {
  id: GameId;
  title: string;
  subtitle: string;
  askedIn: string;
  skillTested: string;
  howToPlay: string;
  accentColor: string;
}

export const COGNITIVE_GAMES: GameMeta[] = [
  {
    id: "motion",
    title: "Motion Challenge",
    subtitle: "Sliding-block pathfinding to reach the target hole",
    askedIn: "Capgemini, Cognizant, Aon / cut-e",
    skillTested: "Spatial planning & shortest-path foresight",
    howToPlay:
      "Drag or slide horizontal/vertical color bars along their groove (fixed □ blocks stay locked), and move the orange cube into the golden GOAL tile in as few moves as possible. Arrow keys / WASD and Undo are also supported.",
    accentColor: "#ef4444",
  },
  {
    id: "grid",
    title: "Grid Challenge",
    subtitle: "Dual-task dot memory & symmetry verification",
    askedIn: "Capgemini, Aon / cut-e, Deloitte",
    skillTested: "Working memory under distraction",
    howToPlay:
      "Memorize each highlighted dot position, verify whether the shown shape pair is symmetric (Yes / No), and after all flashes recall every dot position in exact order.",
    accentColor: "#8b5cf6",
  },
  {
    id: "switch",
    title: "Switch Challenge",
    subtitle: "Multi-layer symbol permutation operator deduction",
    askedIn: "Capgemini, Cognizant, Accenture",
    skillTested: "Deductive logic & rule chaining",
    howToPlay:
      "Symbols pass top-to-bottom through operator boxes that reorder positions (e.g. 3-1-4-2 puts the 3rd input first, 1st second, etc.). Pick the missing operator sequence.",
    accentColor: "#06b6d4",
  },
  {
    id: "queens",
    title: "Queens Challenge",
    subtitle: "Row, column, diagonal & color-region constraint logic",
    askedIn: "LinkedIn, Accenture, IBM",
    skillTested: "Constraint satisfaction & elimination",
    howToPlay:
      "Tap cells to mark X (empty) or place a Queen. Every row, column, and colored region must contain exactly 1 Queen, and no two Queens may touch horizontally, vertically, or diagonally.",
    accentColor: "#f59e0b",
  },
  {
    id: "digit",
    title: "Digit Challenge",
    subtitle: "Build target arithmetic equations with unique digits 1–9",
    askedIn: "Capgemini, Aon / cut-e, Mercer Mettl",
    skillTested: "Numerical fluency & mental estimation",
    howToPlay:
      "Click a blank slot and pick digits (1–9) so the equation evaluates to the target. Each digit may be used at most once per level.",
    accentColor: "#10b981",
  },
  {
    id: "pipes",
    title: "Pipes Challenge",
    subtitle: "Rotate circuit conduits to connect source to sink",
    askedIn: "Accenture, Cognizant, PwC",
    skillTested: "Rotational mental imagery & graph connectivity",
    howToPlay:
      "Click any rotatable tile to turn it 90° clockwise. Connect a continuous water/energy path from the green Source pipe to the blue Target drain.",
    accentColor: "#3b82f6",
  },
  {
    id: "inductive",
    title: "Inductive Challenge",
    subtitle: "Visual pattern transformation & rule-pair deduction",
    askedIn: "Aon / cut-e, IBM, KPMG",
    skillTested: "Fluid intelligence & pattern induction",
    howToPlay:
      "Study the top example grids to discover the visual transformation rule (shape, count, fill, rotation, or size), then pick the option that matches the exact same rule.",
    accentColor: "#ec4899",
  },
  {
    id: "bubbles",
    title: "Bubble Challenge",
    subtitle: "Evaluate & pop expressions strictly in ascending order",
    askedIn: "Cognizant, Accenture, TCS Digital",
    skillTested: "Rapid numerical comparison & accuracy under pressure",
    howToPlay:
      "Evaluate every mathematical expression inside the floating bubbles and click them in strict ascending order from smallest to largest.",
    accentColor: "#14b8a6",
  },
];

export interface LevelCompletion {
  stars: number;
  bestTimeSeconds: number;
  bestMoves?: number;
}

export type CognitiveProgressMap = Record<GameId, Record<number, LevelCompletion>>;

export type ExamRoundStatus = "passed" | "wrong" | "timeout";

export interface ExamRoundOutcome {
  status: ExamRoundStatus;
  stars: number;
  timeSeconds: number;
  summary: string;
}

export interface ExamSessionConfig {
  roundNumber: number;
  totalRounds: number;
  difficultyLabel: string;
  onStrictFinish: (outcome: ExamRoundOutcome) => void;
}

export interface ExamRoundRecord extends ExamRoundOutcome {
  gameId: GameId;
  gameTitle: string;
  levelUsed: number;
  rangeLabel: string;
}

export interface PlacementExamReport {
  id: string;
  completedAt: string;
  packId: string;
  packName: string;
  rangeId: string;
  rangeLabel: string;
  totalRounds: number;
  passedCount: number;
  scorePct: number;
  totalTimeSeconds: number;
  tabViolations: number;
  flaggedIntegrity: boolean;
  terminationReason?: string;
  rounds: ExamRoundRecord[];
}
