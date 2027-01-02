"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getTodayKey } from "@/lib/date-utils";
import {
  ALL_MUSCLES,
  EQUIPMENT_META,
  EXERCISE_LIBRARY,
  getExerciseById,
  MUSCLE_META,
} from "@/lib/v2/exercise-library";
import {
  calculateAllStrengthRanks,
  calculateSessionMetrics,
  calculateSessionMuscleSets,
  checkSetIsNewPR,
  computeOverloadSuggestion,
  formatSetCompact,
  getLastExercisePerformance,
} from "@/lib/v2/training-analytics";
import type {
  ActiveSessionDraft,
  ExerciseDefinition,
  LoggedExercise,
  LoggedSet,
  MuscleGroup,
  SetType,
  V2UserSettings,
  WorkoutSessionLog,
} from "@/lib/v2/training-types";
import MuscleBodyMapSvg from "@/components/v2/MuscleBodyMapSvg";
import TierBadge from "@/components/v2/TierBadge";

export interface LiveSessionSheetProps {
  isOpen: boolean;
  draft: ActiveSessionDraft | null;
  priorSessions: WorkoutSessionLog[];
  settings: V2UserSettings;
  onUpdateDraft: (
    next:
      | ActiveSessionDraft
      | null
      | ((prev: ActiveSessionDraft | null) => ActiveSessionDraft | null)
  ) => void;
  onMinimize: () => void;
  onOpenExerciseGuide: (exercise: ExerciseDefinition) => void;
  onFinishSession: (
    session: WorkoutSessionLog,
    syncToMainCalendar: boolean
  ) => Promise<void> | void;
}

const SET_TYPE_CYCLE: SetType[] = ["normal", "warmup", "failure", "drop"];

const SET_TYPE_STYLE: Record<
  SetType,
  { badge: string; label: string; cls: string }
> = {
  normal: {
    badge: "",
    label: "일반",
    cls: "bg-[#F1ECE2] text-[#4A453E]",
  },
  warmup: {
    badge: "W",
    label: "웜업",
    cls: "bg-[#FEF3C7] text-[#92400E]",
  },
  failure: {
    badge: "F",
    label: "실패지점",
    cls: "bg-[#FDEEEB] text-[#B8412E]",
  },
  drop: {
    badge: "D",
    label: "드롭셋",
    cls: "bg-[#EBF2FE] text-[#2F5DA8]",
  },
};

function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function playGentleChime(enabled: boolean, kind: "tick" | "done" | "pr") {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "pr") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === "done") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(783.99, now + 0.12);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.36);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 450);
  } catch {
    // ignore audio block
  }
  if (kind === "done" && typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate([80, 50, 80]);
    } catch {
      // ignore
    }
  }
}

export default function LiveSessionSheet({
  isOpen,
  draft,
  priorSessions,
  settings,
  onUpdateDraft,
  onMinimize,
  onOpenExerciseGuide,
  onFinishSession,
}: LiveSessionSheetProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restRemainingSec, setRestRemainingSec] = useState(0);
  const [restTotalSec, setRestTotalSec] = useState(60);
  const [restRunning, setRestRunning] = useState(false);

  // Inline hold timer for duration moves (e.g. Plank / Wall sit)
  const [holdTarget, setHoldTarget] = useState<{
    exIdx: number;
    setId: string;
    startedAtMs: number;
    elapsedSec: number;
  } | null>(null);

  const [appliedOverload, setAppliedOverload] = useState<Record<string, boolean>>({});
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [addMuscleFilter, setAddMuscleFilter] = useState<MuscleGroup | "all">("all");
  const [showRecap, setShowRecap] = useState(false);
  const [syncToCalendar, setSyncToCalendar] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setLiveToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setLiveToast(null);
    }, 2600);
  }, []);

  // Lock background body scroll when open
  useEffect(() => {
    if (!isOpen || !draft) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen, draft]);

  // Reset transient modal flags when switching draft id
  useEffect(() => {
    setShowRecap(false);
    setConfirmDiscard(false);
    setAppliedOverload({});
    setAddPickerOpen(false);
    setHoldTarget(null);
  }, [draft?.id]);

  // Elapsed session clock
  useEffect(() => {
    if (!draft) return;
    const startMs = Date.parse(draft.startedAt) || Date.now();
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [draft]);

  // Rest timer countdown
  useEffect(() => {
    if (!restRunning) return;
    const id = setInterval(() => {
      setRestRemainingSec((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          playGentleChime(settings.soundEnabled, "done");
          triggerToast("휴식 완료! 다음 세트를 시작해 보세요 💪");
          return 0;
        }
        if (prev === 4) {
          playGentleChime(settings.soundEnabled, "tick");
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restRunning, settings.soundEnabled, triggerToast]);

  // Inline duration hold timer
  useEffect(() => {
    if (!holdTarget) return;
    const id = setInterval(() => {
      setHoldTarget((prev) =>
        prev
          ? {
              ...prev,
              elapsedSec: Math.max(
                0,
                Math.floor((Date.now() - prev.startedAtMs) / 1000)
              ),
            }
          : null
      );
    }, 250);
    return () => clearInterval(id);
  }, [holdTarget]);

  const startRestTimer = useCallback((seconds: number) => {
    const safe = Math.max(15, seconds);
    setRestTotalSec(safe);
    setRestRemainingSec(safe);
    setRestRunning(true);
  }, []);

  const adjustRestTimer = (deltaSec: number) => {
    setRestRemainingSec((prev) => {
      const next = Math.max(5, prev + deltaSec);
      setRestTotalSec((tot) => Math.max(tot, next));
      return next;
    });
  };

  const filteredAddExercises = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (
        addMuscleFilter !== "all" &&
        !ex.primaryMuscles.includes(addMuscleFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ex.nameKo.toLowerCase().includes(q) ||
        ex.nameEn.toLowerCase().includes(q)
      );
    });
  }, [addSearch, addMuscleFilter]);

  const liveMetrics = useMemo(() => {
    if (!draft) {
      return { totalVolumeKg: 0, completedWorkingSets: 0, prCount: 0 };
    }
    return calculateSessionMetrics(draft.exercises);
  }, [draft]);

  const totalSetsPlanned = useMemo(() => {
    if (!draft) return 0;
    return draft.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  }, [draft]);

  const totalSetsChecked = useMemo(() => {
    if (!draft) return 0;
    return draft.exercises.reduce(
      (sum, e) => sum + e.sets.filter((s) => s.completed).length,
      0
    );
  }, [draft]);

  // Compute rank comparison for Recap view
  const recapData = useMemo(() => {
    if (!showRecap || !draft) return null;
    const finishedAt = new Date().toISOString();
    const previewSession: WorkoutSessionLog = {
      id: draft.id,
      dateKey: getTodayKey(),
      startedAt: draft.startedAt,
      finishedAt,
      durationSec: Math.max(60, elapsedSec),
      routineId: draft.routineId,
      routineName: draft.routineName,
      exercises: draft.exercises,
      totalVolumeKg: liveMetrics.totalVolumeKg,
      completedWorkingSets: liveMetrics.completedWorkingSets,
      prCount: liveMetrics.prCount,
      note: draft.note.trim() || undefined,
      syncedToCalendar: syncToCalendar,
    };

    const beforeRanks = calculateAllStrengthRanks(priorSessions, settings);
    const afterRanks = calculateAllStrengthRanks(
      [previewSession, ...priorSessions],
      settings
    );

    const beforeMap = new Map(
      beforeRanks.exerciseRanks.map((r) => [r.exercise.id, r.rank])
    );

    const trainedExerciseIds = new Set(
      draft.exercises
        .filter((e) => e.sets.some((s) => s.completed && s.type !== "warmup"))
        .map((e) => e.exerciseId)
    );

    const rankHighlights = afterRanks.exerciseRanks
      .filter((r) => trainedExerciseIds.has(r.exercise.id))
      .map((r) => {
        const prev = beforeMap.get(r.exercise.id);
        const improved =
          !prev || r.rank.displayLabel !== prev.displayLabel;
        return {
          exercise: r.exercise,
          prevLabel: prev?.displayLabel ?? null,
          nextRank: r.rank,
          improved,
        };
      });

    return {
      previewSession,
      sessionMuscleSets: calculateSessionMuscleSets(draft.exercises),
      rankHighlights,
    };
  }, [showRecap, draft, elapsedSec, liveMetrics, priorSessions, settings, syncToCalendar]);

  if (!isOpen || !draft) return null;

  const updateExerciseSet = (
    exIdx: number,
    setId: string,
    patch: Partial<LoggedSet>
  ) => {
    onUpdateDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
          };
        }),
      };
    });
  };

  const handleCycleSetType = (exIdx: number, setObj: LoggedSet) => {
    const idx = SET_TYPE_CYCLE.indexOf(setObj.type);
    const nextType = SET_TYPE_CYCLE[(idx + 1) % SET_TYPE_CYCLE.length];
    updateExerciseSet(exIdx, setObj.id, {
      type: nextType,
      isPR: nextType === "warmup" ? false : setObj.isPR,
    });
    triggerToast(`세트 유형: ${SET_TYPE_STYLE[nextType].label}`);
  };

  const handleToggleSetComplete = (exIdx: number, setObj: LoggedSet) => {
    const loggedEx = draft.exercises[exIdx];
    const def = getExerciseById(loggedEx.exerciseId);
    const nextCompleted = !setObj.completed;

    let isPR = false;
    if (nextCompleted && def) {
      const candidate: LoggedSet = { ...setObj, completed: true };
      const otherSets = loggedEx.sets.filter((s) => s.id !== setObj.id);
      isPR = checkSetIsNewPR(def.id, candidate, priorSessions, otherSets);
    }

    updateExerciseSet(exIdx, setObj.id, {
      completed: nextCompleted,
      isPR,
    });

    if (nextCompleted) {
      if (isPR) {
        playGentleChime(settings.soundEnabled, "pr");
        triggerToast(`🏆 ${def?.nameKo ?? ""} 신기록(PR) 달성!`);
      }
      if (setObj.type !== "warmup") {
        startRestTimer(def?.defaultRestSec ?? settings.defaultRestSec);
      }
    }
  };

  const handleToggleHoldTimer = (exIdx: number, setObj: LoggedSet) => {
    if (holdTarget && holdTarget.exIdx === exIdx && holdTarget.setId === setObj.id) {
      const recordedSec = Math.max(1, holdTarget.elapsedSec);
      setHoldTarget(null);
      const loggedEx = draft.exercises[exIdx];
      const def = getExerciseById(loggedEx.exerciseId);
      const candidate: LoggedSet = {
        ...setObj,
        durationSec: recordedSec,
        completed: true,
      };
      const isPR = def
        ? checkSetIsNewPR(
            def.id,
            candidate,
            priorSessions,
            loggedEx.sets.filter((s) => s.id !== setObj.id)
          )
        : false;
      updateExerciseSet(exIdx, setObj.id, {
        durationSec: recordedSec,
        completed: true,
        isPR,
      });
      if (isPR) {
        playGentleChime(settings.soundEnabled, "pr");
        triggerToast(`🏆 ${def?.nameKo ?? ""} ${recordedSec}초 신기록(PR)!`);
      } else {
        playGentleChime(settings.soundEnabled, "done");
      }
      if (setObj.type !== "warmup") {
        startRestTimer(def?.defaultRestSec ?? settings.defaultRestSec);
      }
      return;
    }

    setHoldTarget({
      exIdx,
      setId: setObj.id,
      startedAtMs: Date.now(),
      elapsedSec: 0,
    });
  };

  const handleAddSet = (exIdx: number) => {
    onUpdateDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          const lastSet = ex.sets[ex.sets.length - 1];
          const def = getExerciseById(ex.exerciseId);
          const newSet: LoggedSet = {
            id: `set_${Date.now().toString(36)}_${ex.sets.length + 1}`,
            type: "normal",
            weightKg: lastSet?.weightKg ?? def?.defaultWeightKg,
            reps:
              lastSet?.reps ??
              (def?.trackingType !== "duration" ? def?.repRange[0] ?? 10 : undefined),
            durationSec:
              lastSet?.durationSec ??
              (def?.trackingType === "duration" ? def?.repRange[0] ?? 30 : undefined),
            completed: false,
          };
          return { ...ex, sets: [...ex.sets, newSet] };
        }),
      };
    });
  };

  const handleRemoveSet = (exIdx: number, setId: string) => {
    onUpdateDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          if (ex.sets.length <= 1) return ex;
          return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
        }),
      };
    });
  };

  const handleRemoveExercise = (exIdx: number) => {
    onUpdateDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.filter((_, i) => i !== exIdx),
      };
    });
  };

  const handleAddExerciseToDraft = (ex: ExerciseDefinition) => {
    const lastPerf = getLastExercisePerformance(ex.id, priorSessions);
    const sets: LoggedSet[] = Array.from({ length: ex.defaultSets }, (_, idx) => {
      const prevSet = lastPerf?.sets[idx] ?? lastPerf?.sets[0];
      return {
        id: `set_${Date.now().toString(36)}_${idx + 1}`,
        type: "normal",
        ...(ex.trackingType === "weight_reps"
          ? {
              weightKg: prevSet?.weightKg ?? ex.defaultWeightKg ?? 6,
              reps: prevSet?.reps ?? ex.repRange[0],
            }
          : ex.trackingType === "duration"
          ? { durationSec: prevSet?.durationSec ?? ex.repRange[0] }
          : { reps: prevSet?.reps ?? ex.repRange[0] }),
        completed: false,
      };
    });

    onUpdateDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: [...prev.exercises, { exerciseId: ex.id, sets }],
      };
    });
    setAddPickerOpen(false);
    triggerToast(`${ex.nameKo} 추가됨`);
  };

  const handleApplyOverload = (
    exIdx: number,
    exerciseId: string,
    patch: { weightKg?: number; reps?: number; durationSec?: number }
  ) => {
    onUpdateDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) => {
              if (s.completed || s.type === "warmup") return s;
              return {
                ...s,
                ...(patch.weightKg !== undefined ? { weightKg: patch.weightKg } : {}),
                ...(patch.reps !== undefined ? { reps: patch.reps } : {}),
                ...(patch.durationSec !== undefined
                  ? { durationSec: patch.durationSec }
                  : {}),
              };
            }),
          };
        }),
      };
    });
    setAppliedOverload((prev) => ({ ...prev, [exerciseId]: true }));
    triggerToast("추천 목표를 미완료 세트에 적용했어요 ✓");
  };

  const handleConfirmFinish = async () => {
    if (!recapData || saving) return;
    setSaving(true);
    try {
      await onFinishSession(recapData.previewSession, syncToCalendar);
      setRestRunning(false);
      setHoldTarget(null);
      setShowRecap(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 !mt-0 z-40 flex justify-center bg-[#FAF7F2]"
      role="dialog"
      aria-modal="true"
      aria-label="실시간 운동 기록"
    >
      <div className="flex h-dvh w-full max-w-[430px] flex-col bg-[#FAF7F2] shadow-[0_0_50px_rgba(44,42,39,0.12)]">
        {/* Top Active Session Header */}
        <header className="shrink-0 border-b border-[#EAE3D5] bg-white/95 px-4 pt-safe pb-3 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={showRecap ? () => setShowRecap(false) : onMinimize}
              className="inline-flex items-center gap-1 rounded-full border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#4A453E] transition active:scale-95"
            >
              <span>{showRecap ? "← 수정" : "⌄ 축소"}</span>
            </button>

            <div className="text-center min-w-0">
              <p className="truncate text-xs font-extrabold text-[#2C2A27]">
                {draft.routineName}
              </p>
              <p className="text-[11px] font-bold text-[#6CA824]">
                ⏱ {formatClock(elapsedSec)} · {totalSetsChecked}/{totalSetsPlanned}세트
              </p>
            </div>

            {!showRecap ? (
              <button
                type="button"
                onClick={() => {
                  if (totalSetsChecked === 0) {
                    triggerToast("최소 1개 세트를 체크(✓)한 뒤 완료해 주세요.");
                    return;
                  }
                  setRestRunning(false);
                  setShowRecap(true);
                }}
                className="rounded-full bg-[#6CA824] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#5E941E] active:scale-95"
              >
                완료 ✓
              </button>
            ) : (
              <span className="w-[62px]" />
            )}
          </div>
        </header>

        {/* BODY: Either Recap View OR Live Set-by-Set Logger */}
        {showRecap && recapData ? (
          <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
            <div className="rounded-[26px] border border-[#CBE0AE] bg-gradient-to-br from-[#F2F9E8] to-[#E4F1D1] p-5 text-center">
              <p className="text-xs font-extrabold text-[#4E7E16]">
                WORKOUT COMPLETE
              </p>
              <h2 className="mt-1 text-[22px] font-extrabold tracking-tight text-[#253612]">
                오늘 운동 멋지게 끝냈어요! 🎉
              </h2>
              <p className="mt-1 text-xs font-medium text-[#526936]">
                기록을 저장하면 근육 바디맵, 근력 티어, 메인 달력에 바로 반영됩니다.
              </p>

              <div className="mt-4 grid grid-cols-4 gap-2">
                <div className="rounded-2xl bg-white/90 p-2.5">
                  <p className="text-[10px] font-semibold text-[#8C8479]">시간</p>
                  <p className="text-xs font-extrabold text-[#2C2A27]">
                    {Math.max(1, Math.round(elapsedSec / 60))}분
                  </p>
                </div>
                <div className="rounded-2xl bg-white/90 p-2.5">
                  <p className="text-[10px] font-semibold text-[#8C8479]">세트</p>
                  <p className="text-xs font-extrabold text-[#2C2A27]">
                    {liveMetrics.completedWorkingSets}세트
                  </p>
                </div>
                <div className="rounded-2xl bg-white/90 p-2.5">
                  <p className="text-[10px] font-semibold text-[#8C8479]">볼륨</p>
                  <p className="text-xs font-extrabold text-[#2C2A27]">
                    {liveMetrics.totalVolumeKg > 0
                      ? `${liveMetrics.totalVolumeKg.toLocaleString()}kg`
                      : "맨몸"}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/90 p-2.5">
                  <p className="text-[10px] font-semibold text-[#8C8479]">신기록</p>
                  <p className="text-xs font-extrabold text-[#D97706]">
                    {liveMetrics.prCount > 0 ? `🏆 ${liveMetrics.prCount}` : "완료"}
                  </p>
                </div>
              </div>
            </div>

            {/* Session Muscle Map */}
            <div className="rounded-[24px] border border-[#ECE5D8] bg-white p-4">
              <h3 className="mb-2 text-xs font-extrabold text-[#2C2A27]">
                오늘 자극한 근육 부위
              </h3>
              <MuscleBodyMapSvg
                mode="volume"
                sessionSetCounts={recapData.sessionMuscleSets}
                compact
              />
            </div>

            {/* Rank Highlights */}
            {recapData.rankHighlights.length > 0 && (
              <div className="rounded-[24px] border border-[#ECE5D8] bg-white p-4">
                <h3 className="mb-2.5 text-xs font-extrabold text-[#2C2A27]">
                  종목별 근력 티어 반영
                </h3>
                <div className="space-y-2">
                  {recapData.rankHighlights.map((item) => (
                    <div
                      key={item.exercise.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#2C2A27]">
                          {item.exercise.nameKo}
                        </p>
                        {item.improved && item.prevLabel && (
                          <p className="text-[10px] font-bold text-[#5B8E1D]">
                            티어 상승! {item.prevLabel} → {item.nextRank.displayLabel}
                          </p>
                        )}
                      </div>
                      <TierBadge
                        tier={item.nextRank.tier}
                        label={item.nextRank.displayLabel}
                        size="sm"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Memo & Main Calendar Sync Toggle */}
            <div className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A453E]">
                  오늘 운동 한 줄 메모 (선택)
                </label>
                <input
                  type="text"
                  value={draft.note}
                  onChange={(e) =>
                    onUpdateDraft((prev) =>
                      prev ? { ...prev, note: e.target.value.slice(0, 60) } : prev
                    )
                  }
                  placeholder="예: 고블릿 스쿼트 10kg 깔끔하게 완료!"
                  className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                />
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F3F9EA] border border-[#D4E6BC] px-3.5 py-2.5 cursor-pointer">
                <div>
                  <p className="text-xs font-extrabold text-[#2F4716]">
                    메인 운동 달력에 완료 도장 자동 반영
                  </p>
                  <p className="text-[10px] font-medium text-[#567336]">
                    오늘 날짜에 초록 도장·운동 시간·종류가 함께 기록됩니다
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={syncToCalendar}
                  onChange={(e) => setSyncToCalendar(e.target.checked)}
                  className="h-4 w-4 accent-[#6CA824]"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 pb-28">
            {/* Set Type Quick Hint */}
            <div className="flex items-center justify-between rounded-2xl bg-[#F3EFE6] px-3.5 py-2 text-[11px] text-[#6A6359]">
              <span>세트 번호 탭: 일반 · W(웜업) · F(실패) · D(드롭)</span>
              <span className="font-bold text-[#5B8E1D]">
                {liveMetrics.totalVolumeKg > 0
                  ? `${liveMetrics.totalVolumeKg.toLocaleString()}kg`
                  : `${liveMetrics.completedWorkingSets}세트`}
              </span>
            </div>

            {/* Exercise Cards */}
            {draft.exercises.map((loggedEx, exIdx) => {
              const def = getExerciseById(loggedEx.exerciseId);
              if (!def) return null;
              const lastPerf = getLastExercisePerformance(def.id, priorSessions);
              const suggestion = appliedOverload[def.id]
                ? null
                : computeOverloadSuggestion(def, priorSessions);

              return (
                <section
                  key={`${loggedEx.exerciseId}_${exIdx}`}
                  className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 shadow-[0_4px_18px_rgba(44,42,39,0.04)]"
                >
                  {/* Exercise Header */}
                  <div className="mb-2.5 flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenExerciseGuide(def)}
                        aria-label={`${def.nameKo} 동작 영상 가이드 보기`}
                        className="relative h-11 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E6DFD2] bg-[#E8E2D7] transition active:scale-95"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/v2/posters/${def.id}.jpg?v=10`}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        <span
                          className="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#231F1B]/75 text-[8px] text-white"
                          aria-hidden="true"
                        >
                          ▶
                        </span>
                      </button>

                      <div className="min-w-0">
                        <h3 className="truncate text-[15px] font-extrabold text-[#2C2A27]">
                          {def.nameKo}
                        </h3>
                        <p className="truncate text-[11px] text-[#8C8479]">
                          {def.primaryMuscles
                            .map((m) => MUSCLE_META[m].shortKo)
                            .join("·")}
                          {def.trackingType === "weight_reps" &&
                          def.rankBenchmarks.perHand
                            ? " · 한 손 kg"
                            : ""}
                          {" · "}
                          {def.repRange[0]}~{def.repRange[1]}
                          {def.trackingType === "duration" ? "초" : "회"}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenExerciseGuide(def)}
                        className="whitespace-nowrap rounded-full border border-[#D4E6BC] bg-[#F2F9E8] px-2.5 py-1 text-[11px] font-bold text-[#4E7E16] transition active:scale-95"
                      >
                        ▶ 영상
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveExercise(exIdx)}
                        aria-label={`${def.nameKo} 제거`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F1EA] text-xs font-bold text-[#8C8479]"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* Progressive Overload Banner (PeakBFF Rule) */}
                  {suggestion && (
                    <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#CFE4B0] bg-[#F4FAEB] px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-[#3C6912]">
                          ⚡ {suggestion.headline}
                        </p>
                        <p className="text-[10px] font-medium text-[#5A7539]">
                          {suggestion.detail}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleApplyOverload(exIdx, def.id, {
                            weightKg: suggestion.suggestedWeightKg,
                            reps: suggestion.suggestedReps,
                            durationSec: suggestion.suggestedDurationSec,
                          })
                        }
                        className="shrink-0 rounded-xl bg-[#6CA824] px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-sm transition active:scale-95"
                      >
                        적용
                      </button>
                    </div>
                  )}

                  {/* Set Column Labels */}
                  <div className="mb-1.5 grid grid-cols-[36px_1fr_auto_40px] items-center gap-2 px-1 text-[10px] font-bold text-[#9A9286]">
                    <span className="text-center">세트</span>
                    <span>직전 기록</span>
                    <span className="text-center">
                      {def.trackingType === "weight_reps"
                        ? "kg / 횟수"
                        : def.trackingType === "duration"
                        ? "시간(초)"
                        : "횟수"}
                    </span>
                    <span className="text-center">완료</span>
                  </div>

                  {/* Set Rows */}
                  <div className="space-y-1.5">
                    {loggedEx.sets.map((setObj, sIdx) => {
                      const prevMatch = lastPerf?.sets[sIdx];
                      const prevText = prevMatch
                        ? formatSetCompact(def, prevMatch)
                        : "-";
                      const typeStyle = SET_TYPE_STYLE[setObj.type];
                      const isHoldRunning =
                        holdTarget?.exIdx === exIdx &&
                        holdTarget?.setId === setObj.id;

                      return (
                        <div
                          key={setObj.id}
                          className={`grid grid-cols-[36px_1fr_auto_40px] items-center gap-2 rounded-2xl px-1.5 py-1.5 transition ${
                            setObj.completed
                              ? "bg-[#EFF7E4] ring-1 ring-[#C9E1A7]"
                              : "bg-[#FAF7F2]"
                          }`}
                        >
                          {/* Set number / Type toggle */}
                          <button
                            type="button"
                            onClick={() => handleCycleSetType(exIdx, setObj)}
                            title="탭하여 웜업/실패/드롭셋 전환"
                            className={`mx-auto flex h-8 w-8 items-center justify-center rounded-xl text-xs font-extrabold transition active:scale-95 ${typeStyle.cls}`}
                          >
                            {typeStyle.badge || sIdx + 1}
                          </button>

                          {/* Previous Reference + PR Pill */}
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-semibold text-[#7D756A]">
                              {prevText}
                            </p>
                            {setObj.isPR && (
                              <span className="inline-block rounded bg-[#FEF3C7] px-1.5 py-[1px] text-[9px] font-extrabold text-[#B45309]">
                                🏆 PR
                              </span>
                            )}
                          </div>

                          {/* Value Inputs */}
                          {def.trackingType === "weight_reps" ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.5"
                                min={0}
                                max={300}
                                aria-label="무게 kg"
                                value={setObj.weightKg ?? ""}
                                onChange={(e) =>
                                  updateExerciseSet(exIdx, setObj.id, {
                                    weightKg:
                                      e.target.value === ""
                                        ? 0
                                        : Math.max(0, Number(e.target.value)),
                                  })
                                }
                                className="h-8 w-[54px] rounded-xl border border-[#E5DEC9] bg-white px-1.5 text-center text-xs font-extrabold text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                              />
                              <span className="text-[10px] font-bold text-[#9A9286]">
                                ×
                              </span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={200}
                                aria-label="횟수"
                                value={setObj.reps ?? ""}
                                onChange={(e) =>
                                  updateExerciseSet(exIdx, setObj.id, {
                                    reps:
                                      e.target.value === ""
                                        ? 0
                                        : Math.max(0, Math.round(Number(e.target.value))),
                                  })
                                }
                                className="h-8 w-[48px] rounded-xl border border-[#E5DEC9] bg-white px-1.5 text-center text-xs font-extrabold text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                              />
                            </div>
                          ) : def.trackingType === "duration" ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={1200}
                                aria-label="유지 시간 초"
                                value={
                                  isHoldRunning
                                    ? holdTarget.elapsedSec
                                    : setObj.durationSec ?? ""
                                }
                                onChange={(e) =>
                                  updateExerciseSet(exIdx, setObj.id, {
                                    durationSec:
                                      e.target.value === ""
                                        ? 0
                                        : Math.max(0, Math.round(Number(e.target.value))),
                                  })
                                }
                                className="h-8 w-[58px] rounded-xl border border-[#E5DEC9] bg-white px-1.5 text-center text-xs font-extrabold text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleToggleHoldTimer(exIdx, setObj)}
                                className={`h-8 rounded-xl px-2 text-[10px] font-extrabold transition active:scale-95 ${
                                  isHoldRunning
                                    ? "bg-[#C84A38] text-white animate-pulse"
                                    : "bg-[#2C2A27] text-white"
                                }`}
                              >
                                {isHoldRunning ? "정지" : "⏱ 측정"}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={300}
                                aria-label="횟수"
                                value={setObj.reps ?? ""}
                                onChange={(e) =>
                                  updateExerciseSet(exIdx, setObj.id, {
                                    reps:
                                      e.target.value === ""
                                        ? 0
                                        : Math.max(0, Math.round(Number(e.target.value))),
                                  })
                                }
                                className="h-8 w-[64px] rounded-xl border border-[#E5DEC9] bg-white px-2 text-center text-xs font-extrabold text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                              />
                              <span className="text-[11px] font-semibold text-[#8C8479]">
                                회
                              </span>
                            </div>
                          )}

                          {/* Checkmark Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleSetComplete(exIdx, setObj)}
                            aria-label={`${def.nameKo} ${sIdx + 1}세트 ${
                              setObj.completed ? "완료 해제" : "완료 체크"
                            }`}
                            className={`mx-auto flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-90 ${
                              setObj.completed
                                ? "bg-[#6CA824] text-white shadow-sm"
                                : "border border-[#DDD5C7] bg-white text-[#ACA59B]"
                            }`}
                          >
                            <svg
                              viewBox="0 0 20 20"
                              fill="none"
                              className="h-4 w-4"
                              aria-hidden="true"
                            >
                              <path
                                d="M5 10.5L8.4 13.8L15 6.6"
                                stroke="currentColor"
                                strokeWidth="2.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add / Remove Set Controls */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddSet(exIdx)}
                      className="flex-1 rounded-xl border border-dashed border-[#D6CEBF] bg-[#FAF7F2] py-1.5 text-xs font-bold text-[#5C554B] transition hover:border-[#6CA824] hover:text-[#4E7E16]"
                    >
                      + 세트 추가
                    </button>
                    {loggedEx.sets.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveSet(
                            exIdx,
                            loggedEx.sets[loggedEx.sets.length - 1].id
                          )
                        }
                        className="rounded-xl bg-[#F5F1EA] px-3 py-1.5 text-[11px] font-bold text-[#8C8479]"
                      >
                        - 삭제
                      </button>
                    )}
                  </div>
                </section>
              );
            })}

            {/* Add Exercise Button / Drawer */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setAddPickerOpen((v) => !v)}
                className="w-full rounded-2xl border border-[#C8E0A7] bg-[#F2F9E8] py-3 text-xs font-extrabold text-[#4E7E16] transition active:scale-[0.98]"
              >
                {addPickerOpen ? "종목 선택 닫기" : "+ 이 운동에 종목 추가하기"}
              </button>

              {addPickerOpen && (
                <div className="rounded-[22px] border border-[#ECE5D8] bg-white p-3.5 shadow-sm space-y-2.5">
                  <input
                    type="text"
                    value={addSearch}
                    onChange={(e) => setAddSearch(e.target.value)}
                    placeholder="종목 검색 (예: 덤벨, 스쿼트, 플랭크)"
                    className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                  />
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    <button
                      type="button"
                      onClick={() => setAddMuscleFilter("all")}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        addMuscleFilter === "all"
                          ? "bg-[#2C2A27] text-white"
                          : "bg-[#F1ECE2] text-[#5C554B]"
                      }`}
                    >
                      전체
                    </button>
                    {ALL_MUSCLES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAddMuscleFilter(m)}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          addMuscleFilter === m
                            ? "bg-[#6CA824] text-white"
                            : "bg-[#F1ECE2] text-[#5C554B]"
                        }`}
                      >
                        {MUSCLE_META[m].shortKo}
                      </button>
                    ))}
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#F1ECE2]">
                    {filteredAddExercises.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleAddExerciseToDraft(ex)}
                        className="flex w-full items-center justify-between py-2 px-1 text-left hover:bg-[#FAF7F2] rounded-lg"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#2C2A27]">
                            {ex.nameKo}
                          </p>
                          <p className="text-[10px] text-[#8C8479]">
                            {EQUIPMENT_META[ex.equipment].labelKo} ·{" "}
                            {ex.primaryMuscles
                              .map((m) => MUSCLE_META[m].shortKo)
                              .join(", ")}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#EEF6E2] px-2.5 py-1 text-[10px] font-extrabold text-[#4E7E16]">
                          + 추가
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Discard Session */}
              <div className="pt-2 text-center">
                {!confirmDiscard ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(true)}
                    className="text-xs font-semibold text-[#A0968A] underline underline-offset-4"
                  >
                    진행 중인 운동 취소
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-[#F0CFC7] bg-[#FFF4F1] px-3.5 py-2">
                    <span className="text-xs font-bold text-[#B8412E]">
                      기록을 지우고 취소할까요?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRestRunning(false);
                        setHoldTarget(null);
                        onUpdateDraft(null);
                      }}
                      className="rounded-lg bg-[#C94A38] px-2.5 py-1 text-[11px] font-extrabold text-white"
                    >
                      취소하기
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#5C554B]"
                    >
                      계속
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Live Toast */}
        {liveToast && (
          <div className="pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full bg-[#27311E]/95 px-4 py-2 text-xs font-bold text-white shadow-lg">
            {liveToast}
          </div>
        )}

        {/* Floating Rest Timer Bar (only during live logging) */}
        {!showRecap && restRunning && (
          <div className="shrink-0 border-t border-[#D4E6BC] bg-[#26321B] px-4 py-3 text-white pb-[max(0.85rem,env(safe-area-inset-bottom,0px))]">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#6CA824] px-2 py-0.5 text-[10px] font-extrabold">
                  휴식 타이머
                </span>
                <span className="text-base font-extrabold tabular-nums">
                  {formatClock(restRemainingSec)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustRestTimer(-15)}
                  className="rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold active:scale-95"
                >
                  -15초
                </button>
                <button
                  type="button"
                  onClick={() => adjustRestTimer(30)}
                  className="rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold active:scale-95"
                >
                  +30초
                </button>
                <button
                  type="button"
                  onClick={() => setRestRunning(false)}
                  className="rounded-lg bg-[#6CA824] px-2.5 py-1 text-[11px] font-extrabold active:scale-95"
                >
                  건너뛰기
                </button>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#8BC83F] transition-all duration-300"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (restRemainingSec / Math.max(1, restTotalSec)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Recap Save Footer */}
        {showRecap && (
          <div className="shrink-0 border-t border-[#ECE5D8] bg-[#FAF7F2] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
            <button
              type="button"
              disabled={saving}
              onClick={handleConfirmFinish}
              className="w-full rounded-2xl bg-[#6CA824] py-3.5 text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(108,168,36,0.3)] transition hover:bg-[#5E941E] active:scale-[0.98] disabled:opacity-60"
            >
              {saving
                ? "저장 중..."
                : syncToCalendar
                ? "저장하고 달력에 도장 찍기 ✓"
                : "운동 기록만 저장하기 ✓"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
