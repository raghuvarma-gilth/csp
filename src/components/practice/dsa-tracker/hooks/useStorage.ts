import { useState, useEffect, useCallback, type SetStateAction } from 'react';
import { useAuth } from '@/hooks/useAuth';

const STORAGE_KEY = 'dsa-war-progress-v2';
const STREAK_KEY = 'dsa-war-streak-v2';
const NOTES_KEY = 'dsa-war-notes-v2';
const GOAL_KEY = 'dsa-war-daily-goal-v2';
const HEATMAP_KEY = 'dsa-war-heatmap-v2';
const TIMESTAMPS_KEY = 'dsa-war-timestamps-v2';

export interface StreakData {
  currentStreak: number;
  lastActiveDate: string | null;
  longestStreak: number;
}

export interface DailyGoalData {
  target: number;
  completed: number;
  date: string;
}

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function keyFor(base: string, userId?: string): string | null {
  return userId ? `${base}:${userId}` : null;
}

function readJson<T>(base: string, userId: string | undefined, getFallback: () => T, parse?: (raw: unknown) => T): T {
  const key = keyFor(base, userId);
  if (!key) return getFallback();
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return getFallback();
    const parsed = JSON.parse(saved);
    return parse ? parse(parsed) : (parsed as T);
  } catch {
    return getFallback();
  }
}

function useUserStorage<T>(
  baseKey: string,
  userId: string | undefined,
  getFallback: () => T,
  parse?: (raw: unknown) => T,
): [T, (action: SetStateAction<T>) => void] {
  const [state, setState] = useState<{ owner?: string; data: T }>(() => ({
    owner: userId,
    data: readJson(baseKey, userId, getFallback, parse),
  }));

  useEffect(() => {
    setState({ owner: userId, data: readJson(baseKey, userId, getFallback, parse) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseKey, userId]);

  const setData = useCallback(
    (action: SetStateAction<T>) => {
      if (!userId) return;
      setState((prev) => {
        const cur = prev.owner === userId ? prev.data : readJson(baseKey, userId, getFallback, parse);
        const next = typeof action === 'function' ? (action as (p: T) => T)(cur) : action;
        const key = keyFor(baseKey, userId);
        if (key) {
          try {
            localStorage.setItem(key, JSON.stringify(next));
          } catch {
            // Ignore storage quota errors
          }
        }
        return { owner: userId, data: next };
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseKey, userId],
  );

  const data = state.owner === userId ? state.data : getFallback();
  return [data, setData];
}

const emptyRecord = <T,>(): Record<string, T> => ({});

export function useProgress() {
  const { user } = useAuth();
  const userId = user?.id;

  const [completed, setCompleted] = useUserStorage<Record<string, boolean>>(STORAGE_KEY, userId, emptyRecord);
  const [timestamps, setTimestamps] = useUserStorage<Record<string, string>>(TIMESTAMPS_KEY, userId, emptyRecord);

  const toggleComplete = useCallback(
    (topicId: string, subtopicId: string, childIdx: number) => {
      const key = `${topicId}__${subtopicId}__${childIdx}`;
      setCompleted((prev) => {
        const next = { ...prev };
        if (next[key]) {
          delete next[key];
          setTimestamps((p) => {
            const n = { ...p };
            delete n[key];
            return n;
          });
        } else {
          next[key] = true;
          setTimestamps((p) => ({ ...p, [key]: new Date().toISOString() }));
        }
        return next;
      });
    },
    [setCompleted, setTimestamps],
  );

  const isComplete = useCallback(
    (topicId: string, subtopicId: string, childIdx: number) => {
      return !!completed[`${topicId}__${subtopicId}__${childIdx}`];
    },
    [completed],
  );

  const getTimestamp = useCallback(
    (topicId: string, subtopicId: string, childIdx: number) => {
      return timestamps[`${topicId}__${subtopicId}__${childIdx}`] || null;
    },
    [timestamps],
  );

  return { completed, timestamps, toggleComplete, isComplete, getTimestamp, setCompleted, setTimestamps };
}

export function useStreak() {
  const { user } = useAuth();
  const [streakData, setStreakData] = useUserStorage<StreakData>(
    STREAK_KEY,
    user?.id,
    () => ({ currentStreak: 0, lastActiveDate: null, longestStreak: 0 }),
  );

  const recordActivity = useCallback(() => {
    const today = getToday();
    setStreakData((prev) => {
      if (prev.lastActiveDate === today) return prev;

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      const newStreak = prev.lastActiveDate === yesterdayStr ? prev.currentStreak + 1 : 1;
      const longestStreak = Math.max(prev.longestStreak, newStreak);
      return { currentStreak: newStreak, lastActiveDate: today, longestStreak };
    });
  }, [setStreakData]);

  return { ...streakData, recordActivity, setStreakData };
}

export function useNotes() {
  const { user } = useAuth();
  const [notes, setNotes] = useUserStorage<Record<string, string>>(NOTES_KEY, user?.id, emptyRecord);

  const setNote = useCallback(
    (topicId: string, subtopicId: string, note: string) => {
      const key = `${topicId}__${subtopicId}`;
      setNotes((prev) => ({ ...prev, [key]: note }));
    },
    [setNotes],
  );

  const getNote = useCallback(
    (topicId: string, subtopicId: string) => {
      return notes[`${topicId}__${subtopicId}`] || '';
    },
    [notes],
  );

  return { notes, setNote, getNote, setNotes };
}

export function useDailyGoal() {
  const { user } = useAuth();
  const [goalData, setGoalData] = useUserStorage<DailyGoalData>(
    GOAL_KEY,
    user?.id,
    () => ({ target: 5, completed: 0, date: getToday() }),
    (raw) => {
      const parsed = (raw ?? {}) as Partial<DailyGoalData>;
      if (parsed.date !== getToday()) {
        return { target: parsed.target || 5, completed: 0, date: getToday() };
      }
      return {
        target: parsed.target || 5,
        completed: parsed.completed || 0,
        date: parsed.date || getToday(),
      };
    },
  );

  const incrementGoal = useCallback(() => {
    setGoalData((prev) => {
      const today = getToday();
      if (prev.date !== today) {
        return { target: prev.target, completed: 1, date: today };
      }
      return { ...prev, completed: prev.completed + 1 };
    });
  }, [setGoalData]);

  const decrementGoal = useCallback(() => {
    setGoalData((prev) => ({
      ...prev,
      completed: Math.max(0, prev.completed - 1),
    }));
  }, [setGoalData]);

  const setTarget = useCallback(
    (target: number) => {
      setGoalData((prev) => ({ ...prev, target: Math.max(1, target) }));
    },
    [setGoalData],
  );

  return { ...goalData, incrementGoal, decrementGoal, setTarget, setGoalData };
}

export function useHeatmap() {
  const { user } = useAuth();
  const [heatmap, setHeatmap] = useUserStorage<Record<string, number>>(HEATMAP_KEY, user?.id, emptyRecord);

  const recordDay = useCallback(
    (count = 1) => {
      const today = getToday();
      setHeatmap((prev) => ({
        ...prev,
        [today]: (prev[today] || 0) + count,
      }));
    },
    [setHeatmap],
  );

  return { heatmap, recordDay, setHeatmap };
}

export interface ImportedProgressPayload {
  completed?: Record<string, boolean>;
  notes?: Record<string, string>;
  streak?: StreakData;
  heatmap?: Record<string, number>;
  timestamps?: Record<string, string>;
  dailyGoal?: DailyGoalData;
}

export function useExportImport() {
  const { user } = useAuth();
  const userId = user?.id;

  const exportData = useCallback(() => {
    const readStr = (base: string) => {
      const k = keyFor(base, userId);
      return k ? JSON.parse(localStorage.getItem(k) || '{}') : {};
    };
    const data = {
      version: 1,
      exportDate: new Date().toISOString(),
      completed: readStr(STORAGE_KEY),
      notes: readStr(NOTES_KEY),
      streak: readStr(STREAK_KEY),
      heatmap: readStr(HEATMAP_KEY),
      timestamps: readStr(TIMESTAMPS_KEY),
      dailyGoal: readStr(GOAL_KEY),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dsa-war-backup-${getToday()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [userId]);

  const importData = useCallback(
    (file: File): Promise<ImportedProgressPayload> => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const text = typeof e.target?.result === 'string' ? e.target.result : '{}';
            const data = JSON.parse(text) as ImportedProgressPayload;
            const save = (base: string, val: unknown) => {
              const k = keyFor(base, userId);
              if (k && val) localStorage.setItem(k, JSON.stringify(val));
            };
            save(STORAGE_KEY, data.completed);
            save(NOTES_KEY, data.notes);
            save(STREAK_KEY, data.streak);
            save(HEATMAP_KEY, data.heatmap);
            save(TIMESTAMPS_KEY, data.timestamps);
            save(GOAL_KEY, data.dailyGoal);
            resolve(data);
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
      });
    },
    [userId],
  );

  return { exportData, importData };
}

