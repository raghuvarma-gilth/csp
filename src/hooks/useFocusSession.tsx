import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useRefreshLearningState } from "@/hooks/useLearning";
import { callFunction } from "@/lib/api";

export const FOCUS_TARGETS = [15, 25, 45, 60, 90];

export const formatFocusDuration = (seconds: number) => {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
};

export interface FocusStartResponse {
  sessionId: string;
  startedAt: string;
  targetMinutes: number;
  closedStale: number;
}

export interface FocusStopResponse {
  sessionId: string;
  presentSeconds: number;
  elapsedSeconds: number;
  awayEvents: number;
  interactionCount: number;
  durationMinutes: number;
  completed: boolean;
  presentPercent: number | null;
}

interface FocusSessionContextValue {
  targetMinutes: number;
  setTargetMinutes: (minutes: number) => void;
  conceptId: string;
  setConceptId: (id: string) => void;
  sessionId: string | null;
  startedAt: number | null;
  summary: FocusStopResponse | null;
  presentSeconds: number;
  awayEvents: number;
  interactionCount: number;
  elapsedSeconds: number;
  startSession: () => void;
  starting: boolean;
  startError: unknown;
  stopSession: () => void;
  stopping: boolean;
  stopError: unknown;
}

const FocusSessionContext = createContext<FocusSessionContextValue | undefined>(undefined);

/**
 * Persistent focus session state mounted above the router so navigating
 * between sidebar sections does not unmount or stop an active timer.
 */
export const FocusSessionProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const refreshLearningState = useRefreshLearningState();

  const [targetMinutes, setTargetMinutes] = useState(25);
  const [conceptId, setConceptId] = useState("none");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [summary, setSummary] = useState<FocusStopResponse | null>(null);

  const present = useRef(0);
  const away = useRef(0);
  const interactions = useRef(0);
  const lastInteraction = useRef(0);

  /** Bumped once a second while a session is active to update live displays. */
  const [, redraw] = useState(0);

  useEffect(() => {
    if (user) return;
    present.current = 0;
    away.current = 0;
    interactions.current = 0;
    setSessionId(null);
    setStartedAt(null);
    setSummary(null);
  }, [user]);

  const counters = useCallback(
    () => ({
      sessionId: sessionId!,
      presentSeconds: Math.round(present.current),
      awayEvents: away.current,
      interactionCount: interactions.current,
    }),
    [sessionId],
  );

  const start = useMutation({
    mutationFn: () =>
      callFunction<FocusStartResponse>("focus/start", {
        targetMinutes,
        conceptId: conceptId === "none" ? null : conceptId,
        cameraEnabled: false,
      }),
    onSuccess: (data) => {
      present.current = 0;
      away.current = 0;
      interactions.current = 0;
      setSummary(null);
      setSessionId(data.sessionId);
      setStartedAt(Date.parse(data.startedAt) || Date.now());
    },
  });

  const progress = useMutation({
    mutationFn: () => callFunction<{ presentSeconds: number }>("focus/progress", counters()),
  });

  const stop = useMutation({
    mutationFn: () => callFunction<FocusStopResponse>("focus/stop", counters()),
    onSuccess: (data) => {
      setSummary(data);
      setSessionId(null);
      setStartedAt(null);
      refreshLearningState();
      void queryClient.invalidateQueries({ queryKey: ["focus-history"] });
    },
  });

  useEffect(() => {
    if (!sessionId) return;

    const onVisibility = () => {
      if (document.visibilityState === "hidden") away.current += 1;
    };
    const onInteract = () => {
      const stamp = Date.now();
      if (stamp - lastInteraction.current < 1000) return;
      lastInteraction.current = stamp;
      interactions.current += 1;
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onInteract);
    window.addEventListener("pointerdown", onInteract);
    window.addEventListener("scroll", onInteract, { passive: true });

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") present.current += 1;
      redraw((value) => value + 1);
    }, 1000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onInteract);
      window.removeEventListener("pointerdown", onInteract);
      window.removeEventListener("scroll", onInteract);
      window.clearInterval(timer);
    };
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    const timer = window.setInterval(() => progress.mutate(), 30_000);
    return () => window.clearInterval(timer);
    // `progress` is a stable mutation object from react-query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const elapsedSeconds = startedAt ? (Date.now() - startedAt) / 1000 : 0;

  const startSession = useCallback(() => {
    start.mutate();
  }, [start]);

  const stopSession = useCallback(() => {
    stop.mutate();
  }, [stop]);

  const value = useMemo<FocusSessionContextValue>(
    () => ({
      targetMinutes,
      setTargetMinutes,
      conceptId,
      setConceptId,
      sessionId,
      startedAt,
      summary,
      presentSeconds: present.current,
      awayEvents: away.current,
      interactionCount: interactions.current,
      elapsedSeconds,
      startSession,
      starting: start.isPending,
      startError: start.error,
      stopSession,
      stopping: stop.isPending,
      stopError: stop.error,
    }),
    // `elapsedSeconds` and refs refresh every second via `redraw` when active.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      targetMinutes,
      conceptId,
      sessionId,
      startedAt,
      summary,
      elapsedSeconds,
      startSession,
      start.isPending,
      start.error,
      stopSession,
      stop.isPending,
      stop.error,
    ],
  );

  return <FocusSessionContext.Provider value={value}>{children}</FocusSessionContext.Provider>;
};

export const useFocusSession = () => {
  const context = useContext(FocusSessionContext);
  if (!context) {
    throw new Error("useFocusSession must be used within a FocusSessionProvider");
  }
  return context;
};
