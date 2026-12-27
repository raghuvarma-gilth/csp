import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  Award,
  Brain,
  Calculator,
  Crown,
  GitBranch,
  Grid,
  Hash,
  Move,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageHeader, StatTile } from "@/components/learning/primitives";
import { BubblesGame } from "@/components/aptitude/games/BubblesGame";
import { DigitGame } from "@/components/aptitude/games/DigitGame";
import { GridGame } from "@/components/aptitude/games/GridGame";
import { InductiveGame } from "@/components/aptitude/games/InductiveGame";
import { MotionGame } from "@/components/aptitude/games/MotionGame";
import { PipesGame } from "@/components/aptitude/games/PipesGame";
import { QueensGame } from "@/components/aptitude/games/QueensGame";
import { SwitchGame } from "@/components/aptitude/games/SwitchGame";
import { useCognitiveProgress } from "@/components/aptitude/storage";
import {
  COGNITIVE_GAMES,
  MAX_GAME_LEVEL,
  type GameId,
  type GameMeta,
} from "@/components/aptitude/types";

const GAME_ICON: Record<GameId, typeof Move> = {
  motion: Move,
  grid: Grid,
  switch: Shuffle,
  queens: Crown,
  digit: Calculator,
  pipes: GitBranch,
  inductive: Brain,
  bubbles: Hash,
};

const Aptitude = () => {
  const { progress, recordCompletion, resetProgress } = useCognitiveProgress();
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [activeLevel, setActiveLevel] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const summary = useMemo(() => {
    let totalCleared = 0;
    let totalStars = 0;
    let startedGames = 0;

    for (const g of COGNITIVE_GAMES) {
      const entries = Object.values(progress[g.id] || {});
      if (entries.length > 0) startedGames++;
      totalCleared += entries.length;
      totalStars += entries.reduce((sum, e) => sum + e.stars, 0);
    }

    return {
      totalCleared,
      maxLevels: COGNITIVE_GAMES.length * MAX_GAME_LEVEL,
      totalStars,
      maxStars: COGNITIVE_GAMES.length * MAX_GAME_LEVEL * 3,
      startedGames,
    };
  }, [progress]);

  const openGame = (game: GameMeta) => {
    const doneMap = progress[game.id] || {};
    let nextLvl = 1;
    while (nextLvl < MAX_GAME_LEVEL && doneMap[nextLvl]) {
      nextLvl++;
    }
    setActiveLevel(nextLvl);
    setActiveGameId(game.id);
  };

  const activeMeta = useMemo(
    () => COGNITIVE_GAMES.find((g) => g.id === activeGameId) ?? null,
    [activeGameId],
  );

  const renderGame = () => {
    if (!activeMeta) return null;
    const completedLevels = progress[activeMeta.id] || {};
    const commonProps = {
      meta: activeMeta,
      level: activeLevel,
      completedLevels,
      isFullscreen,
      onToggleFullscreen: () => setIsFullscreen((f) => !f),
      onBack: () => {
        setIsFullscreen(false);
        setActiveGameId(null);
      },
      onSelectLevel: (lvl: number) => {
        if (lvl <= 1 || Boolean(completedLevels[lvl - 1]) || Boolean(completedLevels[lvl])) {
          setActiveLevel(lvl);
        }
      },
      onWin: (lvl: number, stars: number, timeSeconds: number, moves?: number) =>
        recordCompletion(activeMeta.id, lvl, stars, timeSeconds, moves),
    };

    const arena = (
      <div
        className={
          isFullscreen
            ? "fixed inset-0 z-[9999] overflow-y-auto bg-background p-4 md:p-6"
            : "space-y-4"
        }
      >
        <div className={isFullscreen ? "mx-auto max-w-5xl" : undefined}>
          {activeMeta.id === "motion" && <MotionGame {...commonProps} />}
          {activeMeta.id === "grid" && <GridGame {...commonProps} />}
          {activeMeta.id === "switch" && <SwitchGame {...commonProps} />}
          {activeMeta.id === "queens" && <QueensGame {...commonProps} />}
          {activeMeta.id === "digit" && <DigitGame {...commonProps} />}
          {activeMeta.id === "pipes" && <PipesGame {...commonProps} />}
          {activeMeta.id === "inductive" && <InductiveGame {...commonProps} />}
          {activeMeta.id === "bubbles" && <BubblesGame {...commonProps} />}
        </div>
      </div>
    );

    if (isFullscreen && typeof document !== "undefined") {
      return createPortal(arena, document.body);
    }
    return arena;
  };

  if (activeMeta) {
    return <div className="space-y-6">{renderGame()}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow="Aptitude & Placement Games"
          title="Cognitive Placement Arena"
          description="8 gamified cognitive assessments used by Capgemini, Cognizant, Aon/cut-e, Accenture, Deloitte, IBM, and LinkedIn — 100 progressive levels per game (800 levels)."
        />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {summary.totalCleared > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetProgress}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset Progress
            </Button>
          )}
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Levels Cleared"
          value={`${summary.totalCleared} / ${summary.maxLevels}`}
          hint="Across all 8 cognitive games"
          icon={<Trophy className="h-4 w-4" aria-hidden />}
          tone="primary"
        />
        <StatTile
          label="Stars Earned"
          value={`${summary.totalStars} / ${summary.maxStars}`}
          hint="Up to 3 stars per level"
          icon={<Star className="h-4 w-4" aria-hidden />}
          tone="warning"
        />
        <StatTile
          label="Games Explored"
          value={`${summary.startedGames} / ${COGNITIVE_GAMES.length}`}
          hint="Placement assessment suite"
          icon={<Sparkles className="h-4 w-4" aria-hidden />}
          tone="accent"
        />
        <StatTile
          label="Max Levels / Game"
          value={`${MAX_GAME_LEVEL}`}
          hint="Sequential unlock: Level 1 to 100"
          icon={<Award className="h-4 w-4" aria-hidden />}
        />
      </div>

      {/* 8 Cognitive Games Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {COGNITIVE_GAMES.map((game) => {
          const Icon = GAME_ICON[game.id];
          const entries = progress[game.id] || {};
          const clearedCount = Object.keys(entries).length;
          const starsSum = Object.values(entries).reduce((s, e) => s + e.stars, 0);
          const pct = Math.round((clearedCount / MAX_GAME_LEVEL) * 100);

          let resumeLvl = 1;
          while (resumeLvl < MAX_GAME_LEVEL && entries[resumeLvl]) resumeLvl++;

          return (
            <Card
              key={game.id}
              className="surface-card flex flex-col justify-between overflow-hidden border border-border/70 transition-all hover:border-primary/40 hover:-translate-y-0.5"
            >
              <div className="h-1 w-full" style={{ backgroundColor: game.accentColor }} />
              <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: `${game.accentColor}20`,
                        borderColor: `${game.accentColor}45`,
                        color: game.accentColor,
                      }}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </div>
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {clearedCount} / {MAX_GAME_LEVEL}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-base font-bold tracking-tight">{game.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {game.subtitle}
                    </p>
                  </div>

                  <div className="space-y-1 text-[11px] text-muted-foreground">
                    <p>
                      <strong className="text-foreground">Asked in:</strong> {game.askedIn}
                    </p>
                    <p>
                      <strong className="text-foreground">Tests:</strong> {game.skillTested}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                      <span>{pct}% complete</span>
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400" aria-hidden />
                        {starsSum}/{MAX_GAME_LEVEL * 3}
                      </span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>

                  <Button
                    type="button"
                    onClick={() => openGame(game)}
                    className="w-full gap-2"
                    size="sm"
                  >
                    {clearedCount > 0 ? (
                      <>
                        Continue Level {resumeLvl}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden />
                        Play Level 1
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default Aptitude;
