import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateMotionLevel, type MotionBlock, type MotionCellPos } from "../generators/motion";
import { GameShell, type LevelWinStats } from "./GameShell";
import type { ExamSessionConfig, GameMeta, LevelCompletion } from "../types";

interface MotionGameProps {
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

interface MoveSnapshot {
  ball: MotionCellPos;
  blocks: MotionBlock[];
}

export function MotionGame({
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
}: MotionGameProps) {
  const puzzle = useMemo(() => generateMotionLevel(level, seedOverride), [level, seedOverride]);
  const [resetToken, setResetToken] = useState(0);
  const [ball, setBall] = useState<MotionCellPos>(puzzle.initialBall);
  const [blocks, setBlocks] = useState<MotionBlock[]>(puzzle.initialBlocks);
  const [history, setHistory] = useState<MoveSnapshot[]>([]);
  const [selectedPiece, setSelectedPiece] = useState<number>(0); // 0 = player cube, 1..N = bar id
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState<LevelWinStats | null>(null);
  const elapsedRef = useRef(0);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pieceId: number;
    startX: number;
    startY: number;
    originR: number;
    originC: number;
    originBall: MotionCellPos;
    originBlocks: MotionBlock[];
    minCoord: number;
    maxCoord: number;
    baseCoord: number;
    lastCoord: number;
  } | null>(null);

  useEffect(() => {
    setBall(puzzle.initialBall);
    setBlocks(puzzle.initialBlocks.map((b) => ({ ...b })));
    setHistory([]);
    setSelectedPiece(0);
    setMoves(0);
    setWon(null);
    elapsedRef.current = 0;
  }, [puzzle, resetToken]);

  const occupiedOwner = useCallback(
    (curBall: MotionCellPos, curBlocks: MotionBlock[], r: number, c: number): number => {
      if (r < 0 || r >= puzzle.rows || c < 0 || c >= puzzle.cols) return -3;
      if (puzzle.walls.some((w) => w.r === r && w.c === c)) return -2;
      if (curBall.r === r && curBall.c === c) return 0;
      for (const b of curBlocks) {
        if (b.orientation === "h" && r === b.r && c >= b.c && c < b.c + b.length) return b.id;
        if (b.orientation === "v" && c === b.c && r >= b.r && r < b.r + b.length) return b.id;
      }
      return -1;
    },
    [puzzle.rows, puzzle.cols, puzzle.walls],
  );

  const commitMove = useCallback(
    (nextBall: MotionCellPos, nextBlocks: MotionBlock[]) => {
      setHistory((prev) => [...prev, { ball, blocks: blocks.map((b) => ({ ...b })) }]);
      const nextMoves = moves + 1;
      setBall(nextBall);
      setBlocks(nextBlocks);
      setMoves(nextMoves);

      if (nextBall.r === puzzle.target.r && nextBall.c === puzzle.target.c) {
        const stars =
          nextMoves <= puzzle.optimalMoves + 3
            ? 3
            : nextMoves <= puzzle.optimalMoves + 8
              ? 2
              : 1;
        const winData: LevelWinStats = {
          stars,
          summary: `Solved in ${nextMoves} moves (Optimal ${puzzle.optimalMoves})`,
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
    },
    [ball, blocks, moves, puzzle.target.r, puzzle.target.c, puzzle.optimalMoves, onWin, level, examSessionConfig],
  );

  /** Range of valid starting coords along the selected bar's axis, or orthogonal adjacent cells for player */
  const validTargets = useMemo(() => {
    if (won) return new Set<string>();
    const set = new Set<string>();

    if (selectedPiece === 0) {
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nr = ball.r + dr;
        const nc = ball.c + dc;
        if (occupiedOwner(ball, blocks, nr, nc) === -1) {
          set.add(`${nr},${nc}`);
        }
      }
      return set;
    }

    const blk = blocks.find((b) => b.id === selectedPiece);
    if (!blk) return set;

    if (blk.orientation === "h") {
      for (let c = blk.c - 1; c >= 0; c--) {
        if (occupiedOwner(ball, blocks, blk.r, c) !== -1) break;
        set.add(`${blk.r},${c}`);
      }
      for (let c = blk.c + 1; c + blk.length <= puzzle.cols; c++) {
        const tailC = c + blk.length - 1;
        if (occupiedOwner(ball, blocks, blk.r, tailC) !== -1) break;
        set.add(`${blk.r},${tailC}`);
      }
    } else {
      for (let r = blk.r - 1; r >= 0; r--) {
        if (occupiedOwner(ball, blocks, r, blk.c) !== -1) break;
        set.add(`${r},${blk.c}`);
      }
      for (let r = blk.r + 1; r + blk.length <= puzzle.rows; r++) {
        const tailR = r + blk.length - 1;
        if (occupiedOwner(ball, blocks, tailR, blk.c) !== -1) break;
        set.add(`${tailR},${blk.c}`);
      }
    }
    return set;
  }, [won, selectedPiece, ball, blocks, occupiedOwner, puzzle.rows, puzzle.cols]);

  const moveSelectedByDelta = useCallback(
    (dr: number, dc: number) => {
      if (won) return;
      if (selectedPiece === 0) {
        const nr = ball.r + dr;
        const nc = ball.c + dc;
        if (occupiedOwner(ball, blocks, nr, nc) === -1) {
          commitMove({ r: nr, c: nc }, blocks);
        }
        return;
      }

      const blk = blocks.find((b) => b.id === selectedPiece);
      if (!blk) return;

      if (blk.orientation === "h" && dr === 0 && dc !== 0) {
        const checkC = dc < 0 ? blk.c - 1 : blk.c + blk.length;
        if (occupiedOwner(ball, blocks, blk.r, checkC) === -1) {
          const nextBlocks = blocks.map((b) =>
            b.id === blk.id ? { ...b, c: blk.c + (dc < 0 ? -1 : 1) } : b,
          );
          commitMove(ball, nextBlocks);
        }
      } else if (blk.orientation === "v" && dc === 0 && dr !== 0) {
        const checkR = dr < 0 ? blk.r - 1 : blk.r + blk.length;
        if (occupiedOwner(ball, blocks, checkR, blk.c) === -1) {
          const nextBlocks = blocks.map((b) =>
            b.id === blk.id ? { ...b, r: blk.r + (dr < 0 ? -1 : 1) } : b,
          );
          commitMove(ball, nextBlocks);
        }
      }
    },
    [won, selectedPiece, ball, blocks, occupiedOwner, commitMove],
  );

  // Keyboard arrow / WASD support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (won) return;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        moveSelectedByDelta(-1, 0);
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        moveSelectedByDelta(1, 0);
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        moveSelectedByDelta(0, -1);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        moveSelectedByDelta(0, 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [won, moveSelectedByDelta]);

  const handleEmptyCellClick = (r: number, c: number) => {
    if (won || !validTargets.has(`${r},${c}`)) return;

    if (selectedPiece === 0) {
      commitMove({ r, c }, blocks);
      return;
    }

    const blk = blocks.find((b) => b.id === selectedPiece);
    if (!blk) return;

    if (blk.orientation === "h" && r === blk.r) {
      const nextC = c < blk.c ? c : c - blk.length + 1;
      const nextBlocks = blocks.map((b) => (b.id === blk.id ? { ...b, c: nextC } : b));
      commitMove(ball, nextBlocks);
    } else if (blk.orientation === "v" && c === blk.c) {
      const nextR = r < blk.r ? r : r - blk.length + 1;
      const nextBlocks = blocks.map((b) => (b.id === blk.id ? { ...b, r: nextR } : b));
      commitMove(ball, nextBlocks);
    }
  };

  const startDrag = (pieceId: number, e: React.PointerEvent, originR: number, originC: number) => {
    if (won) return;
    e.stopPropagation();
    setSelectedPiece(pieceId);

    let minCoord = pieceId === 0 ? originC : originC;
    let maxCoord = minCoord;

    if (pieceId !== 0) {
      const blk = blocks.find((b) => b.id === pieceId);
      if (!blk) return;
      if (blk.orientation === "h") {
        minCoord = blk.c;
        maxCoord = blk.c;
        for (let c = blk.c - 1; c >= 0; c--) {
          if (occupiedOwner(ball, blocks, blk.r, c) !== -1) break;
          minCoord = c;
        }
        for (let c = blk.c + 1; c + blk.length <= puzzle.cols; c++) {
          if (occupiedOwner(ball, blocks, blk.r, c + blk.length - 1) !== -1) break;
          maxCoord = c;
        }
      } else {
        minCoord = blk.r;
        maxCoord = blk.r;
        for (let r = blk.r - 1; r >= 0; r--) {
          if (occupiedOwner(ball, blocks, r, blk.c) !== -1) break;
          minCoord = r;
        }
        for (let r = blk.r + 1; r + blk.length <= puzzle.rows; r++) {
          if (occupiedOwner(ball, blocks, r + blk.length - 1, blk.c) !== -1) break;
          maxCoord = r;
        }
      }
    }

    const baseCoord =
      pieceId === 0
        ? 0
        : blocks.find((b) => b.id === pieceId)?.orientation === "h"
          ? originC
          : originR;

    dragRef.current = {
      pieceId,
      startX: e.clientX,
      startY: e.clientY,
      originR,
      originC,
      originBall: { ...ball },
      originBlocks: blocks.map((b) => ({ ...b })),
      minCoord,
      maxCoord,
      baseCoord,
      lastCoord: baseCoord,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !boardRef.current || won) return;
    const rect = boardRef.current.getBoundingClientRect();
    const cellW = rect.width / puzzle.cols;
    const cellH = rect.height / puzzle.rows;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.pieceId === 0) {
      if (Math.abs(dx) > cellW * 0.45 && Math.abs(dx) >= Math.abs(dy)) {
        const dc = dx > 0 ? 1 : -1;
        dragRef.current = null;
        moveSelectedByDelta(0, dc);
      } else if (Math.abs(dy) > cellH * 0.45 && Math.abs(dy) > Math.abs(dx)) {
        const dr = dy > 0 ? 1 : -1;
        dragRef.current = null;
        moveSelectedByDelta(dr, 0);
      }
      return;
    }

    const blk = drag.originBlocks.find((b) => b.id === drag.pieceId);
    if (!blk) return;

    const stepDelta = Math.round(blk.orientation === "h" ? dx / cellW : dy / cellH);
    const targetCoord = Math.max(drag.minCoord, Math.min(drag.maxCoord, drag.baseCoord + stepDelta));

    if (targetCoord === drag.lastCoord) return;
    drag.lastCoord = targetCoord;

    const updatedBlocks = drag.originBlocks.map((b) =>
      b.id === blk.id
        ? b.orientation === "h"
          ? { ...b, c: targetCoord }
          : { ...b, r: targetCoord }
        : b,
    );
    setBlocks(updatedBlocks);
  };

  const endDrag = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.pieceId === 0) return;
    if (drag.lastCoord !== drag.baseCoord) {
      setHistory((prev) => [
        ...prev,
        { ball: drag.originBall, blocks: drag.originBlocks },
      ]);
      setMoves((m) => m + 1);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || won) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBall(prev.ball);
    setBlocks(prev.blocks);
    setMoves((m) => Math.max(0, m - 1));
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
      examLimitSeconds={Math.max(55, 110 - Math.floor(level / 2))}
      examSessionConfig={examSessionConfig}
      onTimeUpdate={(s) => {
        elapsedRef.current = s;
      }}
      extraHud={
        <div className="flex items-center gap-2">
          {!examSessionConfig && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUndo}
              disabled={history.length === 0 || Boolean(won)}
              className="h-8 gap-1 text-xs"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </Button>
          )}
          <Badge variant="outline" className="font-mono text-xs border-amber-500/40 text-amber-400">
            Goal: R{puzzle.target.r + 1}·C{puzzle.target.c + 1}
          </Badge>
          <Badge variant="outline" className="font-mono text-xs">
            Moves: {moves}
          </Badge>
          {!examSessionConfig && (
            <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
              Optimal: {puzzle.optimalMoves}
            </Badge>
          )}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-5">
        <p className="text-center text-xs text-muted-foreground">
          Drag or click bars along their groove to clear a path, and guide the{" "}
          <strong className="text-orange-400">orange cube</strong> to the golden{" "}
          <strong className="text-amber-400">GOAL</strong>. Arrow keys / WASD also move the selected piece.
        </p>

        {/* Capgemini-style Dark Slate Board */}
        <div
          className="w-full rounded-2xl border border-white/10 bg-[#0d0e12] p-3 shadow-2xl select-none touch-none"
          style={{ maxWidth: `${puzzle.cols * 72 + 24}px` }}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
        >
          <div
            ref={boardRef}
            className="relative w-full"
            style={{ aspectRatio: `${puzzle.cols} / ${puzzle.rows}` }}
          >
            {/* Base Empty Grid Cells + Walls + Goal */}
            <div
              className="grid h-full w-full gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${puzzle.rows}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: puzzle.rows }).map((_, r) =>
                Array.from({ length: puzzle.cols }).map((__, c) => {
                  const isWall = puzzle.walls.some((w) => w.r === r && w.c === c);
                  const isTarget = puzzle.target.r === r && puzzle.target.c === c;
                  const isReachable = validTargets.has(`${r},${c}`);

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={!isReachable}
                      onClick={() => handleEmptyCellClick(r, c)}
                      className={cn(
                        "relative flex h-full w-full items-center justify-center rounded-lg border transition-colors",
                        isWall
                          ? "border-white/10 bg-[#23242b] shadow-inner cursor-not-allowed"
                          : isTarget
                            ? "border-amber-500/80 bg-amber-950/20"
                            : isReachable
                              ? "border-amber-400/50 bg-amber-400/10 hover:bg-amber-400/20 cursor-pointer"
                              : "border-white/[0.04] bg-[#16171d] cursor-default",
                      )}
                    >
                      {isWall && (
                        <span className="h-3 w-3 rounded-[2px] border border-white/35" />
                      )}

                      {isTarget && (
                        <div className="pointer-events-none flex flex-col items-center justify-center gap-0.5">
                          <div
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-md border-2 border-amber-400 bg-black/70 shadow-[0_0_12px_rgba(251,191,36,0.45)] sm:h-8 sm:w-8",
                              isReachable && "ring-2 ring-amber-300 animate-pulse",
                            )}
                          >
                            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
                          </div>
                          <span className="font-mono text-[8px] font-extrabold tracking-wider text-amber-400">
                            GOAL
                          </span>
                        </div>
                      )}

                      {isReachable && !isTarget && (
                        <span className="h-2 w-2 rounded-full bg-amber-400/70" />
                      )}
                    </button>
                  );
                }),
              )}
            </div>

            {/* Oriented Multi-Cell Sliding Bars (pixel-exact alignment with 6px grid gaps) */}
            {blocks.map((blk) => {
              const isSelected = selectedPiece === blk.id;
              const lenX = blk.orientation === "h" ? blk.length : 1;
              const lenY = blk.orientation === "v" ? blk.length : 1;
              const totalGapX = (puzzle.cols - 1) * 6;
              const totalGapY = (puzzle.rows - 1) * 6;

              return (
                <div
                  key={blk.id}
                  onPointerDown={(e) => startDrag(blk.id, e, blk.r, blk.c)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPiece(blk.id);
                  }}
                  style={{
                    position: "absolute",
                    left: `calc((100% - ${totalGapX}px) * ${blk.c / puzzle.cols} + ${blk.c * 6}px)`,
                    top: `calc((100% - ${totalGapY}px) * ${blk.r / puzzle.rows} + ${blk.r * 6}px)`,
                    width: `calc((100% - ${totalGapX}px) * ${lenX / puzzle.cols} + ${(lenX - 1) * 6}px)`,
                    height: `calc((100% - ${totalGapY}px) * ${lenY / puzzle.rows} + ${(lenY - 1) * 6}px)`,
                    backgroundColor: blk.color,
                    transition: "left 120ms ease, top 120ms ease, box-shadow 120ms ease",
                  }}
                  className={cn(
                    "z-10 flex items-center justify-center rounded-lg cursor-grab active:cursor-grabbing shadow-md",
                    isSelected
                      ? "ring-2 ring-white shadow-lg"
                      : "hover:brightness-110",
                  )}
                  title={`${blk.orientation === "h" ? "Horizontal" : "Vertical"} ${blk.length}-tile bar`}
                >
                  {/* Signature Capgemini centered axis track line */}
                  <div
                    className="rounded-full bg-white/35"
                    style={
                      blk.orientation === "h"
                        ? { width: "48%", height: "4px" }
                        : { width: "4px", height: "48%" }
                    }
                  />
                </div>
              );
            })}

            {/* Persistent Goal Point Pin overlay (remains visible even if a bar slides across target) */}
            <div
              style={{
                position: "absolute",
                left: `calc((100% - ${(puzzle.cols - 1) * 6}px) * ${puzzle.target.c / puzzle.cols} + ${puzzle.target.c * 6}px)`,
                top: `calc((100% - ${(puzzle.rows - 1) * 6}px) * ${puzzle.target.r / puzzle.rows} + ${puzzle.target.r * 6}px)`,
                width: `calc((100% - ${(puzzle.cols - 1) * 6}px) / ${puzzle.cols})`,
                height: `calc((100% - ${(puzzle.rows - 1) * 6}px) / ${puzzle.rows})`,
              }}
              className="pointer-events-none z-30 rounded-lg border-2 border-dashed border-amber-400/75"
              aria-hidden
            >
              <span className="absolute -right-1 -top-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-400" />
              </span>
            </div>

            {/* 1x1 Burnt-Orange Player Cube with white dot */}
            <div
              onPointerDown={(e) => startDrag(0, e, ball.r, ball.c)}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedPiece(0);
              }}
              style={{
                position: "absolute",
                left: `calc((100% - ${(puzzle.cols - 1) * 6}px) * ${ball.c / puzzle.cols} + ${ball.c * 6}px)`,
                top: `calc((100% - ${(puzzle.rows - 1) * 6}px) * ${ball.r / puzzle.rows} + ${ball.r * 6}px)`,
                width: `calc((100% - ${(puzzle.cols - 1) * 6}px) / ${puzzle.cols})`,
                height: `calc((100% - ${(puzzle.rows - 1) * 6}px) / ${puzzle.rows})`,
                backgroundColor: "#c2410c",
                transition: "left 120ms ease, top 120ms ease",
              }}
              className={cn(
                "z-20 flex items-center justify-center rounded-lg border-2 border-orange-300/70 cursor-grab active:cursor-grabbing shadow-lg",
                selectedPiece === 0 && "ring-2 ring-white",
              )}
              title="Player cube — reach GOAL"
            >
              <span className="h-2.5 w-2.5 rounded-[3px] bg-white/90 shadow-sm" />
            </div>
          </div>
        </div>

        {/* Optional D-Pad for mobile / mouse clicking */}
        <div className="flex flex-col items-center gap-1">
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => moveSelectedByDelta(-1, 0)} aria-label="Move up">
            <ArrowUp className="h-4 w-4" />
          </Button>
          <div className="flex gap-1">
            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => moveSelectedByDelta(0, -1)} aria-label="Move left">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => moveSelectedByDelta(1, 0)} aria-label="Move down">
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => moveSelectedByDelta(0, 1)} aria-label="Move right">
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
