import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { BubblesGame } from "./games/BubblesGame";
import { DigitGame } from "./games/DigitGame";
import { GridGame } from "./games/GridGame";
import { InductiveGame } from "./games/InductiveGame";
import { MotionGame } from "./games/MotionGame";
import { PipesGame } from "./games/PipesGame";
import { QueensGame } from "./games/QueensGame";
import { SwitchGame } from "./games/SwitchGame";
import {
  COGNITIVE_GAMES,
  type ExamRoundOutcome,
  type ExamRoundRecord,
  type GameId,
  type PlacementExamReport,
} from "./types";

export interface ExamPack {
  id: string;
  name: string;
  subtitle: string;
  gameIds: GameId[];
}

export interface DifficultyRangeOption {
  id: "progressive" | "foundation" | "standard" | "hard";
  label: string;
  minLevel: number;
  maxLevel: number;
  hint: string;
}

export const EXAM_PACKS: ExamPack[] = [
  {
    id: "all-patterns",
    name: "Full All-Pattern Placement Exam",
    subtitle: "All 8 cognitive game patterns • 1 strict randomized question per pattern",
    gameIds: ["motion", "grid", "switch", "queens", "digit", "pipes", "inductive", "bubbles"],
  },
  {
    id: "capgemini-cute",
    name: "Capgemini / Aon cut-e Simulation",
    subtitle: "12 strict rounds covering Motion, Grid, Switch, Digit, Inductive & Bubbles",
    gameIds: [
      "motion",
      "grid",
      "switch",
      "digit",
      "inductive",
      "bubbles",
      "motion",
      "grid",
      "switch",
      "digit",
      "inductive",
      "bubbles",
    ],
  },
  {
    id: "placement-marathon",
    name: "Super-Dream Strict Marathon",
    subtitle: "All 8 patterns × 2 rounds (16 questions) spanning rising difficulty bands",
    gameIds: [
      "motion",
      "grid",
      "switch",
      "queens",
      "digit",
      "pipes",
      "inductive",
      "bubbles",
      "motion",
      "grid",
      "switch",
      "queens",
      "digit",
      "pipes",
      "inductive",
      "bubbles",
    ],
  },
];

export const DIFFICULTY_RANGES: DifficultyRangeOption[] = [
  {
    id: "progressive",
    label: "All Ranges Mix (L1–100)",
    minLevel: 1,
    maxLevel: 100,
    hint: "Auto-ramps across Foundation, Standard & Hard",
  },
  {
    id: "foundation",
    label: "Foundation (L1–30)",
    minLevel: 1,
    maxLevel: 30,
    hint: "Campus screening warm-up speed",
  },
  {
    id: "standard",
    label: "Company Standard (L31–70)",
    minLevel: 31,
    maxLevel: 70,
    hint: "Typical Capgemini / Cognizant / Accenture cutoff",
  },
  {
    id: "hard",
    label: "Hard / Super-Dream (L71–100)",
    minLevel: 71,
    maxLevel: 100,
    hint: "Peak cognitive pressure & tightest clocks",
  },
];

interface QueuedRound {
  roundNumber: number;
  gameId: GameId;
  level: number;
  seed: number;
  rangeLabel: string;
}

function randomUint31(): number {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return (arr[0] & 0x7fffffff) || 1;
  }
  return Math.max(1, Math.floor(Math.random() * 0x7fffffff));
}

function randBetween(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function rangeTagForLevel(lvl: number): string {
  if (lvl <= 30) return "Foundation";
  if (lvl <= 70) return "Standard";
  return "Hard";
}

function buildExamQueue(pack: ExamPack, range: DifficultyRangeOption): QueuedRound[] {
  // Shuffle order inside the exam so pattern sequence differs every attempt
  const ids = [...pack.gameIds];
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }

  return ids.map((gameId, idx) => {
    let min = range.minLevel;
    let max = range.maxLevel;

    if (range.id === "progressive") {
      const ratio = idx / Math.max(1, ids.length - 1);
      if (ratio < 0.34) {
        min = 1;
        max = 30;
      } else if (ratio < 0.68) {
        min = 31;
        max = 70;
      } else {
        min = 71;
        max = 100;
      }
    }

    const level = randBetween(min, max);
    return {
      roundNumber: idx + 1,
      gameId,
      level,
      seed: randomUint31(),
      rangeLabel: `${rangeTagForLevel(level)} L${level}`,
    };
  });
}

interface PlacementExamSessionProps {
  pack: ExamPack;
  range: DifficultyRangeOption;
  onSaveReport: (report: PlacementExamReport) => void;
  onClose: () => void;
}

export function PlacementExamSession({
  pack,
  range,
  onSaveReport,
  onClose,
}: PlacementExamSessionProps) {
  const [queue, setQueue] = useState<QueuedRound[]>(() => buildExamQueue(pack, range));
  const [roundIdx, setRoundIdx] = useState(0);
  const [results, setResults] = useState<ExamRoundRecord[]>([]);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [violations, setViolations] = useState(0);
  const [transitionBanner, setTransitionBanner] = useState<ExamRoundRecord | null>(null);
  const [finalReport, setFinalReport] = useState<PlacementExamReport | null>(null);

  const finalizedRef = useRef(false);
  const roundHandledRef = useRef<number>(-1);
  const mountedAtRef = useRef<number>(Date.now());
  const wasFullscreenRef = useRef<boolean>(false);
  const resultsRef = useRef<ExamRoundRecord[]>([]);
  const violationsRef = useRef(0);
  const totalSecondsRef = useRef(0);

  resultsRef.current = results;
  violationsRef.current = violations;
  totalSecondsRef.current = totalSeconds;

  const enterFullscreen = useCallback(() => {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen()
        .then(() => {
          wasFullscreenRef.current = true;
        })
        .catch(() => {
          // Browser may block automatic fullscreen; portal overlay still locks viewport
        });
    } else if (document.fullscreenElement) {
      wasFullscreenRef.current = true;
    }
  }, []);

  // Attempt browser fullscreen once exam session opens (graceful if denied)
  useEffect(() => {
    enterFullscreen();
    return () => {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [enterFullscreen]);

  // Overall exam clock
  useEffect(() => {
    if (finalReport) return;
    const id = window.setInterval(() => setTotalSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [finalReport]);

  const finishExam = useCallback(
    (completedRounds: ExamRoundRecord[], flagged: boolean, terminationReason?: string) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;

      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }

      const passedCount = completedRounds.filter((r) => r.status === "passed").length;
      const totalRounds = queue.length;
      const scorePct = totalRounds > 0 ? Math.round((passedCount / totalRounds) * 100) : 0;

      const report: PlacementExamReport = {
        id: `exam-${Date.now()}`,
        completedAt: new Date().toISOString(),
        packId: pack.id,
        packName: pack.name,
        rangeId: range.id,
        rangeLabel: range.label,
        totalRounds,
        passedCount,
        scorePct,
        totalTimeSeconds: totalSecondsRef.current,
        tabViolations: violationsRef.current,
        flaggedIntegrity: flagged,
        terminationReason,
        rounds: completedRounds,
      };
      setFinalReport(report);
      onSaveReport(report);
    },
    [queue.length, pack.id, pack.name, range.id, range.label, onSaveReport],
  );

  // Zero-tolerance strict proctoring: pressing Esc, exiting fullscreen, or switching tab/window immediately auto-submits the exam
  useEffect(() => {
    if (finalReport) return;

    const autoSubmitOnViolation = (reason: string) => {
      if (finalizedRef.current) return;

      const next = violationsRef.current + 1;
      violationsRef.current = next;
      setViolations(next);

      const remainingRounds: ExamRoundRecord[] = queue.slice(resultsRef.current.length).map((q) => {
        const meta = COGNITIVE_GAMES.find((g) => g.id === q.gameId)!;
        return {
          gameId: q.gameId,
          gameTitle: meta.title,
          levelUsed: q.level,
          rangeLabel: q.rangeLabel,
          status: "timeout",
          stars: 0,
          timeSeconds: 0,
          summary: reason,
        };
      });
      finishExam([...resultsRef.current, ...remainingRounds], true, reason);
    };

    const onVisibility = () => {
      if (document.hidden) autoSubmitOnViolation("Auto-submitted: Tab switched during exam");
    };
    const onBlur = () => {
      if (Date.now() - mountedAtRef.current < 1200) return;
      autoSubmitOnViolation("Auto-submitted: Switched away from exam window");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        autoSubmitOnViolation("Auto-submitted: Escape key pressed during exam");
      }
    };
    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        wasFullscreenRef.current = true;
      } else if (wasFullscreenRef.current) {
        autoSubmitOnViolation("Auto-submitted: Exited fullscreen during exam");
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("blur", onBlur);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [finalReport, queue, finishExam]);

  const currentItem = queue[roundIdx];
  const currentMeta = currentItem
    ? COGNITIVE_GAMES.find((g) => g.id === currentItem.gameId) ?? COGNITIVE_GAMES[0]
    : null;

  const handleStrictFinish = useCallback(
    (outcome: ExamRoundOutcome) => {
      if (finalizedRef.current) return;
      if (roundHandledRef.current === roundIdx) return;
      roundHandledRef.current = roundIdx;

      const item = queue[roundIdx];
      const meta = COGNITIVE_GAMES.find((g) => g.id === item.gameId)!;
      const record: ExamRoundRecord = {
        ...outcome,
        gameId: item.gameId,
        gameTitle: meta.title,
        levelUsed: item.level,
        rangeLabel: item.rangeLabel,
      };

      const nextResults = [...resultsRef.current, record];
      setResults(nextResults);
      setTransitionBanner(record);

      window.setTimeout(() => {
        setTransitionBanner(null);
        if (roundIdx + 1 >= queue.length) {
          finishExam(nextResults, false);
        } else {
          setRoundIdx((i) => i + 1);
        }
      }, 1050);
    },
    [roundIdx, queue, finishExam],
  );

  const handleAbandonAndSubmit = () => {
    const remaining: ExamRoundRecord[] = queue.slice(results.length).map((q) => {
      const meta = COGNITIVE_GAMES.find((g) => g.id === q.gameId)!;
      return {
        gameId: q.gameId,
        gameTitle: meta.title,
        levelUsed: q.level,
        rangeLabel: q.rangeLabel,
        status: "timeout",
        stars: 0,
        timeSeconds: 0,
        summary: "Ended early by candidate",
      };
    });
    finishExam([...results, ...remaining], false);
  };

  const handleRetake = () => {
    finalizedRef.current = false;
    roundHandledRef.current = -1;
    mountedAtRef.current = Date.now();
    wasFullscreenRef.current = false;
    violationsRef.current = 0;
    setQueue(buildExamQueue(pack, range));
    setRoundIdx(0);
    setResults([]);
    setTotalSeconds(0);
    setViolations(0);
    setTransitionBanner(null);
    setFinalReport(null);
    enterFullscreen();
  };

  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");

  const arena = (
    <div className="fixed inset-0 z-[9999] overflow-y-auto bg-background p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* Strict Exam Proctoring Header */}
        <Card className="surface-card border border-primary/30 bg-card/95">
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="gap-1 bg-rose-500/15 text-rose-400 border border-rose-500/40">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
                  STRICT PLACEMENT EXAM
                </Badge>
                <span className="text-sm font-bold text-foreground">{pack.name}</span>
                <Badge variant="outline" className="font-mono text-[11px]">
                  {range.label}
                </Badge>
                {currentItem && !finalReport && (
                  <Badge variant="secondary" className="font-mono text-[11px]">
                    Seed #{currentItem.seed.toString(16).slice(0, 6).toUpperCase()}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={cn(
                    "gap-1 font-mono text-xs",
                    violations > 0
                      ? "border-destructive/50 text-destructive"
                      : "border-emerald-500/40 text-emerald-400",
                  )}
                >
                  {violations > 0 ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  {violations > 0 ? "Auto-Submitted" : "Esc / Tab Switch = Auto-Submit"}
                </Badge>

                <Badge variant="outline" className="gap-1 font-mono text-xs">
                  <Clock className="h-3.5 w-3.5" />
                  Total {mins}:{secs}
                </Badge>

                {!finalReport && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleAbandonAndSubmit}
                    className="h-8 text-xs"
                  >
                    End & Submit Exam
                  </Button>
                )}
              </div>
            </div>

            {/* Question Stepper Pills */}
            <div className="flex flex-wrap gap-1.5">
              {queue.map((q, idx) => {
                const done = results[idx];
                const isActive = !finalReport && idx === roundIdx;
                return (
                  <div
                    key={q.roundNumber}
                    className={cn(
                      "flex h-6 min-w-[2.2rem] items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-bold transition-all",
                      done
                        ? done.status === "passed"
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                          : "border-destructive/50 bg-destructive/15 text-destructive"
                        : isActive
                          ? "border-amber-400 bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/50"
                          : "border-border/60 bg-muted/30 text-muted-foreground",
                    )}
                    title={`Q${q.roundNumber}: ${q.gameId.toUpperCase()} (${q.rangeLabel})`}
                  >
                    {q.roundNumber}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {transitionBanner && !finalReport && (
          <Card
            className={cn(
              "surface-card border",
              transitionBanner.status === "passed"
                ? "border-emerald-500/50 bg-emerald-500/15"
                : "border-destructive/50 bg-destructive/15",
            )}
          >
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                {transitionBanner.status === "passed" ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <XCircle className="h-5 w-5 text-destructive" />
                )}
                <span>
                  {transitionBanner.status === "passed"
                    ? `${transitionBanner.gameTitle} Passed! (${transitionBanner.summary})`
                    : `${transitionBanner.gameTitle} — ${transitionBanner.status === "timeout" ? "Time Expired" : "Locked"} (${transitionBanner.summary})`}
                </span>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                Loading next pattern…
              </Badge>
            </CardContent>
          </Card>
        )}

        {/* Active Strict Exam Game Board */}
        {!finalReport && currentItem && currentMeta && !transitionBanner && (
          <div key={`${currentItem.roundNumber}-${currentItem.seed}`}>
            {(() => {
              const examProps = {
                meta: currentMeta,
                level: currentItem.level,
                seedOverride: currentItem.seed,
                examSessionConfig: {
                  roundNumber: currentItem.roundNumber,
                  totalRounds: queue.length,
                  difficultyLabel: currentItem.rangeLabel,
                  onStrictFinish: handleStrictFinish,
                },
                completedLevels: {},
                isFullscreen: true,
                onToggleFullscreen: () => {},
                onBack: handleAbandonAndSubmit,
                onSelectLevel: () => {},
                onWin: () => {},
              };

              if (currentItem.gameId === "motion") return <MotionGame {...examProps} />;
              if (currentItem.gameId === "grid") return <GridGame {...examProps} />;
              if (currentItem.gameId === "switch") return <SwitchGame {...examProps} />;
              if (currentItem.gameId === "queens") return <QueensGame {...examProps} />;
              if (currentItem.gameId === "digit") return <DigitGame {...examProps} />;
              if (currentItem.gameId === "pipes") return <PipesGame {...examProps} />;
              if (currentItem.gameId === "inductive") return <InductiveGame {...examProps} />;
              return <BubblesGame {...examProps} />;
            })()}
          </div>
        )}

        {/* Final Placement Scorecard */}
        {finalReport && (
          <Card className="surface-card border border-border/80">
            <CardContent className="space-y-6 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Trophy className="h-6 w-6 text-amber-400" />
                    <h2 className="text-xl font-bold tracking-tight">
                      Placement Assessment Scorecard
                    </h2>
                    {finalReport.flaggedIntegrity ? (
                      <Badge variant="destructive">Integrity Flagged</Badge>
                    ) : finalReport.scorePct >= 75 ? (
                      <Badge className="bg-emerald-600 text-white">Selection Shortlist Ready</Badge>
                    ) : finalReport.scorePct >= 50 ? (
                      <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Cutoff Cleared
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Needs Speed Practice</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {finalReport.packName} • {finalReport.rangeLabel} • Completed in{" "}
                    {Math.floor(finalReport.totalTimeSeconds / 60)}m {finalReport.totalTimeSeconds % 60}s
                  </p>
                  {finalReport.terminationReason && (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {finalReport.terminationReason}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={handleRetake} className="gap-1.5">
                    <RefreshCw className="h-4 w-4" />
                    Retake With New Questions
                  </Button>
                  <Button type="button" onClick={onClose}>
                    Back to Aptitude Arena
                  </Button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-border/70 bg-muted/25 p-4">
                  <p className="text-xs text-muted-foreground">Exam Accuracy Score</p>
                  <p className="mt-1 font-mono text-2xl font-extrabold text-primary">
                    {finalReport.scorePct}%
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/25 p-4">
                  <p className="text-xs text-muted-foreground">Patterns Cleared</p>
                  <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-400">
                    {finalReport.passedCount} / {finalReport.totalRounds}
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/25 p-4">
                  <p className="text-xs text-muted-foreground">Avg Speed / Pattern</p>
                  <p className="mt-1 font-mono text-2xl font-extrabold">
                    {Math.round(finalReport.totalTimeSeconds / Math.max(1, finalReport.totalRounds))}s
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/25 p-4">
                  <p className="text-xs text-muted-foreground">Proctoring Integrity</p>
                  <p
                    className={cn(
                      "mt-1 font-mono text-xl font-bold",
                      finalReport.flaggedIntegrity ? "text-destructive" : "text-emerald-400",
                    )}
                  >
                    {finalReport.flaggedIntegrity
                      ? "Flagged"
                      : finalReport.tabViolations === 0
                        ? "Clean (0)"
                        : `${finalReport.tabViolations} Warning${finalReport.tabViolations > 1 ? "s" : ""}`}
                  </p>
                </div>
              </div>

              {/* Pattern-by-Pattern Results Table */}
              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Award className="h-4 w-4 text-primary" />
                  Pattern-by-Pattern Breakdown
                </h3>
                <div className="divide-y divide-border/50 rounded-xl border border-border/70">
                  {finalReport.rounds.map((r, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-muted-foreground">#{idx + 1}</span>
                        <span className="font-semibold text-foreground">{r.gameTitle}</span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {r.rangeLabel}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-muted-foreground">{r.summary}</span>
                        <span className="font-mono text-muted-foreground">{r.timeSeconds}s</span>
                        {r.status === "passed" ? (
                          <Badge className="gap-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            <Sparkles className="h-3 w-3" />
                            Passed ({r.stars}★)
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="uppercase">
                            {r.status}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(arena, document.body);
  }
  return arena;
}
