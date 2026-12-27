import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateSwitchLevel } from "../generators/switch";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { GameMeta, LevelCompletion } from "../types";

interface SwitchGameProps {
  meta: GameMeta;
  level: number;
  completedLevels: Record<number, LevelCompletion>;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBack: () => void;
  onSelectLevel: (lvl: number) => void;
  onWin: (level: number, stars: number, timeSeconds: number) => void;
}

export function SwitchGame({
  meta,
  level,
  completedLevels,
  isFullscreen,
  onToggleFullscreen,
  onBack,
  onSelectLevel,
  onWin,
}: SwitchGameProps) {
  const puzzle = useMemo(() => generateSwitchLevel(level), [level]);
  const [resetToken, setResetToken] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [wrongOptId, setWrongOptId] = useState<string | null>(null);
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setAttempts(0);
    setWrongOptId(null);
    setSelectedOptId(null);
    setWon(null);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const handleChoose = (optId: string, code: number[]) => {
    if (won) return;
    const isMatch = code.every((v, idx) => v === puzzle.correctCode[idx]);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (isMatch) {
      setSelectedOptId(optId);
      setWrongOptId(null);
      const stars = nextAttempts === 1 ? 3 : nextAttempts === 2 ? 2 : 1;
      const winData: LevelWinStats = {
        stars,
        summary: `Solved on attempt ${nextAttempts} (${puzzle.layerCount} operator ${puzzle.layerCount === 1 ? "layer" : "layers"})`,
      };
      setWon(winData);
      onWin(level, stars, elapsedRef.current);
    } else {
      setWrongOptId(optId);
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
        <Badge variant="outline" className="font-mono text-xs">
          {puzzle.symbolCount} Symbols • {puzzle.layerCount} {puzzle.layerCount === 1 ? "Layer" : "Layers"}
        </Badge>
      }
    >
      <div className="flex flex-col items-center gap-6 py-2">
        <p className="text-center text-xs text-muted-foreground">
          Each box outputs positions using 1-based input indices (e.g. <code>2 1 3 4</code> swaps the 1st and 2nd symbols).
        </p>

        {/* Top Input Row */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex gap-2.5">
            {puzzle.topRow.map((sym, idx) => (
              <div
                key={idx}
                className="flex h-12 w-12 flex-col items-center justify-center rounded-xl border border-border bg-muted/40"
              >
                <span className="text-lg">{sym}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{idx + 1}</span>
              </div>
            ))}
          </div>

          {/* Operator Funnel Layers */}
          {puzzle.layers.map((layer, lIdx) => (
            <div key={lIdx} className="flex flex-col items-center gap-2">
              <ArrowDown className="h-4 w-4 text-muted-foreground" />
              <div
                className={cn(
                  "rounded-xl border px-5 py-2.5 font-mono text-sm font-bold tracking-widest",
                  layer === null
                    ? selectedOptId
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                      : "border-cyan-400/70 bg-cyan-500/15 text-cyan-300"
                    : "border-border/80 bg-card",
                )}
              >
                {layer === null
                  ? selectedOptId
                    ? puzzle.correctCode.join(" ")
                    : "?  ".repeat(puzzle.symbolCount).trim()
                  : layer.join(" ")}
              </div>
            </div>
          ))}

          <ArrowDown className="h-4 w-4 text-muted-foreground" />

          {/* Bottom Output Row */}
          <div className="flex gap-2.5">
            {puzzle.bottomRow.map((sym, idx) => (
              <div
                key={idx}
                className="flex h-12 w-12 flex-col items-center justify-center rounded-xl border border-primary/40 bg-primary/10"
              >
                <span className="text-lg">{sym}</span>
                <span className="font-mono text-[10px] text-primary">{idx + 1}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Options */}
        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          {puzzle.options.map((opt) => {
            const isCorrectChosen = selectedOptId === opt.id;
            const isWrongChosen = wrongOptId === opt.id;
            return (
              <Button
                key={opt.id}
                type="button"
                variant="outline"
                disabled={Boolean(won)}
                onClick={() => handleChoose(opt.id, opt.code)}
                className={cn(
                  "h-12 font-mono text-sm font-bold tracking-widest",
                  isCorrectChosen && "border-emerald-500 bg-emerald-500/20 text-emerald-300",
                  isWrongChosen && "border-destructive bg-destructive/15 text-destructive",
                )}
              >
                {opt.label}
              </Button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
