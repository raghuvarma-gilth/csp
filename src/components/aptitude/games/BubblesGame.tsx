import { useEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateBubblesLevel } from "../generators/bubbles";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { GameMeta, LevelCompletion } from "../types";

interface BubblesGameProps {
  meta: GameMeta;
  level: number;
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
  completedLevels,
  isFullscreen,
  onToggleFullscreen,
  onBack,
  onSelectLevel,
  onWin,
}: BubblesGameProps) {
  const puzzle = useMemo(() => generateBubblesLevel(level), [level]);
  const [resetToken, setResetToken] = useState(0);
  const [poppedIds, setPoppedIds] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [flashWrongId, setFlashWrongId] = useState<string | null>(null);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setPoppedIds([]);
    setMistakes(0);
    setFlashWrongId(null);
    setWon(null);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const handleBubbleClick = (id: string) => {
    if (won || poppedIds.includes(id)) return;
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
      }
    } else {
      setMistakes((m) => m + 1);
      setFlashWrongId(id);
      window.setTimeout(() => {
        setFlashWrongId((cur) => (cur === id ? null : cur));
      }, 500);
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
          Evaluate all expressions and tap them strictly from <strong>Smallest → Largest</strong>.
        </p>

        <div className="flex max-w-2xl flex-wrap items-center justify-center gap-4">
          {puzzle.bubbles.map((bubble) => {
            const popIndex = poppedIds.indexOf(bubble.id);
            const isPopped = popIndex >= 0;
            const isWrong = flashWrongId === bubble.id;

            return (
              <button
                key={bubble.id}
                type="button"
                disabled={isPopped || Boolean(won)}
                onClick={() => handleBubbleClick(bubble.id)}
                className={cn(
                  "flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 p-2 text-center font-mono transition-all",
                  isPopped
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300 scale-95"
                    : isWrong
                      ? "border-destructive bg-destructive/20 text-destructive scale-95"
                      : "border-teal-400/50 bg-teal-500/10 text-foreground hover:border-teal-300 hover:bg-teal-500/20 hover:scale-105 shadow-md",
                )}
              >
                <span className="text-sm font-bold leading-tight">{bubble.expression}</span>
                {isPopped && (
                  <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-400">
                    <Check className="h-3 w-3" /> #{popIndex + 1} ({bubble.value})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
