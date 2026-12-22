import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'dsa-war-progress';
const STREAK_KEY = 'dsa-war-streak';
const NOTES_KEY = 'dsa-war-notes';
const GOAL_KEY = 'dsa-war-daily-goal';
const HEATMAP_KEY = 'dsa-war-heatmap';
const TIMESTAMPS_KEY = 'dsa-war-timestamps';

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

export function useProgress() {
  const [completed, setCompleted] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [timestamps, setTimestamps] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(TIMESTAMPS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
  }, [completed]);

  useEffect(() => {
    localStorage.setItem(TIMESTAMPS_KEY, JSON.stringify(timestamps));
  }, [timestamps]);

  const toggleComplete = useCallback((topicId: string, subtopicId: string, childIdx: number) => {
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
  }, []);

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
  const [streakData, setStreakData] = useState<StreakData>(() => {
    try {
      const saved = localStorage.getItem(STREAK_KEY);
      return saved ? JSON.parse(saved) : { currentStreak: 0, lastActiveDate: null, longestStreak: 0 };
    } catch {
      return { currentStreak: 0, lastActiveDate: null, longestStreak: 0 };
    }
  });

  useEffect(() => {
    localStorage.setItem(STREAK_KEY, JSON.stringify(streakData));
  }, [streakData]);

  const recordActivity = useCallback(() => {
    const today = getToday();
    setStreakData((prev) => {
      if (prev.lastActiveDate === today) return prev;

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      let newStreak: number;
      if (prev.lastActiveDate === yesterdayStr) {
        newStreak = prev.currentStreak + 1;
      } else {
        newStreak = 1;
      }
      const longestStreak = Math.max(prev.longestStreak, newStreak);
      return { currentStreak: newStreak, lastActiveDate: today, longestStreak };
    });
  }, []);

  return { ...streakData, recordActivity, setStreakData };
}

export function useNotes() {
  const [notes, setNotes] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(NOTES_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  }, [notes]);

  const setNote = useCallback((topicId: string, subtopicId: string, note: string) => {
    const key = `${topicId}__${subtopicId}`;
    setNotes((prev) => ({ ...prev, [key]: note }));
  }, []);

  const getNote = useCallback(
    (topicId: string, subtopicId: string) => {
      return notes[`${topicId}__${subtopicId}`] || '';
    },
    [notes],
  );

  return { notes, setNote, getNote, setNotes };
}

export function useDailyGoal() {
  const [goalData, setGoalData] = useState<DailyGoalData>(() => {
    try {
      const saved = localStorage.getItem(GOAL_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<DailyGoalData>;
        if (parsed.date !== getToday()) {
          return { target: parsed.target || 5, completed: 0, date: getToday() };
        }
        return {
          target: parsed.target || 5,
          completed: parsed.completed || 0,
          date: parsed.date || getToday(),
        };
      }
      return { target: 5, completed: 0, date: getToday() };
    } catch {
      return { target: 5, completed: 0, date: getToday() };
    }
  });

  useEffect(() => {
    localStorage.setItem(GOAL_KEY, JSON.stringify(goalData));
  }, [goalData]);

  const incrementGoal = useCallback(() => {
    setGoalData((prev) => {
      const today = getToday();
      if (prev.date !== today) {
        return { target: prev.target, completed: 1, date: today };
      }
      return { ...prev, completed: prev.completed + 1 };
    });
  }, []);

  const decrementGoal = useCallback(() => {
    setGoalData((prev) => ({
      ...prev,
      completed: Math.max(0, prev.completed - 1),
    }));
  }, []);

  const setTarget = useCallback((target: number) => {
    setGoalData((prev) => ({ ...prev, target: Math.max(1, target) }));
  }, []);

  return { ...goalData, incrementGoal, decrementGoal, setTarget, setGoalData };
}

export function useHeatmap() {
  const [heatmap, setHeatmap] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(HEATMAP_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(HEATMAP_KEY, JSON.stringify(heatmap));
  }, [heatmap]);

  const recordDay = useCallback((count = 1) => {
    const today = getToday();
    setHeatmap((prev) => ({
      ...prev,
      [today]: (prev[today] || 0) + count,
    }));
  }, []);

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
  const exportData = useCallback(() => {
    const data = {
      version: 1,
      exportDate: new Date().toISOString(),
      completed: JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'),
      notes: JSON.parse(localStorage.getItem(NOTES_KEY) || '{}'),
      streak: JSON.parse(localStorage.getItem(STREAK_KEY) || '{}'),
      heatmap: JSON.parse(localStorage.getItem(HEATMAP_KEY) || '{}'),
      timestamps: JSON.parse(localStorage.getItem(TIMESTAMPS_KEY) || '{}'),
      dailyGoal: JSON.parse(localStorage.getItem(GOAL_KEY) || '{}'),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dsa-war-backup-${getToday()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const importData = useCallback((file: File): Promise<ImportedProgressPayload> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const text = typeof e.target?.result === 'string' ? e.target.result : '{}';
          const data = JSON.parse(text) as ImportedProgressPayload;
          if (data.completed) localStorage.setItem(STORAGE_KEY, JSON.stringify(data.completed));
          if (data.notes) localStorage.setItem(NOTES_KEY, JSON.stringify(data.notes));
          if (data.streak) localStorage.setItem(STREAK_KEY, JSON.stringify(data.streak));
          if (data.heatmap) localStorage.setItem(HEATMAP_KEY, JSON.stringify(data.heatmap));
          if (data.timestamps) localStorage.setItem(TIMESTAMPS_KEY, JSON.stringify(data.timestamps));
          if (data.dailyGoal) localStorage.setItem(GOAL_KEY, JSON.stringify(data.dailyGoal));
          resolve(data);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }, []);

  return { exportData, importData };
}

