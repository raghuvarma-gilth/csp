import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  HelpCircle,
  Maximize2,
  Minimize2,
  RotateCcw,
  Star,
  Timer as TimerIcon,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { MAX_GAME_LEVEL, type GameMeta, type LevelCompletion } from "../types";

export interface LevelWinStats {
  stars: number;
  summary: string;
}

interface GameShellProps {
  meta: GameMeta;
  level: number;
  completedLevels: Record<number, LevelCompletion>;
  won: LevelWinStats | null;
  resetToken: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBack: () => void;
  onSelectLevel: (level: number) => void;
  onReset: () => void;
  onTimeUpdate?: (seconds: number) => void;
  extraHud?: ReactNode;
  children: ReactNode;
}

export function GameShell({
  meta,
  level,
  completedLevels,
  won,
  resetToken,
  isFullscreen,
  onToggleFullscreen,
  onBack,
  onSelectLevel,
  onReset,
  onTimeUpdate,
  extraHud,
  children,
}: GameShellProps) {
  const [seconds, setSeconds] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [showLevelGrid, setShowLevelGrid] = useState(false);

  useEffect(() => {
    setSeconds(0);
  }, [level, resetToken, meta.id]);

  useEffect(() => {
    if (won) return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        onTimeUpdate?.(next);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [won, onTimeUpdate]);

  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  const completedCount = Object.keys(completedLevels).length;

  return (
    <div className="space-y-4">
      {/* Top Game Toolbar */}
      <Card className="surface-card border border-border/70">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="outline" size="sm" onClick={onBack} className="gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              All Games
            </Button>

            <div className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: meta.accentColor }}
              />
              <h2 className="text-base font-bold tracking-tight">{meta.title}</h2>
              <Badge variant="secondary" className="font-mono text-xs">
                Level {level} / {MAX_GAME_LEVEL}
              </Badge>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                ({completedCount}/{MAX_GAME_LEVEL} cleared)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extraHud}

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1.5 font-mono text-xs">
              <TimerIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              {mins}:{secs}
            </div>

            <div className="inline-flex items-center rounded-lg border border-border/70">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-r-none"
                disabled={level <= 1}
                onClick={() => onSelectLevel(level - 1)}
                aria-label="Previous level"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1 rounded-none px-2.5 text-xs"
                onClick={() => setShowLevelGrid((v) => !v)}
              >
                <Grid3X3 className="h-3.5 w-3.5" aria-hidden />
                Levels
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-l-none"
                disabled={level >= MAX_GAME_LEVEL}
                onClick={() => onSelectLevel(level + 1)}
                aria-label="Next level"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <Button type="button" variant="outline" size="sm" onClick={onReset} className="gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset
            </Button>

            <Button
              type="button"
              variant={showHelp ? "default" : "outline"}
              size="sm"
              onClick={() => setShowHelp((h) => !h)}
              className="gap-1.5"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden />
              Rules
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </CardContent>
      </Card>

      {showHelp && (
        <Card className="surface-card border-primary/30 bg-primary/5">
          <CardContent className="space-y-1 p-4 text-xs leading-relaxed">
            <p className="font-semibold text-foreground">
              How to play {meta.title} ({meta.askedIn})
            </p>
            <p className="text-muted-foreground">{meta.howToPlay}</p>
          </CardContent>
        </Card>
      )}

      {showLevelGrid && (
        <Card className="surface-card border-border/80">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Select Level (1 – {MAX_GAME_LEVEL})
              </p>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowLevelGrid(false)}>
                Close
              </Button>
            </div>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {Array.from({ length: MAX_GAME_LEVEL }, (_, i) => i + 1).map((lvl) => {
                const done = completedLevels[lvl];
                const isCurrent = lvl === level;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      onSelectLevel(lvl);
                      setShowLevelGrid(false);
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-lg border py-1.5 text-xs font-mono transition-colors",
                      isCurrent
                        ? "border-primary bg-primary/15 font-bold text-primary"
                        : done
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                          : "border-border/60 bg-card hover:border-primary/40",
                    )}
                  >
                    <span>{lvl}</span>
                    {done && (
                      <span className="mt-0.5 flex gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <span
                            key={s}
                            className={cn(
                              "h-1 w-1 rounded-full",
                              s <= done.stars ? "bg-amber-400" : "bg-muted-foreground/30",
                            )}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Win Banner */}
      {won && (
        <Card className="surface-card border-emerald-500/40 bg-emerald-500/10">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                <Trophy className="h-5 w-5" aria-hidden />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-foreground">
                    Level {level} Complete!
                  </h3>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={cn(
                          "h-3.5 w-3.5",
                          s <= won.stars ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40",
                        )}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {won.summary} • Time {mins}:{secs}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onReset} className="gap-1.5">
                <RotateCcw className="h-3.5 w-3.5" />
                Replay
              </Button>
              {level < MAX_GAME_LEVEL ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onSelectLevel(level + 1)}
                  className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
                >
                  Level {level + 1}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Badge className="gap-1 bg-amber-500/20 text-amber-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  All 50 Levels Cleared!
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Game Board */}
      <Card className="surface-card border border-border/70">
        <CardContent className="p-4 sm:p-6">{children}</CardContent>
      </Card>
    </div>
  );
}
