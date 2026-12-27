import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateBubblesLevel } from "../generators/bubbles";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface BubblesGameProps {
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

export function BubblesGame({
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
}: BubblesGameProps) {
  const puzzle = useMemo(() => generateBubblesLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [poppedIds, setPoppedIds] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [flashWrongId, setFlashWrongId] = useState<string | null>(null);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const [strictLocked, setStrictLocked] = useState(false);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setPoppedIds([]);
    setMistakes(0);
    setFlashWrongId(null);
    setWon(null);
    setStrictLocked(false);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const handleBubbleClick = (id: string) => {
    if (won || strictLocked || poppedIds.includes(id)) return;
    const expectedId = puzzle.sortedOrderIds[poppedIds.length];

    if (id === expectedId) {
      setFlashWrongId(null);
      const next = [...poppedIds, id];
      setPoppedIds(next);
      if (next.length === puzzle.bubbles.length) {
        const stars = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
        const winData: LevelWinStats = {
          stars,
          summary: `Ordered ${puzzle.bubbles.length} expressions with ${mistakes} mistake${mistakes === 1 ? "" : "s"}`,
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
    } else {
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setFlashWrongId(id);
      window.setTimeout(() => {
        setFlashWrongId((cur) => (cur === id ? null : cur));
      }, 450);
      if (examSessionConfig && nextMistakes >= 2) {
        setStrictLocked(true);
        examSessionConfig.onStrictFinish({
          status: "wrong",
          stars: 0,
          timeSeconds: elapsedRef.current,
          summary: `2 wrong bubble pops (${nextMistakes} errors)`,
        });
      }
    }
  };

  return (
    <GameShell
      meta={meta}
      level={level}
      completedLevels={completedLevels}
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
      examLimitSeconds={Math.max(25, 45 - Math.floor(level / 3))}
      examSessionConfig={examSessionConfig}
      strictEnded={strictLocked}
      extraHud={
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            Popped: {poppedIds.length}/{puzzle.bubbles.length}
          </Badge>
          <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
            Mistakes: {mistakes}
          </Badge>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-6 py-4">
        <p className="text-center text-xs text-muted-foreground">
          Evaluate all floating expressions and pop them strictly from <strong>Smallest → Largest</strong>.
        </p>

        <div className="flex max-w-2xl flex-wrap items-center justify-center gap-5 rounded-2xl border border-border/70 bg-slate-950/40 p-6">
          {puzzle.bubbles.map((bubble, idx) => {
            const popIndex = poppedIds.indexOf(bubble.id);
            const isPopped = popIndex >= 0;
            const isWrong = flashWrongId === bubble.id;
            const floatDur = 2.6 + (idx % 3) * 0.45;
            const floatAmp = idx % 2 === 0 ? -7 : 7;

            return (
              <motion.button
                key={bubble.id}
                type="button"
                disabled={isPopped || Boolean(won) || strictLocked}
                onClick={() => handleBubbleClick(bubble.id)}
                animate={
                  isPopped
                    ? { scale: 0.9, y: 0 }
                    : isWrong
                      ? { x: [-5, 5, -4, 4, 0] }
                      : { y: [0, floatAmp, 0] }
                }
                transition={
                  isPopped
                    ? { duration: 0.2 }
                    : isWrong
                      ? { duration: 0.3 }
                      : { repeat: Infinity, duration: floatDur, ease: "easeInOut" }
                }
                whileHover={!isPopped && !won ? { scale: 1.07 } : undefined}
                whileTap={!isPopped && !won ? { scale: 0.94 } : undefined}
                className={cn(
                  "flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 p-2 text-center font-mono transition-colors shadow-lg",
                  isPopped
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : isWrong
                      ? "border-destructive bg-destructive/25 text-destructive"
                      : "border-teal-400/60 bg-gradient-to-b from-teal-400/20 to-cyan-500/10 text-foreground hover:border-teal-300",
                )}
              >
                <span className="text-sm font-bold leading-tight">{bubble.expression}</span>
                {isPopped && (
                  <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-400">
                    <Check className="h-3 w-3" /> #{popIndex + 1} ({bubble.value})
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
