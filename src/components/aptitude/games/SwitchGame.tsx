import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { applySwitchPermutation, generateSwitchLevel } from "../generators/switch";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface SwitchGameProps {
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

const SYMBOL_COLOR: Record<string, string> = {
  "▲": "#f97316",
  "●": "#ef4444",
  "■": "#3b82f6",
  "◆": "#10b981",
  "★": "#eab308",
  "✚": "#a855f7",
};

/** Draws SVG routing wires between top positions (0..n-1) and permuted output positions */
function SwitchWiringSvg({ perm }: { perm: number[] }) {
  const n = perm.length;
  return (
    <svg viewBox={`0 0 ${n * 100} 36`} className="h-8 w-full max-w-[360px]" preserveAspectRatio="none">
      {perm.map((srcOneBased, destIdx) => {
        const x1 = (srcOneBased - 0.5) * 100;
        const x2 = (destIdx + 0.5) * 100;
        return (
          <path
            key={destIdx}
            d={`M ${x1} 0 C ${x1} 18, ${x2} 18, ${x2} 36`}
            fill="none"
            stroke="rgba(6, 182, 212, 0.45)"
            strokeWidth="3"
          />
        );
      })}
    </svg>
  );
}

export function SwitchGame({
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
}: SwitchGameProps) {
  const puzzle = useMemo(() => generateSwitchLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [wrongOptId, setWrongOptId] = useState<string | null>(null);
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<number[] | null>(null);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const [strictLocked, setStrictLocked] = useState(false);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setAttempts(0);
    setWrongOptId(null);
    setSelectedOptId(null);
    setHoveredCode(null);
    setWon(null);
    setStrictLocked(false);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const handleChoose = (optId: string, code: number[]) => {
    if (won || strictLocked) return;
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
      examSessionConfig?.onStrictFinish({
        status: "passed",
        stars,
        timeSeconds: elapsedRef.current,
        summary: winData.summary,
      });
    } else {
      setWrongOptId(optId);
      if (examSessionConfig) {
        setStrictLocked(true);
        examSessionConfig.onStrictFinish({
          status: "wrong",
          stars: 0,
          timeSeconds: elapsedRef.current,
          summary: `Incorrect operator code (expected ${puzzle.correctCode.join(" ")})`,
        });
      }
    }
  };

  // Compute live trace preview when hovering an option
  const previewFinalRow = useMemo(() => {
    if (!hoveredCode || won) return null;
    let cur = [...puzzle.topRow];
    for (let i = 0; i < puzzle.layers.length; i++) {
      const code = puzzle.layers[i] ?? hoveredCode;
      cur = applySwitchPermutation(cur, code);
    }
    return cur;
  }, [hoveredCode, won, puzzle]);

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
      examLimitSeconds={Math.max(35, 65 - Math.floor(level / 3))}
      examSessionConfig={examSessionConfig}
      strictEnded={strictLocked}
      extraHud={
        <Badge variant="outline" className="font-mono text-xs">
          {puzzle.symbolCount} Symbols • {puzzle.layerCount} {puzzle.layerCount === 1 ? "Layer" : "Layers"}
        </Badge>
      }
    >
      <div className="flex flex-col items-center gap-5 py-2">
        <p className="text-center text-xs text-muted-foreground">
          Each gate outputs positions using 1-based indices (e.g. <code>2 1 3 4</code> swaps slots 1 and 2). Find the missing <code>?</code> code.
        </p>

        {/* Visual Funnel */}
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-slate-950/40 px-6 py-5">
          {/* Top Input Row */}
          <div className="flex gap-2.5">
            {puzzle.topRow.map((sym, idx) => (
              <div
                key={idx}
                className="flex h-12 w-12 flex-col items-center justify-center rounded-xl border border-white/10 bg-[#151722]"
              >
                <span className="text-lg" style={{ color: SYMBOL_COLOR[sym] || "#fff" }}>
                  {sym}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">{idx + 1}</span>
              </div>
            ))}
          </div>

          {/* Layers with live wire traces */}
          {puzzle.layers.map((layer, lIdx) => {
            const activeCode = layer ?? (selectedOptId ? puzzle.correctCode : hoveredCode);
            return (
              <div key={lIdx} className="flex w-full flex-col items-center gap-1">
                {activeCode ? (
                  <SwitchWiringSvg perm={activeCode} />
                ) : (
                  <ArrowDown className="my-1.5 h-4 w-4 text-cyan-400" />
                )}
                <div
                  className={cn(
                    "rounded-xl border px-5 py-2 font-mono text-sm font-bold tracking-widest",
                    layer === null
                      ? selectedOptId
                        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                        : "border-cyan-400/70 bg-cyan-500/15 text-cyan-300"
                      : "border-white/10 bg-[#181b28] text-foreground",
                  )}
                >
                  {layer === null
                    ? selectedOptId
                      ? puzzle.correctCode.join(" ")
                      : hoveredCode
                        ? hoveredCode.join(" ")
                        : "?  ".repeat(puzzle.symbolCount).trim()
                    : layer.join(" ")}
                </div>
              </div>
            );
          })}

          <ArrowDown className="my-1 h-4 w-4 text-muted-foreground" />

          {/* Bottom Target Row */}
          <div className="flex gap-2.5">
            {puzzle.bottomRow.map((sym, idx) => (
              <div
                key={idx}
                className="flex h-12 w-12 flex-col items-center justify-center rounded-xl border border-primary/50 bg-primary/10"
              >
                <span className="text-lg" style={{ color: SYMBOL_COLOR[sym] || "#fff" }}>
                  {sym}
                </span>
                <span className="font-mono text-[10px] text-primary">{idx + 1}</span>
              </div>
            ))}
          </div>

          {previewFinalRow && (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              Preview output: {previewFinalRow.join("  ")}
            </p>
          )}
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
                disabled={Boolean(won) || strictLocked}
                onMouseEnter={() => !examSessionConfig && setHoveredCode(opt.code)}
                onMouseLeave={() => !examSessionConfig && setHoveredCode(null)}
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
