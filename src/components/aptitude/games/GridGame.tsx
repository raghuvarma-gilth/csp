import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateGridLevel } from "../generators/grid";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface GridGameProps {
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

type Phase = "memorize" | "symmetry" | "recall" | "failed";

export function GridGame({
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
}: GridGameProps) {
  const puzzle = useMemo(() => generateGridLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("memorize");
  const [recalled, setRecalled] = useState<number[]>([]);
  const [symScore, setSymScore] = useState({ correct: 0, total: 0 });
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const [failReason, setFailReason] = useState<string>("");
  const elapsedRef = useRef(0);

  useEffect(() => {
    setStepIdx(0);
    setPhase("memorize");
    setRecalled([]);
    setSymScore({ correct: 0, total: 0 });
    setWon(null);
    setFailReason("");
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  useEffect(() => {
    if (phase !== "memorize" || won) return;
    const timer = window.setTimeout(() => {
      setPhase("symmetry");
    }, puzzle.flashDurationMs);
    return () => window.clearTimeout(timer);
  }, [phase, stepIdx, puzzle.flashDurationMs, won]);

  const handleSymmetryAnswer = (ansSymmetric: boolean) => {
    const check = puzzle.symmetryChecks[stepIdx];
    const isCorrect = check.isSymmetric === ansSymmetric;
    setSymScore((s) => ({
      correct: s.correct + (isCorrect ? 1 : 0),
      total: s.total + 1,
    }));

    if (stepIdx + 1 < puzzle.dotCount) {
      setStepIdx((i) => i + 1);
      setPhase("memorize");
    } else {
      setPhase("recall");
    }
  };

  const handleRecallCell = (cellIdx: number) => {
    if (phase !== "recall" || won) return;
    if (recalled.includes(cellIdx)) return;

    const expectedIdx = puzzle.dotSequence[recalled.length];
    if (cellIdx !== expectedIdx) {
      const msg = examSessionConfig
        ? `Dot #${recalled.length + 1} recall missed.`
        : `Step ${recalled.length + 1} missed! Click Reset to replay this exact sequence.`;
      setFailReason(msg);
      setPhase("failed");
      examSessionConfig?.onStrictFinish({
        status: "wrong",
        stars: 0,
        timeSeconds: elapsedRef.current,
        summary: msg,
      });
      return;
    }

    const next = [...recalled, cellIdx];
    setRecalled(next);
    if (next.length === puzzle.dotCount) {
      const symAcc = symScore.total > 0 ? symScore.correct / symScore.total : 1;
      const stars = symAcc === 1 ? 3 : symAcc >= 0.6 ? 2 : 1;
      const winData: LevelWinStats = {
        stars,
        summary: `Recalled all ${puzzle.dotCount} dots • Symmetry ${symScore.correct}/${symScore.total}`,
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

  const activeDot = phase === "memorize" ? puzzle.dotSequence[stepIdx] : -1;
  const activeSym = puzzle.symmetryChecks[stepIdx];

  return (
    <GameShell
      meta={meta}
      level={level}
      completedLevels={completedLevels}
      won={won}
      resetToken={resetToken}
      examSessionConfig={examSessionConfig}
      strictEnded={phase === "failed"}
      isFullscreen={isFullscreen}
      onToggleFullscreen={onToggleFullscreen}
      onBack={onBack}
      onSelectLevel={onSelectLevel}
      onReset={() => setResetToken((t) => t + 1)}
      onTimeUpdate={(s) => {
        elapsedRef.current = s;
      }}
      extraHud={
        <Badge variant="outline" className="font-mono text-xs">
          Dots: {puzzle.dotCount} • Step {Math.min(stepIdx + 1, puzzle.dotCount)}/{puzzle.dotCount}
        </Badge>
      }
    >
      <div className="flex flex-col items-center gap-6 py-2">
        {phase === "memorize" && (
          <>
            <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
              <Sparkles className="h-4 w-4" />
              Memorize dot #{stepIdx + 1} of {puzzle.dotCount}…
            </p>
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-muted">
              <div
                key={`flash-${stepIdx}-${resetToken}`}
                className="h-full bg-violet-500"
                style={{
                  animation: `shrinkWidth ${puzzle.flashDurationMs}ms linear forwards`,
                }}
              />
            </div>
            <style>{`@keyframes shrinkWidth { from { width: 100%; } to { width: 0%; } }`}</style>
            <div
              className="grid gap-2 rounded-2xl border border-border/70 bg-muted/30 p-3"
              style={{
                gridTemplateColumns: `repeat(${puzzle.gridSize}, minmax(0, 1fr))`,
                width: `min(100%, ${puzzle.gridSize * 64}px)`,
              }}
            >
              {Array.from({ length: puzzle.gridSize * puzzle.gridSize }).map((_, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "aspect-square rounded-xl border transition-all flex items-center justify-center",
                    idx === activeDot
                      ? "border-violet-400 bg-violet-500/30 shadow-[0_0_20px_rgba(139,92,246,0.4)]"
                      : "border-border/50 bg-background/60",
                  )}
                >
                  {idx === activeDot && <span className="h-5 w-5 rounded-full bg-violet-400" />}
                </div>
              ))}
            </div>
          </>
        )}

        {phase === "symmetry" && activeSym && (
          <div className="flex w-full max-w-md flex-col items-center gap-5">
            <p className="text-center text-sm font-medium">
              Are these two shapes <strong>mirror-symmetric</strong> across the center line?
            </p>

            <div className="flex items-center justify-center gap-4 rounded-2xl border border-border/70 bg-muted/20 p-5">
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${activeSym.patternSize}, 26px)` }}
              >
                {activeSym.leftGrid.flat().map((lit, i) => (
                  <div
                    key={i}
                    className={cn(
                      "h-[26px] w-[26px] rounded-md border",
                      lit ? "border-cyan-400 bg-cyan-500/60" : "border-border/40 bg-background/50",
                    )}
                  />
                ))}
              </div>

              <div className="h-24 w-0.5 bg-border" />

              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${activeSym.patternSize}, 26px)` }}
              >
                {activeSym.rightGrid.flat().map((lit, i) => (
                  <div
                    key={i}
                    className={cn(
                      "h-[26px] w-[26px] rounded-md border",
                      lit ? "border-cyan-400 bg-cyan-500/60" : "border-border/40 bg-background/50",
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="flex w-full max-w-xs gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1 gap-2 border-emerald-500/40 hover:bg-emerald-500/15"
                onClick={() => handleSymmetryAnswer(true)}
              >
                <Check className="h-4 w-4 text-emerald-400" />
                Symmetric (Yes)
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1 gap-2 border-rose-500/40 hover:bg-rose-500/15"
                onClick={() => handleSymmetryAnswer(false)}
              >
                <X className="h-4 w-4 text-rose-400" />
                Different (No)
              </Button>
            </div>
          </div>
        )}

        {(phase === "recall" || phase === "failed") && (
          <>
            <p className="text-center text-sm font-medium">
              {phase === "failed" ? (
                <span className="text-destructive">{failReason}</span>
              ) : won ? (
                <span className="text-emerald-400">Perfect spatial recall!</span>
              ) : (
                `Tap all ${puzzle.dotCount} dot positions in order (${recalled.length}/${puzzle.dotCount})`
              )}
            </p>

            <div
              className="grid gap-2 rounded-2xl border border-border/70 bg-muted/30 p-3"
              style={{
                gridTemplateColumns: `repeat(${puzzle.gridSize}, minmax(0, 1fr))`,
                width: `min(100%, ${puzzle.gridSize * 64}px)`,
              }}
            >
              {Array.from({ length: puzzle.gridSize * puzzle.gridSize }).map((_, idx) => {
                const orderIdx = recalled.indexOf(idx);
                const isRevealed = phase === "failed" && puzzle.dotSequence.includes(idx);

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={phase !== "recall" || Boolean(won)}
                    onClick={() => handleRecallCell(idx)}
                    className={cn(
                      "aspect-square rounded-xl border transition-all flex items-center justify-center font-mono text-sm font-bold",
                      orderIdx >= 0
                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-300"
                        : isRevealed
                          ? "border-amber-400/70 bg-amber-500/20 text-amber-300"
                          : "border-border/50 bg-background/60 hover:border-primary/60 hover:bg-primary/10",
                    )}
                  >
                    {orderIdx >= 0
                      ? orderIdx + 1
                      : isRevealed
                        ? puzzle.dotSequence.indexOf(idx) + 1
                        : ""}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </GameShell>
  );
}
