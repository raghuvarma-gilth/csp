import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  checkPipesConnected,
  generatePipesLevel,
  type PipeShape,
  type PipeTile,
} from "../generators/pipes";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface PipesGameProps {
  meta: GameMeta;
  level: number;
  seedOverride?: number;
  examSessionConfig?: ExamSessionConfig;
  completedLevels: Record<number, LevelCompletion>;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBack: () => void;
  onSelectLevel: (lvl: number) => void;
  onWin: (level: number, stars: number, timeSeconds: number, moves?: number) => void;
}

function PipeSvg({
  shape,
  rotation,
  powered,
  isSource,
  isTarget,
}: {
  shape: PipeShape;
  rotation: number;
  powered: boolean;
  isSource?: boolean;
  isTarget?: boolean;
}) {
  const stroke = isSource
    ? "#10b981"
    : isTarget
      ? powered
        ? "#10b981"
        : "#3b82f6"
      : powered
        ? "#22d3ee"
        : "#64748b";

  return (
    <svg
      viewBox="0 0 100 100"
      className={cn(
        "h-full w-full transition-transform duration-150",
        powered && !isSource && "drop-shadow-[0_0_6px_rgba(34,211,238,0.55)]",
      )}
      style={{ transform: `rotate(${rotation * 90}deg)` }}
    >
      {shape === "straight" && (
        <line x1="50" y1="0" x2="50" y2="100" stroke={stroke} strokeWidth="20" strokeLinecap="butt" />
      )}
      {shape === "elbow" && (
        <path
          d="M 50 0 L 50 50 L 100 50"
          fill="none"
          stroke={stroke}
          strokeWidth="20"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {shape === "tee" && (
        <>
          <line x1="50" y1="0" x2="50" y2="100" stroke={stroke} strokeWidth="20" />
          <line x1="50" y1="50" x2="100" y2="50" stroke={stroke} strokeWidth="20" />
        </>
      )}
      {shape === "end" && (
        <>
          <line x1="50" y1="50" x2="100" y2="50" stroke={stroke} strokeWidth="20" strokeLinecap="round" />
          <circle cx="50" cy="50" r="18" fill={stroke} />
        </>
      )}
    </svg>
  );
}

export function PipesGame({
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
}: PipesGameProps) {
  const puzzle = useMemo(() => generatePipesLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [tiles, setTiles] = useState<PipeTile[][]>(puzzle.tiles);
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setTiles(puzzle.tiles.map((row) => row.map((t) => ({ ...t }))));
    setMoves(0);
    setWon(null);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const { connected, powered } = useMemo(
    () => checkPipesConnected(tiles, puzzle.size),
    [tiles, puzzle.size],
  );

  const handleRotate = (r: number, c: number) => {
    if (won) return;
    const target = tiles[r]?.[c];
    if (!target || target.fixed) return;

    const nextTiles = tiles.map((row, rr) =>
      row.map((cell, cc) =>
        rr === r && cc === c ? { ...cell, rotation: (cell.rotation + 1) % 4 } : cell,
      ),
    );
    const nextMoves = moves + 1;
    setTiles(nextTiles);
    setMoves(nextMoves);

    const check = checkPipesConnected(nextTiles, puzzle.size);
    if (check.connected) {
      const par = puzzle.size * puzzle.size;
      const stars = nextMoves <= par ? 3 : nextMoves <= par * 1.6 ? 2 : 1;
      const winData: LevelWinStats = {
        stars,
        summary: `Flow connected in ${nextMoves} rotations`,
      };
      setWon(winData);
      onWin(level, stars, elapsedRef.current, nextMoves);
      examSessionConfig?.onStrictFinish({
        status: "passed",
        stars,
        timeSeconds: elapsedRef.current,
        summary: winData.summary,
      });
    }
  };

  return (
    <GameShell
      meta={meta}
      level={level}
      completedLevels={completedLevels}
      examLimitSeconds={Math.max(45, 95 - Math.floor(level / 2))}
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
            Rotations: {moves}
          </Badge>
          <Badge
            variant="outline"
            className={cn(
              "font-mono text-xs",
              connected ? "border-emerald-500/50 text-emerald-400" : "text-muted-foreground",
            )}
          >
            {connected ? "Connected" : `${powered.size} powered`}
          </Badge>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-5">
        <p className="text-center text-xs text-muted-foreground">
          Click any rotatable pipe tile to rotate it 90° clockwise until flow reaches the bottom-right{" "}
          <strong className="text-blue-400">Target</strong> from the top-left{" "}
          <strong className="text-emerald-400">Source</strong>.
        </p>

        <div
          className="grid gap-1.5 rounded-2xl border border-border/80 bg-slate-950/60 p-3"
          style={{
            gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
            width: `min(100%, ${puzzle.size * 66}px)`,
          }}
        >
          {tiles.map((row, r) =>
            row.map((tile, c) => {
              const isPow = powered.has(`${r},${c}`);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={tile.fixed || Boolean(won)}
                  onClick={() => handleRotate(r, c)}
                  className={cn(
                    "relative aspect-square rounded-xl border p-1 transition-colors",
                    tile.isSource
                      ? "border-emerald-500/70 bg-emerald-500/15"
                      : tile.isTarget
                        ? isPow
                          ? "border-emerald-500/70 bg-emerald-500/20"
                          : "border-blue-500/60 bg-blue-500/15"
                        : isPow
                          ? "border-cyan-400/50 bg-cyan-500/10"
                          : "border-border/50 bg-background/40 hover:border-primary/50",
                  )}
                  title={tile.isSource ? "Source" : tile.isTarget ? "Target Drain" : "Click to rotate"}
                >
                  <PipeSvg
                    shape={tile.shape}
                    rotation={tile.rotation}
                    powered={isPow}
                    isSource={tile.isSource}
                    isTarget={tile.isTarget}
                  />
                  {(tile.isSource || tile.isTarget) && (
                    <span className="pointer-events-none absolute bottom-1 right-1.5 rounded bg-black/60 px-1 font-mono text-[9px] font-bold text-white">
                      {tile.isSource ? "IN" : "OUT"}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </GameShell>
  );
}
