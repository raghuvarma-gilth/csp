import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid3X3,
  HelpCircle,
  Lock,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldAlert,
  Star,
  Timer as TimerIcon,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  MAX_GAME_LEVEL,
  type ExamSessionConfig,
  type GameMeta,
  type LevelCompletion,
} from "../types";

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
  /** Real-time exam countdown limit for this level (seconds). Defaults to 90s when Exam Timer is on. */
  examLimitSeconds?: number;
  /** Strict Company Placement Exam round configuration (locks Reset, Level Picker, Practice Toggle, and enforces hard timeout). */
  examSessionConfig?: ExamSessionConfig;
  strictEnded?: boolean;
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
  examLimitSeconds = 90,
  examSessionConfig,
  strictEnded = false,
  extraHud,
  children,
}: GameShellProps) {
  const [seconds, setSeconds] = useState(0);
  const [examMode, setExamMode] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [showLevelGrid, setShowLevelGrid] = useState(false);
  const timedOutFiredRef = useRef(false);

  const isStrict = Boolean(examSessionConfig);
  const effectiveExamMode = isStrict ? true : examMode;
  const stopped = Boolean(won) || strictEnded;

  useEffect(() => {
    setSeconds(0);
    timedOutFiredRef.current = false;
  }, [level, resetToken, meta.id, examSessionConfig?.roundNumber]);

  useEffect(() => {
    if (stopped) return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        onTimeUpdate?.(next);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [stopped, onTimeUpdate]);

  const remaining = Math.max(0, examLimitSeconds - seconds);
  const timedOut = effectiveExamMode && !stopped && remaining === 0;

  useEffect(() => {
    if (!examSessionConfig || !timedOut || timedOutFiredRef.current) return;
    timedOutFiredRef.current = true;
    const t = window.setTimeout(() => {
      examSessionConfig.onStrictFinish({
        status: "timeout",
        stars: 0,
        timeSeconds: examLimitSeconds,
        summary: `Timed out after ${examLimitSeconds}s`,
      });
    }, 850);
    return () => window.clearTimeout(t);
  }, [examSessionConfig, timedOut, examLimitSeconds]);

  const displaySeconds = effectiveExamMode ? remaining : seconds;
  const mins = String(Math.floor(displaySeconds / 60)).padStart(2, "0");
  const secs = String(displaySeconds % 60).padStart(2, "0");
  const completedCount = Object.keys(completedLevels).length;
  const isLevelUnlocked = (lvl: number) =>
    lvl <= 1 || Boolean(completedLevels[lvl - 1]) || Boolean(completedLevels[lvl]);
  const unlockedCount = Array.from({ length: MAX_GAME_LEVEL }, (_, i) => i + 1).filter(
    isLevelUnlocked,
  ).length;
  const progressPct = effectiveExamMode ? Math.max(0, Math.round((remaining / examLimitSeconds) * 100)) : 100;

  return (
    <div className="space-y-4">
      {/* Top Game Toolbar */}
      <Card className="surface-card overflow-hidden border border-border/70">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {!isStrict && (
              <Button type="button" variant="outline" size="sm" onClick={onBack} className="gap-1.5">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                All Games
              </Button>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: meta.accentColor }}
              />
              <h2 className="text-base font-bold tracking-tight">{meta.title}</h2>
              {examSessionConfig ? (
                <>
                  <Badge className="gap-1 bg-rose-500/15 font-mono text-xs text-rose-400 border border-rose-500/30">
                    <ShieldAlert className="h-3 w-3" aria-hidden />
                    Strict Q{examSessionConfig.roundNumber}/{examSessionConfig.totalRounds}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
                    {examSessionConfig.difficultyLabel}
                  </Badge>
                </>
              ) : (
                <>
                  <Badge variant="secondary" className="font-mono text-xs">
                    Level {level} / {MAX_GAME_LEVEL}
                  </Badge>
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    ({completedCount}/{MAX_GAME_LEVEL} cleared)
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extraHud}

            <button
              type="button"
              disabled={isStrict}
              onClick={() => !isStrict && setExamMode((m) => !m)}
              title={
                isStrict
                  ? "Strict Placement Exam timer is locked"
                  : "Toggle Real-Time Company Exam Countdown vs Practice Timer"
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-colors",
                effectiveExamMode
                  ? remaining <= 15 && !stopped
                    ? "border-destructive/60 bg-destructive/15 text-destructive animate-pulse"
                    : "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/70 bg-muted/40 text-muted-foreground",
                isStrict && "cursor-default",
              )}
            >
              {effectiveExamMode ? (
                <TimerIcon className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Clock className="h-3.5 w-3.5" aria-hidden />
              )}
              <span>{effectiveExamMode ? `Exam ${mins}:${secs}` : `${mins}:${secs}`}</span>
            </button>

            {!isStrict && (
              <>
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
                    disabled={level >= MAX_GAME_LEVEL || !isLevelUnlocked(level + 1)}
                    onClick={() => onSelectLevel(level + 1)}
                    title={
                      level >= MAX_GAME_LEVEL
                        ? "Final level reached"
                        : !isLevelUnlocked(level + 1)
                          ? `Complete Level ${level} to unlock Level ${level + 1}`
                          : `Go to Level ${level + 1}`
                    }
                    aria-label="Next level"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                <Button type="button" variant="outline" size="sm" onClick={onReset} className="gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  Reset
                </Button>
              </>
            )}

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

            {!isStrict && (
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
            )}
          </div>
        </CardContent>

        {effectiveExamMode && (
          <div className="h-1 w-full bg-muted/40">
            <div
              className={cn(
                "h-full transition-all duration-1000 ease-linear",
                remaining <= 15 ? "bg-destructive" : "bg-primary",
              )}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </Card>

      {timedOut && (
        <Card className="surface-card border-amber-500/40 bg-amber-500/10">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
            <span className="flex items-center gap-2 font-medium text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {isStrict
                ? `Time expired for Question ${examSessionConfig?.roundNumber} — locking answer and advancing…`
                : `Exam time expired for Level ${level} — you can keep finishing for practice or reset to beat the clock!`}
            </span>
            {!isStrict && (
              <Button type="button" size="sm" variant="outline" onClick={onReset}>
                Retry Under Clock
              </Button>
            )}
          </CardContent>
        </Card>
      )}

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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Select Level (1 – {MAX_GAME_LEVEL})
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Complete each challenge level to unlock the next ({unlockedCount}/{MAX_GAME_LEVEL} unlocked)
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowLevelGrid(false)}>
                Close
              </Button>
            </div>
            <div className="grid max-h-[360px] grid-cols-5 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-10">
              {Array.from({ length: MAX_GAME_LEVEL }, (_, i) => i + 1).map((lvl) => {
                const done = completedLevels[lvl];
                const unlocked = isLevelUnlocked(lvl);
                const isCurrent = lvl === level;
                return (
                  <button
                    key={lvl}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) return;
                      onSelectLevel(lvl);
                      setShowLevelGrid(false);
                    }}
                    title={
                      !unlocked
                        ? `Complete Level ${lvl - 1} to unlock Level ${lvl}`
                        : done
                          ? `Level ${lvl} (${done.stars}/3 stars)`
                          : `Play Level ${lvl}`
                    }
                    className={cn(
                      "flex flex-col items-center justify-center rounded-lg border py-1.5 text-xs font-mono transition-colors",
                      !unlocked
                        ? "border-border/40 bg-muted/20 text-muted-foreground/45 cursor-not-allowed"
                        : isCurrent
                          ? "border-primary bg-primary/15 font-bold text-primary"
                          : done
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                            : "border-border/60 bg-card hover:border-primary/40",
                    )}
                  >
                    <span className="flex items-center gap-0.5">
                      {!unlocked && <Lock className="h-2.5 w-2.5" aria-hidden />}
                      {lvl}
                    </span>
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
      {won && !isStrict && (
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
                  {won.summary} • Solved in {seconds}s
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
                  All {MAX_GAME_LEVEL} Levels Cleared!
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Game Board */}
      <Card className="surface-card border border-border/70">
        <CardContent
          className={cn(
            "p-4 sm:p-6 transition-opacity",
            isStrict && timedOut && "pointer-events-none opacity-60",
          )}
        >
          {children}
        </CardContent>
      </Card>
    </div>
  );
}
