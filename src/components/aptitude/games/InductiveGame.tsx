import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateInductiveLevel, type PatternFigure } from "../generators/inductive";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface InductiveGameProps {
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

function FigureSvg({ figure }: { figure: PatternFigure }) {
  const pid = useId().replace(/:/g, "");
  const fillVal =
    figure.fill === "solid"
      ? figure.color
      : figure.fill === "striped"
        ? `url(#stripe-${pid})`
        : "none";

  const positions =
    figure.count === 1
      ? [[50, 50]]
      : figure.count === 2
        ? [
            [32, 50],
            [68, 50],
          ]
        : figure.count === 3
          ? [
              [50, 30],
              [30, 68],
              [70, 68],
            ]
          : [
              [32, 32],
              [68, 32],
              [32, 68],
              [68, 68],
            ];

  const r = figure.count === 1 ? 26 : 14;

  return (
    <svg viewBox="0 0 100 100" className="h-20 w-20">
      <defs>
        <pattern id={`stripe-${pid}`} width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="6" stroke={figure.color} strokeWidth="3" />
        </pattern>
      </defs>

      {positions.map(([cx, cy], idx) => (
        <g key={idx} transform={`rotate(${figure.rotation} ${cx} ${cy})`}>
          {figure.shape === "circle" && (
            <circle cx={cx} cy={cy} r={r} fill={fillVal} stroke={figure.color} strokeWidth="3" />
          )}
          {figure.shape === "square" && (
            <rect
              x={cx - r}
              y={cy - r}
              width={r * 2}
              height={r * 2}
              fill={fillVal}
              stroke={figure.color}
              strokeWidth="3"
            />
          )}
          {figure.shape === "diamond" && (
            <polygon
              points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
              fill={fillVal}
              stroke={figure.color}
              strokeWidth="3"
            />
          )}
          {figure.shape === "triangle" && (
            <polygon
              points={`${cx},${cy - r} ${cx + r},${cy + r} ${cx - r},${cy + r}`}
              fill={fillVal}
              stroke={figure.color}
              strokeWidth="3"
            />
          )}
          {figure.shape === "hexagon" && (
            <polygon
              points={`${cx},${cy - r} ${cx + r * 0.87},${cy - r * 0.5} ${cx + r * 0.87},${cy + r * 0.5} ${cx},${cy + r} ${cx - r * 0.87},${cy + r * 0.5} ${cx - r * 0.87},${cy - r * 0.5}`}
              fill={fillVal}
              stroke={figure.color}
              strokeWidth="3"
            />
          )}
        </g>
      ))}
    </svg>
  );
}

export function InductiveGame({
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
}: InductiveGameProps) {
  const puzzle = useMemo(() => generateInductiveLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const [strictLocked, setStrictLocked] = useState(false);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setAttempts(0);
    setWrongIds([]);
    setWon(null);
    setStrictLocked(false);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const handlePick = (optId: string) => {
    if (won || strictLocked || wrongIds.includes(optId)) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (optId === puzzle.correctOptionId) {
      const stars = nextAttempts === 1 ? 3 : nextAttempts === 2 ? 2 : 1;
      const winData: LevelWinStats = {
        stars,
        summary: `Rule: ${puzzle.ruleSummary}`,
      };
      setWon(winData);
      onWin(level, stars, elapsedRef.current);
      examSessionConfig?.onStrictFinish({
        status: "passed",
        stars,
        timeSeconds: elapsedRef.current,
        summary: winData.summary,
      });
    } else {
      setWrongIds((prev) => [...prev, optId]);
      if (examSessionConfig) {
        setStrictLocked(true);
        examSessionConfig.onStrictFinish({
          status: "wrong",
          stars: 0,
          timeSeconds: elapsedRef.current,
          summary: `Wrong option selected (${puzzle.ruleSummary})`,
        });
      }
    }
  };

  return (
    <GameShell
      meta={meta}
      level={level}
      completedLevels={completedLevels}
      examLimitSeconds={Math.max(30, 50 - Math.floor(level / 3))}
      examSessionConfig={examSessionConfig}
      strictEnded={strictLocked}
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
        <Badge variant="outline" className="font-mono text-xs">
          Attempts: {attempts}
        </Badge>
      }
    >
      <div className="flex flex-col items-center gap-6 py-2">
        <p className="text-center text-xs text-muted-foreground">
          Discover the transformation from <strong>A → B</strong>, then apply the exact same rule to{" "}
          <strong>C → ?</strong>
        </p>

        {/* Matrix: Example Row + Prompt Row */}
        <div className="grid w-full max-w-xl gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-border/80 bg-muted/30 p-4">
            <div className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-background/60 p-2">
              <FigureSvg figure={puzzle.exampleA} />
              <span className="font-mono text-[10px] text-muted-foreground">A</span>
            </div>
            <ArrowRight className="h-5 w-5 text-primary shrink-0" />
            <div className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-background/60 p-2">
              <FigureSvg figure={puzzle.exampleB} />
              <span className="font-mono text-[10px] text-muted-foreground">B</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 rounded-2xl border border-primary/35 bg-primary/5 p-4">
            <div className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-background/60 p-2">
              <FigureSvg figure={puzzle.promptC} />
              <span className="font-mono text-[10px] text-muted-foreground">C</span>
            </div>
            <ArrowRight className="h-5 w-5 text-primary shrink-0" />
            <div className="flex h-24 w-24 items-center justify-center rounded-xl border-2 border-dashed border-primary/60 bg-background/40 font-mono text-2xl font-bold text-primary">
              ?
            </div>
          </div>
        </div>

        {/* 4 Option Cards */}
        <div className="grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
          {puzzle.options.map((opt, idx) => {
            const isCorrect = won && opt.id === puzzle.correctOptionId;
            const isWrong = wrongIds.includes(opt.id);

            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(won) || strictLocked || isWrong}
                onClick={() => handlePick(opt.id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-2xl border p-3 transition-all",
                  isCorrect
                    ? "border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/50"
                    : isWrong
                      ? "border-destructive/60 bg-destructive/10 opacity-45"
                      : "border-border/70 bg-card hover:border-primary/60 hover:-translate-y-0.5",
                )}
              >
                <FigureSvg figure={opt.figure} />
                <span className="font-mono text-xs text-muted-foreground">Option {idx + 1}</span>
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
