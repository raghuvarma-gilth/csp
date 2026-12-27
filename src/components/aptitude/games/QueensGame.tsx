import { useEffect, useMemo, useRef, useState } from "react";
import { Crown, Lightbulb, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  generateQueensLevel,
  QUEEN_REGION_COLORS,
  validateQueensPlacement,
} from "../generators/queens";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface QueensGameProps {
  meta: GameMeta;
  level: number;
  seedOverride?: number;
  examSessionConfig?: ExamSessionConfig;
  completedLevels: Record<number, LevelCompletion>;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBack: () => void;
  onSelectLevel: (lvl: number) => void;
  onWin: (level: number, stars: number, timeSeconds: number) => void;
}

type CellState = "empty" | "x" | "queen";

export function QueensGame({
  meta,
  level,
  seedOverride,
  examSessionConfig,
  completedLevels,
  isFullscreen,
  onToggleFullscreen,
  onBack,
  onSelectLevel,
  onWin,
}: QueensGameProps) {
  const puzzle = useMemo(() => generateQueensLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [board, setBoard] = useState<CellState[][]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    const fresh: CellState[][] = Array.from({ length: puzzle.size }, () =>
      Array.from({ length: puzzle.size }, () => "empty"),
    );
    for (const sq of puzzle.starterQueens) {
      fresh[sq.r][sq.c] = "queen";
    }
    setBoard(fresh);
    setHintsUsed(0);
    setWon(null);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const queensList = useMemo(() => {
    const list: { r: number; c: number }[] = [];
    board.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell === "queen") list.push({ r, c });
      }),
    );
    return list;
  }, [board]);

  const validation = useMemo(
    () =>
      board.length === puzzle.size
        ? validateQueensPlacement(puzzle.size, puzzle.regions, queensList)
        : { valid: false, conflicts: new Set<string>(), reason: "" },
    [board.length, puzzle.size, puzzle.regions, queensList],
  );

  const cycleCell = (r: number, c: number) => {
    if (won) return;
    if (puzzle.starterQueens.some((q) => q.r === r && q.c === c)) return;

    const nextBoard = board.map((row) => [...row]);
    const cur = nextBoard[r][c];
    nextBoard[r][c] = cur === "empty" ? "x" : cur === "x" ? "queen" : "empty";
    setBoard(nextBoard);

    const nextQueens: { r: number; c: number }[] = [];
    nextBoard.forEach((row, rr) =>
      row.forEach((cell, cc) => {
        if (cell === "queen") nextQueens.push({ r: rr, c: cc });
      }),
    );

    const check = validateQueensPlacement(puzzle.size, puzzle.regions, nextQueens);
    if (check.valid) {
      const stars = hintsUsed === 0 ? 3 : hintsUsed === 1 ? 2 : 1;
      const winData: LevelWinStats = {
        stars,
        summary: `${puzzle.size}×${puzzle.size} Queens solved • ${hintsUsed} hint${hintsUsed === 1 ? "" : "s"}`,
      };
      setWon(winData);
      onWin(level, stars, elapsedRef.current);
      examSessionConfig?.onStrictFinish({
        status: "passed",
        stars,
        timeSeconds: elapsedRef.current,
        summary: winData.summary,
      });
    }
  };

  const applyHint = () => {
    if (won) return;
    for (let r = 0; r < puzzle.size; r++) {
      const targetCol = puzzle.solution[r];
      if (board[r]?.[targetCol] !== "queen") {
        const nextBoard = board.map((row, rr) =>
          row.map((cell, cc) => {
            if (rr === r && cc === targetCol) return "queen";
            if (rr === r && cell === "queen") return "empty";
            return cell;
          }),
        );
        setBoard(nextBoard);
        setHintsUsed((h) => h + 1);

        const nextQueens: { r: number; c: number }[] = [];
        nextBoard.forEach((row, rr) =>
          row.forEach((cell, cc) => {
            if (cell === "queen") nextQueens.push({ r: rr, c: cc });
          }),
        );
        if (validateQueensPlacement(puzzle.size, puzzle.regions, nextQueens).valid) {
          const stars = 1;
          setWon({ stars, summary: `Solved with hints` });
          onWin(level, stars, elapsedRef.current);
        }
        return;
      }
    }
  };

  return (
    <GameShell
      meta={meta}
      level={level}
      completedLevels={completedLevels}
      examLimitSeconds={Math.max(65, 130 - Math.floor(level / 2))}
      examSessionConfig={examSessionConfig}
      won={won}
      resetToken={resetToken}
      isFullscreen={isFullscreen}
      onToggleFullscreen={onToggleFullscreen}
      onBack={onBack}
      onSelectLevel={onSelectLevel}
      onReset={() => setResetToken((t) => t + 1)}
      onTimeUpdate={(s) => {
        elapsedRef.current = s;
      }}
      extraHud={
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            Queens: {queensList.length}/{puzzle.size}
          </Badge>
          {!examSessionConfig && (
            <Button type="button" variant="outline" size="sm" onClick={applyHint} disabled={Boolean(won)} className="h-8 gap-1 text-xs">
              <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
              Hint
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-5">
        <p className="text-center text-xs text-muted-foreground">
          Tap once for <strong>×</strong> (mark empty), tap twice for a <strong>Queen</strong>. 1 Queen per row, column, & color — no touching Queens!
        </p>

        <div
          className="grid gap-1 rounded-2xl border border-border/80 bg-muted/20 p-2.5"
          style={{
            gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
            width: `min(100%, ${puzzle.size * 58}px)`,
          }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => {
              const regionId = puzzle.regions[r][c];
              const bg = QUEEN_REGION_COLORS[regionId % QUEEN_REGION_COLORS.length];
              const hasConflict = validation.conflicts.has(`${r},${c}`);
              const isLocked = puzzle.starterQueens.some((q) => q.r === r && q.c === c);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => cycleCell(r, c)}
                  className={cn(
                    "aspect-square rounded-lg border flex items-center justify-center transition-all",
                    hasConflict
                      ? "border-red-500 ring-2 ring-red-500/70"
                      : "border-white/15 hover:border-white/40",
                    isLocked && "cursor-not-allowed",
                  )}
                  style={{ backgroundColor: bg }}
                >
                  {cell === "queen" && (
                    <Crown
                      className={cn(
                        "h-5 w-5",
                        hasConflict ? "text-red-400" : "text-amber-300 drop-shadow",
                      )}
                    />
                  )}
                  {cell === "x" && <X className="h-4 w-4 text-foreground/45" />}
                </button>
              );
            }),
          )}
        </div>

        {!won && validation.conflicts.size > 0 && (
          <p className="text-xs font-medium text-destructive">{validation.reason}</p>
        )}
      </div>
    </GameShell>
  );
}
