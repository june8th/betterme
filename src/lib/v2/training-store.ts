"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_V2_SETTINGS,
  type ActiveSessionDraft,
  type V2UserSettings,
  type V2UserTrainingData,
  type WorkoutRoutine,
  type WorkoutSessionLog,
} from "@/lib/v2/training-types";

const V2_STORAGE_KEY = "betterme_v2_training_v1";
const V2_ACTIVE_SESSION_KEY = "betterme_v2_active_session_v1";

interface LocalV2Store {
  profiles: Record<string, V2UserTrainingData>;
}

interface LocalActiveSessions {
  byNickname: Record<string, ActiveSessionDraft>;
}

function normalizeKey(nickname: string): string {
  return nickname.trim().toLowerCase();
}

function createEmptyData(nickname: string): V2UserTrainingData {
  return {
    nickname,
    updatedAt: new Date(0).toISOString(),
    settings: { ...DEFAULT_V2_SETTINGS },
    customRoutines: [],
    sessions: [],
  };
}

function readLocalStore(): LocalV2Store {
  if (typeof window === "undefined") return { profiles: {} };
  try {
    const raw = window.localStorage.getItem(V2_STORAGE_KEY);
    if (!raw) return { profiles: {} };
    const parsed = JSON.parse(raw) as Partial<LocalV2Store>;
    return {
      profiles:
        parsed && typeof parsed.profiles === "object" && parsed.profiles
          ? parsed.profiles
          : {},
    };
  } catch {
    return { profiles: {} };
  }
}

function writeLocalStore(store: LocalV2Store): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(V2_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore Safari private / quota errors
  }
}

function readActiveDraft(nickname: string): ActiveSessionDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(V2_ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalActiveSessions>;
    const key = normalizeKey(nickname);
    return parsed?.byNickname?.[key] ?? null;
  } catch {
    return null;
  }
}

function writeActiveDraft(
  nickname: string,
  draft: ActiveSessionDraft | null
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(V2_ACTIVE_SESSION_KEY);
    const parsed: LocalActiveSessions = raw
      ? (JSON.parse(raw) as LocalActiveSessions)
      : { byNickname: {} };
    if (!parsed.byNickname || typeof parsed.byNickname !== "object") {
      parsed.byNickname = {};
    }
    const key = normalizeKey(nickname);
    if (draft) {
      parsed.byNickname[key] = draft;
    } else {
      delete parsed.byNickname[key];
    }
    window.localStorage.setItem(V2_ACTIVE_SESSION_KEY, JSON.stringify(parsed));
  } catch {
    // ignore
  }
}

export interface UseV2TrainingStoreResult {
  hydrated: boolean;
  syncing: boolean;
  data: V2UserTrainingData;
  activeDraft: ActiveSessionDraft | null;
  setActiveDraft: (
    next:
      | ActiveSessionDraft
      | null
      | ((prev: ActiveSessionDraft | null) => ActiveSessionDraft | null)
  ) => void;
  saveSession: (session: WorkoutSessionLog) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  saveCustomRoutine: (routine: WorkoutRoutine) => Promise<void>;
  deleteCustomRoutine: (routineId: string) => Promise<void>;
  updateSettings: (partial: Partial<V2UserSettings>) => Promise<void>;
  syncNow: () => Promise<void>;
}

export function useV2TrainingStore(
  nickname: string | null
): UseV2TrainingStoreResult {
  const safeNickname = nickname?.trim() || "";
  const [hydrated, setHydrated] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [data, setData] = useState<V2UserTrainingData>(() =>
    createEmptyData(safeNickname)
  );
  const [activeDraft, setActiveDraftState] = useState<ActiveSessionDraft | null>(
    null
  );

  const dataRef = useRef<V2UserTrainingData>(data);
  const activeNicknameRef = useRef<string>(safeNickname);

  const persistLocal = useCallback((nick: string, nextData: V2UserTrainingData) => {
    dataRef.current = nextData;
    setData(nextData);
    if (!nick) return;
    const store = readLocalStore();
    store.profiles[normalizeKey(nick)] = nextData;
    writeLocalStore(store);
  }, []);

  const syncWithServer = useCallback(
    async (nick: string, localSnapshot: V2UserTrainingData) => {
      if (!nick) return;
      setSyncing(true);
      try {
        const res = await fetch("/api/v2/training", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "sync_profile",
            nickname: nick,
            data: localSnapshot,
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          data?: V2UserTrainingData;
        };
        if (json.ok && json.data && activeNicknameRef.current === nick) {
          persistLocal(nick, json.data);
        }
      } catch {
        // offline fallback: local storage remains intact
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal]
  );

  // Hydrate when nickname changes
  useEffect(() => {
    activeNicknameRef.current = safeNickname;
    if (!safeNickname) {
      setData(createEmptyData(""));
      setActiveDraftState(null);
      setHydrated(true);
      return;
    }

    const store = readLocalStore();
    const existing = store.profiles[normalizeKey(safeNickname)] ?? createEmptyData(safeNickname);
    existing.nickname = safeNickname;
    dataRef.current = existing;
    setData(existing);
    setActiveDraftState(readActiveDraft(safeNickname));
    setHydrated(true);

    void syncWithServer(safeNickname, existing);
  }, [safeNickname, syncWithServer]);

  const setActiveDraft = useCallback(
    (
      next:
        | ActiveSessionDraft
        | null
        | ((prev: ActiveSessionDraft | null) => ActiveSessionDraft | null)
    ) => {
      setActiveDraftState((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        if (activeNicknameRef.current) {
          writeActiveDraft(activeNicknameRef.current, resolved);
        }
        return resolved;
      });
    },
    []
  );

  const saveSession = useCallback(
    async (session: WorkoutSessionLog) => {
      const nick = activeNicknameRef.current;
      if (!nick) return;

      const current = dataRef.current;
      const nextSessions = [
        session,
        ...current.sessions.filter((s) => s.id !== session.id),
      ].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));

      const nextData: V2UserTrainingData = {
        ...current,
        nickname: nick,
        updatedAt: new Date().toISOString(),
        sessions: nextSessions,
      };
      persistLocal(nick, nextData);

      setSyncing(true);
      try {
        const res = await fetch("/api/v2/training", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_session",
            nickname: nick,
            session,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            data?: V2UserTrainingData;
          };
          if (json.ok && json.data && activeNicknameRef.current === nick) {
            persistLocal(nick, json.data);
          }
        }
      } catch {
        // local copy already persisted
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal]
  );

  const deleteSession = useCallback(
    async (sessionId: string) => {
      const nick = activeNicknameRef.current;
      if (!nick) return;

      const current = dataRef.current;
      const nextData: V2UserTrainingData = {
        ...current,
        nickname: nick,
        updatedAt: new Date().toISOString(),
        sessions: current.sessions.filter((s) => s.id !== sessionId),
      };
      persistLocal(nick, nextData);

      setSyncing(true);
      try {
        const res = await fetch("/api/v2/training", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "delete_session",
            nickname: nick,
            sessionId,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            data?: V2UserTrainingData;
          };
          if (json.ok && json.data && activeNicknameRef.current === nick) {
            persistLocal(nick, json.data);
          }
        }
      } catch {
        // ignore
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal]
  );

  const saveCustomRoutine = useCallback(
    async (routine: WorkoutRoutine) => {
      const nick = activeNicknameRef.current;
      if (!nick) return;

      const stamped: WorkoutRoutine = {
        ...routine,
        isStarter: false,
        updatedAt: new Date().toISOString(),
      };
      const current = dataRef.current;
      const nextRoutines = [
        stamped,
        ...current.customRoutines.filter((r) => r.id !== stamped.id),
      ];
      const nextData: V2UserTrainingData = {
        ...current,
        nickname: nick,
        updatedAt: new Date().toISOString(),
        customRoutines: nextRoutines,
      };
      persistLocal(nick, nextData);

      setSyncing(true);
      try {
        const res = await fetch("/api/v2/training", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_routine",
            nickname: nick,
            routine: stamped,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            data?: V2UserTrainingData;
          };
          if (json.ok && json.data && activeNicknameRef.current === nick) {
            persistLocal(nick, json.data);
          }
        }
      } catch {
        // ignore
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal]
  );

  const deleteCustomRoutine = useCallback(
    async (routineId: string) => {
      const nick = activeNicknameRef.current;
      if (!nick) return;

      const current = dataRef.current;
      const nextData: V2UserTrainingData = {
        ...current,
        nickname: nick,
        updatedAt: new Date().toISOString(),
        customRoutines: current.customRoutines.filter((r) => r.id !== routineId),
      };
      persistLocal(nick, nextData);

      setSyncing(true);
      try {
        const res = await fetch("/api/v2/training", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "delete_routine",
            nickname: nick,
            routineId,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            data?: V2UserTrainingData;
          };
          if (json.ok && json.data && activeNicknameRef.current === nick) {
            persistLocal(nick, json.data);
          }
        }
      } catch {
        // ignore
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal]
  );

  const updateSettings = useCallback(
    async (partial: Partial<V2UserSettings>) => {
      const nick = activeNicknameRef.current;
      if (!nick) return;

      const current = dataRef.current;
      const nextSettings: V2UserSettings = {
        ...current.settings,
        ...partial,
      };
      const nextData: V2UserTrainingData = {
        ...current,
        nickname: nick,
        updatedAt: new Date().toISOString(),
        settings: nextSettings,
      };
      persistLocal(nick, nextData);

      setSyncing(true);
      try {
        const res = await fetch("/api/v2/training", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update_settings",
            nickname: nick,
            settings: nextSettings,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            data?: V2UserTrainingData;
          };
          if (json.ok && json.data && activeNicknameRef.current === nick) {
            persistLocal(nick, json.data);
          }
        }
      } catch {
        // ignore
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal]
  );

  const syncNow = useCallback(async () => {
    const nick = activeNicknameRef.current;
    if (!nick) return;
    await syncWithServer(nick, dataRef.current);
  }, [syncWithServer]);

  return {
    hydrated,
    syncing,
    data,
    activeDraft,
    setActiveDraft,
    saveSession,
    deleteSession,
    saveCustomRoutine,
    deleteCustomRoutine,
    updateSettings,
    syncNow,
  };
}
