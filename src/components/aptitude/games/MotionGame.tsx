import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateMotionLevel, type MotionBlock, type MotionCellPos } from "../generators/motion";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { GameMeta, LevelCompletion } from "../types";

interface MotionGameProps {
  meta: GameMeta;
  level: number;
  completedLevels: Record<number, LevelCompletion>;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBack: () => void;
  onSelectLevel: (lvl: number) => void;
  onWin: (level: number, stars: number, timeSeconds: number, moves?: number) => void;
}

export function MotionGame({
  meta,
  level,
  completedLevels,
  isFullscreen,
  onToggleFullscreen,
  onBack,
  onSelectLevel,
  onWin,
}: MotionGameProps) {
  const puzzle = useMemo(() => generateMotionLevel(level), [level]);
  const [resetToken, setResetToken] = useState(0);
  const [ball, setBall] = useState<MotionCellPos>(puzzle.initialBall);
  const [blocks, setBlocks] = useState<MotionBlock[]>(puzzle.initialBlocks);
  const [selectedPiece, setSelectedPiece] = useState<number>(0); // 0 = ball, >0 = block id
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setBall(puzzle.initialBall);
    setBlocks(puzzle.initialBlocks);
    setSelectedPiece(0);
    setMoves(0);
    setWon(null);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const isCellOccupied = (r: number, c: number) => {
    if (puzzle.walls.some((w) => w.r === r && w.c === c)) return "wall";
    if (ball.r === r && ball.c === c) return "ball";
    const blk = blocks.find((b) => b.r === r && b.c === c);
    if (blk) return `block-${blk.id}`;
    return null;
  };

  const tryMoveTo = (nr: number, nc: number) => {
    if (won) return;
    if (nr < 0 || nr >= puzzle.rows || nc < 0 || nc >= puzzle.cols) return;
    if (isCellOccupied(nr, nc) !== null) return;

    const currentPos =
      selectedPiece === 0 ? ball : blocks.find((b) => b.id === selectedPiece);
    if (!currentPos) return;

    const dist = Math.abs(currentPos.r - nr) + Math.abs(currentPos.c - nc);
    if (dist !== 1) return;

    const nextMoves = moves + 1;
    setMoves(nextMoves);

    if (selectedPiece === 0) {
      const nextBall = { r: nr, c: nc };
      setBall(nextBall);
      if (nextBall.r === puzzle.target.r && nextBall.c === puzzle.target.c) {
        const stars =
          nextMoves <= puzzle.optimalMoves + 2 ? 3 : nextMoves <= puzzle.optimalMoves + 6 ? 2 : 1;
        const winData: LevelWinStats = {
          stars,
          summary: `Solved in ${nextMoves} moves (Par ${puzzle.optimalMoves})`,
        };
        setWon(winData);
        onWin(level, stars, elapsedRef.current, nextMoves);
      }
    } else {
      setBlocks((prev) =>
        prev.map((b) => (b.id === selectedPiece ? { ...b, r: nr, c: nc } : b)),
      );
    }
  };

  const moveSelectedDir = (dr: number, dc: number) => {
    const pos = selectedPiece === 0 ? ball : blocks.find((b) => b.id === selectedPiece);
    if (!pos) return;
    tryMoveTo(pos.r + dr, pos.c + dc);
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
            Moves: {moves}
          </Badge>
          <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
            Par: {puzzle.optimalMoves}
          </Badge>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-6">
        <p className="text-center text-xs text-muted-foreground">
          Select the <strong className="text-red-400">Red Ball</strong> or any colored block, then click an adjacent empty square (or use arrows below) to slide.
        </p>

        {/* Grid Board */}
        <div
          className="grid gap-2 rounded-2xl border border-border/80 bg-muted/30 p-3"
          style={{
            gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
            width: `min(100%, ${puzzle.cols * 68}px)`,
          }}
        >
          {Array.from({ length: puzzle.rows }).map((_, r) =>
            Array.from({ length: puzzle.cols }).map((__, c) => {
              const isWall = puzzle.walls.some((w) => w.r === r && w.c === c);
              const isTarget = puzzle.target.r === r && puzzle.target.c === c;
              const isBall = ball.r === r && ball.c === c;
              const blk = blocks.find((b) => b.r === r && b.c === c);
              const selPos =
                selectedPiece === 0 ? ball : blocks.find((b) => b.id === selectedPiece);
              const isAdjacentEmpty =
                !isWall &&
                !isBall &&
                !blk &&
                selPos !== undefined &&
                Math.abs(selPos.r - r) + Math.abs(selPos.c - c) === 1;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => {
                    if (isBall) setSelectedPiece(0);
                    else if (blk) setSelectedPiece(blk.id);
                    else if (isAdjacentEmpty) tryMoveTo(r, c);
                  }}
                  className={cn(
                    "relative aspect-square w-full rounded-xl border transition-all flex items-center justify-center",
                    isWall
                      ? "border-slate-700 bg-slate-800/90 cursor-not-allowed"
                      : isBall
                        ? cn(
                            "border-red-400/70 bg-red-500/20",
                            selectedPiece === 0 && "ring-2 ring-red-400 shadow-lg",
                          )
                        : blk
                          ? cn(
                              "border-white/20",
                              selectedPiece === blk.id && "ring-2 ring-white shadow-lg scale-[1.03]",
                            )
                          : isAdjacentEmpty
                            ? "border-primary/60 bg-primary/15 hover:bg-primary/25 cursor-pointer"
                            : "border-border/50 bg-background/60",
                  )}
                  style={blk ? { backgroundColor: `${blk.color}33`, borderColor: blk.color } : undefined}
                >
                  {isTarget && (
                    <span
                      className={cn(
                        "absolute inset-2 rounded-full border-2 border-dashed",
                        isBall ? "border-emerald-400 bg-emerald-500/20" : "border-emerald-400/70",
                      )}
                      title="Target hole"
                    />
                  )}

                  {isBall && (
                    <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white shadow-md">
                      <CircleDot className="h-4 w-4" />
                    </span>
                  )}

                  {blk && (
                    <span
                      className="h-7 w-7 rounded-md font-mono text-xs font-bold text-white flex items-center justify-center shadow"
                      style={{ backgroundColor: blk.color }}
                    >
                      {blk.id}
                    </span>
                  )}

                  {isWall && <span className="h-3 w-3 rounded-sm bg-slate-600" />}
                </button>
              );
            }),
          )}
        </div>

        {/* Directional Controls */}
        <div className="flex flex-col items-center gap-1.5">
          <Button type="button" variant="outline" size="icon" onClick={() => moveSelectedDir(-1, 0)} aria-label="Move up">
            <ArrowUp className="h-4 w-4" />
          </Button>
          <div className="flex gap-1.5">
            <Button type="button" variant="outline" size="icon" onClick={() => moveSelectedDir(0, -1)} aria-label="Move left">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => moveSelectedDir(1, 0)} aria-label="Move down">
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => moveSelectedDir(0, 1)} aria-label="Move right">
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
