import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import type {
  CognitiveProgressMap,
  GameId,
  LevelCompletion,
  PlacementExamReport,
} from "./types";

const STORAGE_PREFIX = "eduverse-cognitive-games-v2";
const EXAM_HISTORY_PREFIX = "eduverse-placement-exams-v1";

function storageKeyFor(userId?: string): string | null {
  return userId ? `${STORAGE_PREFIX}:${userId}` : null;
}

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

function readProgressForUser(userId?: string): CognitiveProgressMap {
  const key = storageKeyFor(userId);
  if (!key) return emptyProgress();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return emptyProgress();
    return { ...emptyProgress(), ...(JSON.parse(raw) as Partial<CognitiveProgressMap>) };
  } catch {
    return emptyProgress();
  }
}

export function useCognitiveProgress() {
  const { user } = useAuth();
  const userId = user?.id;

  const [state, setState] = useState<{ owner?: string; data: CognitiveProgressMap }>(() => ({
    owner: userId,
    data: readProgressForUser(userId),
  }));

  useEffect(() => {
    setState({ owner: userId, data: readProgressForUser(userId) });
  }, [userId]);

  const recordCompletion = useCallback(
    (gameId: GameId, level: number, stars: number, timeSeconds: number, moves?: number) => {
      if (!userId) return;
      setState((prev) => {
        const base = prev.owner === userId ? prev.data : readProgressForUser(userId);
        const existing: LevelCompletion | undefined = base[gameId]?.[level];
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
          ...base,
          [gameId]: {
            ...(base[gameId] || {}),
            [level]: nextEntry,
          },
        };
        const key = storageKeyFor(userId);
        if (key) {
          try {
            localStorage.setItem(key, JSON.stringify(updated));
          } catch {
            // Ignore storage quota errors
          }
        }
        return { owner: userId, data: updated };
      });
    },
    [userId],
  );

  const resetProgress = useCallback(() => {
    const clean = emptyProgress();
    setState({ owner: userId, data: clean });
    const key = storageKeyFor(userId);
    if (key) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore
      }
    }
  }, [userId]);

  const progress = state.owner === userId ? state.data : emptyProgress();

  return { progress, recordCompletion, resetProgress };
}

function readExamHistoryForUser(userId?: string): PlacementExamReport[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(`${EXAM_HISTORY_PREFIX}:${userId}`);
    return raw ? (JSON.parse(raw) as PlacementExamReport[]) : [];
  } catch {
    return [];
  }
}

export function usePlacementExamHistory() {
  const { user } = useAuth();
  const userId = user?.id;

  const [state, setState] = useState<{ owner?: string; reports: PlacementExamReport[] }>(() => ({
    owner: userId,
    reports: readExamHistoryForUser(userId),
  }));

  useEffect(() => {
    setState({ owner: userId, reports: readExamHistoryForUser(userId) });
  }, [userId]);

  const saveReport = useCallback(
    (report: PlacementExamReport) => {
      if (!userId) return;
      setState((prev) => {
        const cur = prev.owner === userId ? prev.reports : readExamHistoryForUser(userId);
        const updated = [report, ...cur].slice(0, 20);
        try {
          localStorage.setItem(`${EXAM_HISTORY_PREFIX}:${userId}`, JSON.stringify(updated));
        } catch {
          // Ignore storage quota errors
        }
        return { owner: userId, reports: updated };
      });
    },
    [userId],
  );

  const history = state.owner === userId ? state.reports : [];
  return { history, saveReport };
}
