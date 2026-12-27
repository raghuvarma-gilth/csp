import { useEffect, useMemo, useRef, useState } from "react";
import { Delete } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { evaluateDigitTokens, generateDigitLevel } from "../generators/digit";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface DigitGameProps {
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

export function DigitGame({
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
}: DigitGameProps) {
  const puzzle = useMemo(() => generateDigitLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [inputs, setInputs] = useState<(number | null)[]>(() =>
    Array.from({ length: puzzle.slotCount }, () => null),
  );
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [mistakes, setMistakes] = useState(0);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setInputs(Array.from({ length: puzzle.slotCount }, () => null));
    setActiveSlot(0);
    setMistakes(0);
    setWrongMsg(null);
    setWon(null);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const currentVal = useMemo(
    () => evaluateDigitTokens(puzzle.tokens, inputs),
    [puzzle.tokens, inputs],
  );

  const handleDigitPress = (digit: number) => {
    if (won) return;
    if (inputs.some((v, idx) => idx !== activeSlot && v === digit)) return;

    const next = [...inputs];
    next[activeSlot] = digit;
    setInputs(next);
    setWrongMsg(null);

    const nextEmpty = next.findIndex((v) => v === null);
    if (nextEmpty >= 0) {
      setActiveSlot(nextEmpty);
    } else {
      const val = evaluateDigitTokens(puzzle.tokens, next);
      if (val === puzzle.target) {
        const stars = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
        const winData: LevelWinStats = {
          stars,
          summary: `Equation balanced to ${puzzle.target}`,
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
        setMistakes((m) => m + 1);
        setWrongMsg(`Evaluates to ${val ?? "?"} — target is ${puzzle.target}. Adjust your digits.`);
      }
    }
  };

  const clearSlot = (slotIdx: number) => {
    if (won) return;
    const next = [...inputs];
    next[slotIdx] = null;
    setInputs(next);
    setActiveSlot(slotIdx);
    setWrongMsg(null);
  };

  const usedSet = new Set(inputs.filter((v): v is number => v !== null));

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>();
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (won) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (/^[1-9]$/.test(e.key)) {
      e.preventDefault();
      handleDigitPress(Number(e.key));
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      if (inputs[activeSlot] !== null) {
        clearSlot(activeSlot);
      } else {
        const lastFilled = [...inputs].reverse().findIndex((v) => v !== null);
        if (lastFilled >= 0) {
          clearSlot(inputs.length - 1 - lastFilled);
        }
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandlerRef.current?.(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <GameShell
      meta={meta}
      level={level}
      completedLevels={completedLevels}
      examLimitSeconds={Math.max(35, 65 - Math.floor(level / 3))}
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
        <Badge variant="outline" className="font-mono text-xs">
          Target: {puzzle.target}
        </Badge>
      }
    >
      <div className="flex flex-col items-center gap-6 py-2">
        <p className="text-center text-xs text-muted-foreground">
          Fill each blank using digits <strong>1–9</strong> without repeating any digit.
        </p>

        {/* Equation Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-border/80 bg-muted/30 px-5 py-6">
          {puzzle.tokens.map((tok, i) => {
            if (tok.startsWith("{") && tok.endsWith("}")) {
              const slotIdx = Number(tok.slice(1, -1));
              const val = inputs[slotIdx];
              const isSelected = activeSlot === slotIdx && !won;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    if (val !== null) clearSlot(slotIdx);
                    else setActiveSlot(slotIdx);
                  }}
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-xl border font-mono text-lg font-bold transition-all",
                    isSelected
                      ? "border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/50 text-emerald-300"
                      : val !== null
                        ? "border-primary/50 bg-primary/15 text-foreground hover:border-destructive"
                        : "border-border bg-background/70 text-muted-foreground",
                  )}
                  title={val !== null ? "Click to clear digit" : "Select slot"}
                >
                  {val ?? "?"}
                </button>
              );
            }
            return (
              <span key={i} className="px-1 font-mono text-xl font-bold text-muted-foreground">
                {tok}
              </span>
            );
          })}

          <span className="px-2 font-mono text-xl font-bold text-muted-foreground">=</span>

          <div className="flex h-12 min-w-[3.5rem] items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 font-mono text-xl font-extrabold text-emerald-300">
            {puzzle.target}
          </div>
        </div>

        {wrongMsg ? (
          <p className="text-xs font-medium text-amber-400">{wrongMsg}</p>
        ) : (
          <p className="text-xs font-mono text-muted-foreground">
            Current value: {currentVal === null ? "—" : currentVal}
          </p>
        )}

        {/* Digit Keypad */}
        <div className="grid w-full max-w-xs grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
            const usedElsewhere = usedSet.has(d) && inputs[activeSlot] !== d;
            return (
              <Button
                key={d}
                type="button"
                variant="outline"
                disabled={usedElsewhere || Boolean(won)}
                onClick={() => handleDigitPress(d)}
                className="h-12 font-mono text-base font-bold"
              >
                {d}
              </Button>
            );
          })}
          <Button
            type="button"
            variant="ghost"
            disabled={Boolean(won)}
            onClick={() => clearSlot(activeSlot)}
            className="h-12"
            aria-label="Clear active slot"
          >
            <Delete className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </GameShell>
  );
}
