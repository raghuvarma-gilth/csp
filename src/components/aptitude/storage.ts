import { useCallback, useState } from "react";
import type { CognitiveProgressMap, GameId, LevelCompletion } from "./types";

const STORAGE_KEY = "eduverse-cognitive-games-v1";

function emptyProgress(): CognitiveProgressMap {
  return {
    motion: {},
    grid: {},
    switch: {},
    queens: {},
    digit: {},
    pipes: {},
    inductive: {},
    bubbles: {},
  };
}

export function useCognitiveProgress() {
  const [progress, setProgress] = useState<CognitiveProgressMap>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyProgress();
      return { ...emptyProgress(), ...(JSON.parse(raw) as Partial<CognitiveProgressMap>) };
    } catch {
      return emptyProgress();
    }
  });

  const recordCompletion = useCallback(
    (gameId: GameId, level: number, stars: number, timeSeconds: number, moves?: number) => {
      setProgress((prev) => {
        const existing: LevelCompletion | undefined = prev[gameId]?.[level];
        const nextEntry: LevelCompletion = {
          stars: existing ? Math.max(existing.stars, stars) : stars,
          bestTimeSeconds: existing ? Math.min(existing.bestTimeSeconds, timeSeconds) : timeSeconds,
          bestMoves:
            moves !== undefined
              ? existing?.bestMoves !== undefined
                ? Math.min(existing.bestMoves, moves)
                : moves
              : existing?.bestMoves,
        };
        const updated: CognitiveProgressMap = {
          ...prev,
          [gameId]: {
            ...(prev[gameId] || {}),
            [level]: nextEntry,
          },
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // Ignore storage quota errors
        }
        return updated;
      });
    },
    [],
  );

  const resetProgress = useCallback(() => {
    const clean = emptyProgress();
    setProgress(clean);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return { progress, recordCompletion, resetProgress };
}
