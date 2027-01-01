"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getWeekdayLabelKo } from "@/lib/date-utils";
import { useWorkoutStore } from "@/lib/workout-store";
import { getEntryCategoryIds } from "@/lib/workout-types";
import { getExerciseById, STARTER_ROUTINES } from "@/lib/v2/exercise-library";
import {
  buildCalendarNoteFromSession,
  calculateAllStrengthRanks,
  calculateMuscleVolumeSummaries,
  getLastExercisePerformance,
  inferBetterMeCategoriesForSession,
} from "@/lib/v2/training-analytics";
import { useV2TrainingStore } from "@/lib/v2/training-store";
import type {
  ActiveSessionDraft,
  ExerciseDefinition,
  LoggedExercise,
  LoggedSet,
  WorkoutRoutine,
  WorkoutSessionLog,
} from "@/lib/v2/training-types";

import CalendarBoard from "@/components/CalendarBoard";
import LeaderboardView from "@/components/LeaderboardView";
import OnboardingView from "@/components/OnboardingView";
import ProfileView from "@/components/ProfileView";
import PullToRefresh from "@/components/PullToRefresh";
import SettingsView from "@/components/SettingsView";

import ExerciseGuideModal from "@/components/v2/ExerciseGuideModal";
import LiveSessionSheet from "@/components/v2/LiveSessionSheet";
import ProgressAnalyticsTab from "@/components/v2/ProgressAnalyticsTab";
import RoutineBuilderModal from "@/components/v2/RoutineBuilderModal";
import SessionDetailModal from "@/components/v2/SessionDetailModal";
import TierBadge from "@/components/v2/TierBadge";
import TrainGuideTab from "@/components/v2/TrainGuideTab";

type V2Tab = "calendar" | "train" | "progress" | "more";
type MoreSubTab = "leaderboard" | "profile" | "settings";

function buildSetsFromSpec(
  exercise: ExerciseDefinition,
  targetSets: number,
  repMin: number,
  defaultWeightKg: number | undefined,
  priorSessions: WorkoutSessionLog[]
): LoggedSet[] {
  const lastPerf = getLastExercisePerformance(exercise.id, priorSessions);
  const count = Math.max(1, targetSets);

  return Array.from({ length: count }, (_, idx) => {
    const prevSet = lastPerf?.sets[idx] ?? lastPerf?.sets[0];
    const id = `set_${Date.now().toString(36)}_${exercise.id}_${idx + 1}`;
    if (exercise.trackingType === "weight_reps") {
      return {
        id,
        type: "normal",
        weightKg:
          prevSet?.weightKg ?? defaultWeightKg ?? exercise.defaultWeightKg ?? 6,
        reps: prevSet?.reps ?? repMin,
        completed: false,
      };
    }
    if (exercise.trackingType === "duration") {
      return {
        id,
        type: "normal",
        durationSec: prevSet?.durationSec ?? repMin,
        completed: false,
      };
    }
    return {
      id,
      type: "normal",
      reps: prevSet?.reps ?? repMin,
      completed: false,
    };
  });
}

function formatDateShort(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return dateKey;
  }
  const wk = getWeekdayLabelKo(y, m - 1, d);
  return `${m}월 ${d}일 (${wk})`;
}

export default function BetterMeV2App() {
  const {
    hydrated,
    syncing: v1Syncing,
    activeNickname,
    profile,
    savedNicknames,
    leaderboard,
    refreshLeaderboard,
    syncNow: syncV1Now,
    loginWithNickname,
    logoutNickname,
    renameActiveNickname,
    deleteSavedNickname,
    setWeeklyGoal,
    addWorkoutCategory,
    removeWorkoutCategory,
    moveWorkoutCategory,
    resetWorkoutCategories,
    toggleWorkoutDay,
    saveWorkoutDetail,
    exportBackupJson,
    importBackupJson,
  } = useWorkoutStore();

  const {
    syncing: v2Syncing,
    data: v2Data,
    activeDraft,
    setActiveDraft,
    saveSession,
    deleteSession,
    saveCustomRoutine,
    deleteCustomRoutine,
    updateSettings,
    syncNow: syncV2Now,
  } = useV2TrainingStore(activeNickname);

  const router = useRouter();
  const [activeTab, setActiveTab] = useState<V2Tab>("calendar");
  const [trainInitialSubTab, setTrainInitialSubTab] = useState<
    "routines" | "guides"
  >("routines");
  const [moreSubTab, setMoreSubTab] = useState<MoreSubTab>("leaderboard");

  const [sessionSheetOpen, setSessionSheetOpen] = useState(false);
  const [guideExercise, setGuideExercise] = useState<ExerciseDefinition | null>(
    null
  );
  const [routineBuilderState, setRoutineBuilderState] = useState<{
    open: boolean;
    initial: WorkoutRoutine | null;
  }>({ open: false, initial: null });
  const [detailSession, setDetailSession] = useState<WorkoutSessionLog | null>(
    null
  );
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  const showGlobalNotice = useCallback((msg: string) => {
    setGlobalNotice(msg);
    setTimeout(() => {
      setGlobalNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const syncing = v1Syncing || v2Syncing;

  const handlePullRefresh = async () => {
    await Promise.race([
      Promise.all([syncV1Now(), syncV2Now()]),
      new Promise<void>((resolve) => setTimeout(resolve, 3000)),
    ]);
    router.refresh();
  };

  // Start a guided routine
  const handleStartRoutine = useCallback(
    (routine: WorkoutRoutine) => {
      const loggedExercises: LoggedExercise[] = routine.exercises
        .map((item) => {
          const def = getExerciseById(item.exerciseId);
          if (!def) return null;
          return {
            exerciseId: def.id,
            sets: buildSetsFromSpec(
              def,
              item.targetSets,
              item.repMin,
              item.defaultWeightKg,
              v2Data.sessions
            ),
          };
        })
        .filter((item): item is LoggedExercise => Boolean(item));

      const draft: ActiveSessionDraft = {
        id: `sess_${Date.now().toString(36)}`,
        startedAt: new Date().toISOString(),
        routineId: routine.id,
        routineName: routine.name,
        exercises: loggedExercises,
        note: "",
      };
      setActiveDraft(draft);
      setSessionSheetOpen(true);
    },
    [v2Data.sessions, setActiveDraft]
  );

  // Start an empty workout
  const handleStartEmptyWorkout = useCallback(() => {
    const draft: ActiveSessionDraft = {
      id: `sess_${Date.now().toString(36)}`,
      startedAt: new Date().toISOString(),
      routineName: "자유 홈트 세션",
      exercises: [],
      note: "",
    };
    setActiveDraft(draft);
    setSessionSheetOpen(true);
  }, [setActiveDraft]);

  // Start or append a single exercise from Guide / Muscle recommendations
  const handleStartWithExercise = useCallback(
    (exercise: ExerciseDefinition) => {
      const sets = buildSetsFromSpec(
        exercise,
        exercise.defaultSets,
        exercise.repRange[0],
        exercise.defaultWeightKg,
        v2Data.sessions
      );

      if (activeDraft) {
        setActiveDraft((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            exercises: [...prev.exercises, { exerciseId: exercise.id, sets }],
          };
        });
        setSessionSheetOpen(true);
        return;
      }

      const draft: ActiveSessionDraft = {
        id: `sess_${Date.now().toString(36)}`,
        startedAt: new Date().toISOString(),
        routineName: `${exercise.nameKo} 집중 세션`,
        exercises: [{ exerciseId: exercise.id, sets }],
        note: "",
      };
      setActiveDraft(draft);
      setSessionSheetOpen(true);
    },
    [activeDraft, v2Data.sessions, setActiveDraft]
  );

  // Repeat a past completed session
  const handleRepeatSession = useCallback(
    (session: WorkoutSessionLog) => {
      const loggedExercises: LoggedExercise[] = session.exercises
        .map((ex) => {
          const def = getExerciseById(ex.exerciseId);
          if (!def) return null;
          const workingCount = Math.max(
            1,
            ex.sets.filter((s) => s.type !== "warmup").length || def.defaultSets
          );
          return {
            exerciseId: def.id,
            sets: buildSetsFromSpec(
              def,
              workingCount,
              def.repRange[0],
              def.defaultWeightKg,
              v2Data.sessions
            ),
          };
        })
        .filter((e): e is LoggedExercise => Boolean(e));

      const draft: ActiveSessionDraft = {
        id: `sess_${Date.now().toString(36)}`,
        startedAt: new Date().toISOString(),
        routineId: session.routineId,
        routineName: session.routineName,
        exercises: loggedExercises,
        note: "",
      };
      setActiveDraft(draft);
      setSessionSheetOpen(true);
    },
    [v2Data.sessions, setActiveDraft]
  );

  // Finish session -> save to v2 API AND sync stamp/duration/categories to main BetterMe calendar!
  const handleFinishSession = useCallback(
    async (session: WorkoutSessionLog, syncToMainCalendar: boolean) => {
      await saveSession(session);
      setActiveDraft(null);
      setSessionSheetOpen(false);

      if (syncToMainCalendar && profile) {
        const existingEntry = profile.workouts[session.dateKey];
        const existingCatIds = getEntryCategoryIds(existingEntry);
        const inferredCatIds = inferBetterMeCategoriesForSession(
          session.exercises
        );
        const mergedCategories = Array.from(
          new Set([...existingCatIds, ...inferredCatIds])
        );
        const sessionMins = Math.max(1, Math.round(session.durationSec / 60));
        const existingMins = existingEntry?.durationMinutes ?? 0;
        const nextDuration = existingMins > 0 ? existingMins + sessionMins : sessionMins;
        const existingNote = existingEntry?.note?.trim();
        const nextNote = existingNote || buildCalendarNoteFromSession(session);

        await saveWorkoutDetail(session.dateKey, {
          completed: true,
          categories: mergedCategories,
          category: mergedCategories[0],
          durationMinutes: nextDuration,
          note: nextNote,
        });
        showGlobalNotice("운동 기록 저장 및 메인 달력 도장 반영 완료! ✓");
      } else {
        showGlobalNotice("상세 운동 기록을 저장했어요 ✓");
      }
    },
    [saveSession, setActiveDraft, profile, saveWorkoutDetail, showGlobalNotice]
  );

  // Quick stats for calendar top launcher card
  const quickProgressStats = useMemo(() => {
    const vol = calculateMuscleVolumeSummaries(
      v2Data.sessions,
      7,
      v2Data.settings.volumeLevel
    );
    const trainedMuscles = Object.values(vol).filter((v) => v.sets > 0).length;
    const weeklySets = Object.values(vol).reduce((sum, v) => sum + v.sets, 0);
    const ranks = calculateAllStrengthRanks(v2Data.sessions, v2Data.settings);
    return {
      trainedMuscles,
      weeklySets,
      overallRank: ranks.overallRank,
    };
  }, [v2Data.sessions, v2Data.settings]);

  const activeDraftCounts = useMemo(() => {
    if (!activeDraft) return null;
    const total = activeDraft.exercises.reduce((s, e) => s + e.sets.length, 0);
    const done = activeDraft.exercises.reduce(
      (s, e) => s + e.sets.filter((st) => st.completed).length,
      0
    );
    return { done, total };
  }, [activeDraft]);

  // Skeleton while hydrating
  if (!hydrated) {
    return (
      <div className="min-h-dvh bg-[#FAF7F2] px-4 pt-safe pb-safe flex flex-col gap-4">
        <div className="h-12 rounded-2xl bg-[#EFE9DD]/80 animate-pulse mt-2" />
        <div className="h-32 rounded-[24px] bg-[#EFE9DD]/70 animate-pulse" />
        <div className="h-40 rounded-[26px] bg-[#EFE9DD]/70 animate-pulse" />
        <div className="flex-1 rounded-[28px] bg-white/70 border border-[#ECE5D8] p-4" />
      </div>
    );
  }

  // Onboarding when no active nickname
  if (!activeNickname || !profile) {
    return (
      <div className="min-h-dvh bg-[#FAF7F2] flex flex-col">
        <PullToRefresh onRefresh={handlePullRefresh}>
          <OnboardingView
            savedNicknames={savedNicknames}
            onStart={async (nickname) => {
              await loginWithNickname(nickname);
              setActiveTab("calendar");
            }}
          />
        </PullToRefresh>
      </div>
    );
  }

  const userInitial = profile.nickname.trim().slice(0, 1).toUpperCase() || "B";

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#2C2A27] flex flex-col">
      {/* Top Safe-Area Sticky Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/92 backdrop-blur-md border-b border-[#EAE3D5]/85 pt-safe px-4 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab("calendar")}
              className="inline-flex items-center gap-1.5 text-left focus:outline-none active:opacity-80 transition"
            >
              <span className="w-7 h-7 rounded-full bg-[#6CA824] text-white flex items-center justify-center shadow-[0_3px_10px_rgba(108,168,36,0.28)] ring-2 ring-white shrink-0">
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 10.5L8.4 13.8L15 6.6"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="text-[17px] font-extrabold tracking-tight text-[#2C2A27]">
                better<span className="text-[#6CA824]">me</span>
              </span>
            </button>
            <span className="rounded-full bg-[#EEF6E2] border border-[#CBE0AE] px-2 py-0.5 text-[10px] font-extrabold text-[#4E7E16] shrink-0">
              v2
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/"
              className="rounded-full border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#6A6359] shadow-sm transition active:scale-95"
            >
              v1 앱
            </Link>
            <button
              type="button"
              onClick={() => {
                setMoreSubTab("profile");
                setActiveTab("more");
              }}
              aria-label={`${profile.nickname} 프로필 열기`}
              className="inline-flex items-center gap-1.5 rounded-full pl-1.5 pr-2.5 py-1 text-xs font-bold border border-[#EAE3D5] bg-white text-[#3F3A34] shadow-sm transition active:scale-95 max-w-[130px]"
            >
              <span className="w-5 h-5 rounded-full bg-[#6CA824] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {userInitial}
              </span>
              <span className="truncate">{profile.nickname}</span>
              {syncing && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#6CA824] animate-pulse shrink-0"
                  title="동기화 중"
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <PullToRefresh onRefresh={handlePullRefresh}>
        <main className={`flex-1 ${activeDraft ? "pb-36" : "pb-24"}`}>
          {activeTab === "calendar" && (
            <div>
              {/* Compact v2 Home Workout Launcher Strip */}
              <div className="px-4 pt-3">
                <section className="rounded-[24px] border border-[#D4E6BC] bg-gradient-to-br from-[#F4FAEB] via-white to-[#EEF6E2] p-4 shadow-[0_6px_22px_rgba(91,142,29,0.08)]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold tracking-wide text-[#5B8E1D]">
                        V2 홈트 가이드 · 세트 트래커
                      </p>
                      <h2 className="mt-0.5 text-[15px] font-extrabold text-[#253612]">
                        {quickProgressStats.weeklySets > 0
                          ? `최근 7일 ${quickProgressStats.weeklySets}세트 · ${quickProgressStats.trainedMuscles}/10 부위 자극`
                          : "오늘 가이드 루틴으로 홈트 시작해 볼까요?"}
                      </h2>
                    </div>
                    {quickProgressStats.overallRank && (
                      <TierBadge
                        tier={quickProgressStats.overallRank.tier}
                        label={quickProgressStats.overallRank.displayLabel}
                        size="sm"
                      />
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeDraft) {
                          setSessionSheetOpen(true);
                        } else {
                          handleStartRoutine(STARTER_ROUTINES[0]);
                        }
                      }}
                      className="rounded-xl bg-[#6CA824] py-2.5 px-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#5E941E] active:scale-[0.98]"
                    >
                      {activeDraft ? "진행 중 운동 이어하기 →" : "전신 덤벨 25분 시작 →"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTrainInitialSubTab("guides");
                        setActiveTab("train");
                      }}
                      className="rounded-xl border border-[#CBE0AE] bg-white py-2.5 px-3 text-xs font-extrabold text-[#4B7A15] transition active:scale-[0.98]"
                    >
                      운동 가이드 · 루틴
                    </button>
                  </div>
                </section>
              </div>

              {/* Existing Real 7-Column CalendarBoard (Main Calendar Synced!) */}
              <CalendarBoard
                profile={profile}
                onToggleDay={toggleWorkoutDay}
                onSaveDetail={saveWorkoutDetail}
                onOpenProfileTab={() => {
                  setMoreSubTab("profile");
                  setActiveTab("more");
                }}
                onOpenSettingsTab={() => {
                  setMoreSubTab("settings");
                  setActiveTab("more");
                }}
              />

              {/* Recent v2 Detailed Sessions Feed on Calendar Tab */}
              {v2Data.sessions.length > 0 && (
                <div className="px-4 -mt-4 pb-6">
                  <section className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 shadow-[0_6px_24px_rgba(44,42,39,0.04)]">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-[#2C2A27]">
                        최근 상세 세트 기록 (v2)
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("progress")}
                        className="text-[11px] font-bold text-[#5B8E1D]"
                      >
                        바디맵·티어 보기 ›
                      </button>
                    </div>
                    <div className="divide-y divide-[#F1ECE2]">
                      {v2Data.sessions.slice(0, 4).map((sess) => (
                        <button
                          key={sess.id}
                          type="button"
                          onClick={() => setDetailSession(sess)}
                          className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition active:opacity-70"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded-md bg-[#EEF6E2] px-1.5 py-0.5 text-[10px] font-bold text-[#4E7E16]">
                                {formatDateShort(sess.dateKey)}
                              </span>
                              {sess.prCount > 0 && (
                                <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B45309]">
                                  🏆 PR {sess.prCount}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs font-extrabold text-[#2C2A27]">
                              {sess.routineName}
                            </p>
                            <p className="text-[11px] text-[#7D756A]">
                              {sess.completedWorkingSets}세트
                              {sess.totalVolumeKg > 0
                                ? ` · ${sess.totalVolumeKg.toLocaleString()}kg`
                                : ""}
                              {" · "}
                              {Math.max(1, Math.round(sess.durationSec / 60))}분
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-[#8C8479]">
                            상세 ›
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}

          {activeTab === "train" && (
            <TrainGuideTab
              key={trainInitialSubTab}
              initialSubTab={trainInitialSubTab}
              customRoutines={v2Data.customRoutines}
              sessions={v2Data.sessions}
              settings={v2Data.settings}
              onStartRoutine={handleStartRoutine}
              onStartEmptyWorkout={handleStartEmptyWorkout}
              onOpenRoutineBuilder={(routine) =>
                setRoutineBuilderState({ open: true, initial: routine ?? null })
              }
              onOpenExerciseGuide={(ex) => setGuideExercise(ex)}
              onOpenSessionDetail={(sess) => setDetailSession(sess)}
            />
          )}

          {activeTab === "progress" && (
            <ProgressAnalyticsTab
              sessions={v2Data.sessions}
              settings={v2Data.settings}
              onUpdateSettings={updateSettings}
              onOpenExerciseGuide={(ex) => setGuideExercise(ex)}
              onStartWithExercise={handleStartWithExercise}
            />
          )}

          {activeTab === "more" && (
            <div>
              <div className="px-4 pt-3">
                <div className="grid grid-cols-3 rounded-2xl border border-[#ECE5D8] bg-[#F2ECE1] p-1">
                  {(
                    [
                      { id: "leaderboard", label: "리더보드" },
                      { id: "profile", label: "프로필" },
                      { id: "settings", label: "설정" },
                    ] as Array<{ id: MoreSubTab; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMoreSubTab(item.id)}
                      className={`rounded-xl py-2 text-xs font-extrabold transition ${
                        moreSubTab === item.id
                          ? "bg-white text-[#2C2A27] shadow-sm"
                          : "text-[#7D756A]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {moreSubTab === "leaderboard" && (
                <LeaderboardView
                  currentNickname={profile.nickname}
                  entries={leaderboard}
                  syncing={v1Syncing}
                  onRefresh={refreshLeaderboard}
                />
              )}

              {moreSubTab === "profile" && (
                <ProfileView
                  profile={profile}
                  savedNicknames={savedNicknames}
                  syncing={v1Syncing}
                  onSwitchNickname={loginWithNickname}
                  onRenameNickname={renameActiveNickname}
                  onDeleteNickname={deleteSavedNickname}
                  onRefreshDirectory={refreshLeaderboard}
                  onLogout={logoutNickname}
                />
              )}

              {moreSubTab === "settings" && (
                <div>
                  {/* v2 Training Settings Card */}
                  <div className="px-4 pt-3">
                    <section className="rounded-[24px] border border-[#D4E6BC] bg-white p-4 shadow-[0_6px_22px_rgba(44,42,39,0.04)] space-y-3">
                      <div>
                        <p className="text-[10px] font-extrabold text-[#5B8E1D]">
                          V2 홈트 가이드 · 타이머 설정
                        </p>
                        <h3 className="text-sm font-extrabold text-[#2C2A27]">
                          휴식 타이머 & 티어 기준
                        </h3>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="rounded-xl bg-[#FAF7F2] border border-[#EFE9DD] p-2.5 block">
                          <span className="text-[10px] font-bold text-[#7D756A]">
                            기본 휴식 시간 (초)
                          </span>
                          <input
                            type="number"
                            min={15}
                            max={240}
                            step={15}
                            value={v2Data.settings.defaultRestSec}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isFinite(val) && val >= 15 && val <= 240) {
                                void updateSettings({ defaultRestSec: val });
                              }
                            }}
                            className="mt-1 w-full rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#2C2A27]"
                          />
                        </label>
                        <label className="rounded-xl bg-[#FAF7F2] border border-[#EFE9DD] p-2.5 block">
                          <span className="text-[10px] font-bold text-[#7D756A]">
                            체중 (티어 산정 kg)
                          </span>
                          <input
                            type="number"
                            min={35}
                            max={160}
                            value={v2Data.settings.bodyWeightKg}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isFinite(val) && val >= 30 && val <= 200) {
                                void updateSettings({ bodyWeightKg: val });
                              }
                            }}
                            className="mt-1 w-full rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#2C2A27]"
                          />
                        </label>
                      </div>

                      <label className="flex items-center justify-between rounded-xl bg-[#FAF7F2] border border-[#EFE9DD] px-3 py-2.5 cursor-pointer">
                        <span className="text-xs font-bold text-[#3F3A34]">
                          휴식 완료 / PR 달성 알림음
                        </span>
                        <input
                          type="checkbox"
                          checked={v2Data.settings.soundEnabled}
                          onChange={(e) =>
                            void updateSettings({
                              soundEnabled: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-[#6CA824]"
                        />
                      </label>

                      <Link
                        href="/"
                        className="block w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] py-2.5 text-center text-xs font-bold text-[#4A453E]"
                      >
                        기존 BetterMe 메인 앱(v1)으로 돌아가기 →
                      </Link>
                    </section>
                  </div>

                  <SettingsView
                    profile={profile}
                    syncing={v1Syncing}
                    onAddCategory={addWorkoutCategory}
                    onRemoveCategory={removeWorkoutCategory}
                    onMoveCategory={moveWorkoutCategory}
                    onResetCategories={resetWorkoutCategories}
                    onChangeWeeklyGoal={setWeeklyGoal}
                    onExportBackup={exportBackupJson}
                    onImportBackup={importBackupJson}
                  />
                </div>
              )}
            </div>
          )}
        </main>
      </PullToRefresh>

      {/* Global Toast */}
      {globalNotice && (
        <div className="pointer-events-none fixed left-1/2 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40 w-[calc(100%-2rem)] max-w-[398px] -translate-x-1/2">
          <div className="mx-auto w-fit rounded-full bg-[#27311E]/95 px-4 py-2.5 text-center text-xs font-bold text-white shadow-lg">
            {globalNotice}
          </div>
        </div>
      )}

      {/* Floating Minimized Active Workout Bar */}
      {activeDraft && !sessionSheetOpen && activeDraftCounts && (
        <div className="fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom,0px))] left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-[406px] -translate-x-1/2">
          <button
            type="button"
            onClick={() => setSessionSheetOpen(true)}
            className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#27331C] px-4 py-3 text-left text-white shadow-[0_10px_28px_rgba(29,39,20,0.34)] ring-1 ring-[#6CA824]/50 transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#8BC83F] animate-pulse" />
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold">
                  운동 진행 중 · {activeDraft.routineName}
                </p>
                <p className="text-[10px] font-semibold text-[#CFE4B0]">
                  {activeDraftCounts.done}/{activeDraftCounts.total}세트 완료 · 탭하여 이어하기
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-[#6CA824] px-2.5 py-1 text-[11px] font-extrabold">
              열기 →
            </span>
          </button>
        </div>
      )}

      {/* Fixed iOS Bottom 4-Tab Navigation Bar */}
      <nav
        aria-label="v2 하단 탭 내비게이션"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30 bg-white/92 backdrop-blur-md border-t border-[#EAE3D5] pb-safe"
      >
        <div className="grid grid-cols-4 px-2 pt-2 pb-1">
          {/* Tab 1: 운동 달력 */}
          <button
            type="button"
            onClick={() => setActiveTab("calendar")}
            aria-current={activeTab === "calendar" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 py-1 rounded-2xl transition ${
              activeTab === "calendar"
                ? "text-[#6CA824]"
                : "text-[#8C8479] hover:text-[#5B554C]"
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                activeTab === "calendar" ? "bg-[#6CA824]/12" : ""
              }`}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3.5" y="4.5" width="17" height="16" rx="3.5" stroke="currentColor" strokeWidth="2" />
                <path d="M8 3V6M16 3V6M3.5 9.5H20.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M9 14.5L11.2 16.7L15.2 12.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-[11px] font-bold tracking-tight">달력</span>
          </button>

          {/* Tab 2: 운동·가이드 */}
          <button
            type="button"
            onClick={() => {
              setTrainInitialSubTab("routines");
              setActiveTab("train");
            }}
            aria-current={activeTab === "train" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 py-1 rounded-2xl transition ${
              activeTab === "train"
                ? "text-[#6CA824]"
                : "text-[#8C8479] hover:text-[#5B554C]"
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                activeTab === "train" ? "bg-[#6CA824]/12" : ""
              }`}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6.5 8.5V15.5M17.5 8.5V15.5M3.5 10V14M20.5 10V14M6.5 12H17.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-[11px] font-bold tracking-tight">운동·가이드</span>
          </button>

          {/* Tab 3: 분석·티어 */}
          <button
            type="button"
            onClick={() => setActiveTab("progress")}
            aria-current={activeTab === "progress" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 py-1 rounded-2xl transition ${
              activeTab === "progress"
                ? "text-[#6CA824]"
                : "text-[#8C8479] hover:text-[#5B554C]"
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                activeTab === "progress" ? "bg-[#6CA824]/12" : ""
              }`}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4.5 19.5H19.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6.5 15.5L10.5 11.5L13.8 14L18 8.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="18" cy="8.5" r="1.5" fill="currentColor" />
              </svg>
            </span>
            <span className="text-[11px] font-bold tracking-tight">분석·티어</span>
          </button>

          {/* Tab 4: 더보기 (리더보드·프로필·설정) */}
          <button
            type="button"
            onClick={() => setActiveTab("more")}
            aria-current={activeTab === "more" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 py-1 rounded-2xl transition ${
              activeTab === "more"
                ? "text-[#6CA824]"
                : "text-[#8C8479] hover:text-[#5B554C]"
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                activeTab === "more" ? "bg-[#6CA824]/12" : ""
              }`}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="8.5" r="3.5" stroke="currentColor" strokeWidth="2" />
                <path d="M5.5 19.25C6.6 15.95 9.1 14.5 12 14.5C14.9 14.5 17.4 15.95 18.5 19.25" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <span className="text-[11px] font-bold tracking-tight">더보기</span>
          </button>
        </div>
      </nav>

      {/* Modals & Sheets */}
      <LiveSessionSheet
        isOpen={sessionSheetOpen}
        draft={activeDraft}
        priorSessions={v2Data.sessions}
        settings={v2Data.settings}
        onUpdateDraft={setActiveDraft}
        onMinimize={() => setSessionSheetOpen(false)}
        onOpenExerciseGuide={(ex) => setGuideExercise(ex)}
        onFinishSession={handleFinishSession}
      />

      <ExerciseGuideModal
        exercise={guideExercise}
        sessions={v2Data.sessions}
        settings={v2Data.settings}
        onClose={() => setGuideExercise(null)}
        onStartWithExercise={handleStartWithExercise}
        actionLabel={
          activeDraft
            ? "진행 중 운동에 이 종목 추가"
            : "이 종목 바로 기록하기"
        }
      />

      <RoutineBuilderModal
        isOpen={routineBuilderState.open}
        initialRoutine={routineBuilderState.initial}
        onClose={() => setRoutineBuilderState({ open: false, initial: null })}
        onSave={saveCustomRoutine}
        onDelete={deleteCustomRoutine}
      />

      <SessionDetailModal
        session={detailSession}
        onClose={() => setDetailSession(null)}
        onRepeatSession={handleRepeatSession}
        onDeleteSession={deleteSession}
      />
    </div>
  );
}
