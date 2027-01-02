"use client";

import React, { useMemo, useState } from "react";
import { getWeekdayLabelKo } from "@/lib/date-utils";
import {
  ALL_MUSCLES,
  EQUIPMENT_META,
  EXERCISE_LIBRARY,
  getExerciseById,
  MUSCLE_META,
  STARTER_ROUTINES,
} from "@/lib/v2/exercise-library";
import { calculateAllStrengthRanks } from "@/lib/v2/training-analytics";
import type {
  EquipmentType,
  ExerciseDefinition,
  MuscleGroup,
  V2UserSettings,
  WorkoutRoutine,
  WorkoutSessionLog,
} from "@/lib/v2/training-types";
import TierBadge from "@/components/v2/TierBadge";

export interface TrainGuideTabProps {
  initialSubTab?: "routines" | "guides";
  customRoutines: WorkoutRoutine[];
  sessions: WorkoutSessionLog[];
  settings: V2UserSettings;
  onStartRoutine: (routine: WorkoutRoutine) => void;
  onStartEmptyWorkout: () => void;
  onOpenRoutineBuilder: (routine?: WorkoutRoutine | null) => void;
  onOpenExerciseGuide: (exercise: ExerciseDefinition) => void;
  onOpenSessionDetail: (session: WorkoutSessionLog) => void;
}

function formatDateShort(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return dateKey;
  }
  const wk = getWeekdayLabelKo(y, m - 1, d);
  return `${m}월 ${d}일 (${wk})`;
}

export default function TrainGuideTab({
  initialSubTab = "routines",
  customRoutines,
  sessions,
  settings,
  onStartRoutine,
  onStartEmptyWorkout,
  onOpenRoutineBuilder,
  onOpenExerciseGuide,
  onOpenSessionDetail,
}: TrainGuideTabProps) {
  const [subTab, setSubTab] = useState<"routines" | "guides">(initialSubTab);
  const [routineEquipFilter, setRoutineEquipFilter] = useState<
    "all" | "bodyweight" | "dumbbell"
  >("all");

  // Exercise Guide filters
  const [guideSearch, setGuideSearch] = useState("");
  const [guideEquipFilter, setGuideEquipFilter] = useState<
    EquipmentType | "all"
  >("all");
  const [guideMuscleFilter, setGuideMuscleFilter] = useState<
    MuscleGroup | "all"
  >("all");

  const rankByExerciseId = useMemo(() => {
    const summary = calculateAllStrengthRanks(sessions, settings);
    return new Map(summary.exerciseRanks.map((r) => [r.exercise.id, r.rank]));
  }, [sessions, settings]);

  const filteredStarterRoutines = useMemo(() => {
    if (routineEquipFilter === "all") return STARTER_ROUTINES;
    if (routineEquipFilter === "bodyweight") {
      return STARTER_ROUTINES.filter(
        (r) => r.equipmentFocus === "bodyweight" || r.equipmentFocus === "mixed"
      );
    }
    return STARTER_ROUTINES.filter(
      (r) => r.equipmentFocus === "dumbbell" || r.equipmentFocus === "mixed"
    );
  }, [routineEquipFilter]);

  const filteredExercises = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (guideEquipFilter !== "all" && ex.equipment !== guideEquipFilter) {
        return false;
      }
      if (
        guideMuscleFilter !== "all" &&
        !ex.primaryMuscles.includes(guideMuscleFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ex.nameKo.toLowerCase().includes(q) ||
        ex.nameEn.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => MUSCLE_META[m].labelKo.includes(q))
      );
    });
  }, [guideSearch, guideEquipFilter, guideMuscleFilter]);

  const recentSessions = useMemo(() => sessions.slice(0, 10), [sessions]);

  return (
    <div className="space-y-4 px-4 pt-3 pb-8">
      {/* Sub-tab Segmented Control */}
      <div className="grid grid-cols-2 rounded-2xl border border-[#ECE5D8] bg-[#F2ECE1] p-1">
        <button
          type="button"
          onClick={() => setSubTab("routines")}
          className={`rounded-xl py-2 text-xs font-extrabold transition ${
            subTab === "routines"
              ? "bg-white text-[#2C2A27] shadow-sm"
              : "text-[#7D756A]"
          }`}
        >
          루틴 · 세트 기록
        </button>
        <button
          type="button"
          onClick={() => setSubTab("guides")}
          className={`rounded-xl py-2 text-xs font-extrabold transition ${
            subTab === "guides"
              ? "bg-white text-[#2C2A27] shadow-sm"
              : "text-[#7D756A]"
          }`}
        >
          운동 가이드 ({EXERCISE_LIBRARY.length})
        </button>
      </div>

      {subTab === "routines" ? (
        <>
          {/* Quick Start Hero Card */}
          <section className="rounded-[26px] bg-gradient-to-br from-[#2F3B24] via-[#3A4A2C] to-[#26301D] p-5 text-white shadow-[0_12px_28px_rgba(38,48,29,0.18)]">
            <p className="text-[11px] font-bold tracking-wide text-[#CFE4B0]">
              HOME WORKOUT LOGGER
            </p>
            <h2 className="mt-1 text-[18px] font-extrabold leading-snug">
              세트·횟수·휴식 타이머까지 한 번에
            </h2>
            <p className="mt-1 text-xs text-white/75">
              직전 기록이 자동으로 채워져 탭 한 번으로 완료하고, 끝나면 달력에 도장이 자동 반영돼요.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onStartEmptyWorkout}
                className="rounded-2xl bg-[#6FA827] py-3 px-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#629621] active:scale-[0.98]"
              >
                + 빈 운동 바로 시작
              </button>
              <button
                type="button"
                onClick={() => onOpenRoutineBuilder(null)}
                className="rounded-2xl bg-white/14 py-3 px-3 text-xs font-extrabold text-white border border-white/15 transition hover:bg-white/20 active:scale-[0.98]"
              >
                나만의 루틴 만들기
              </button>
            </div>
          </section>

          {/* User Custom Routines */}
          {customRoutines.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-extrabold text-[#2C2A27]">
                  내 맞춤 루틴 ({customRoutines.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenRoutineBuilder(null)}
                  className="text-xs font-bold text-[#5B8E1D]"
                >
                  + 새로 만들기
                </button>
              </div>
              {customRoutines.map((routine) => (
                <div
                  key={routine.id}
                  className="rounded-[24px] border border-[#D4E6BC] bg-white p-4 shadow-[0_6px_22px_rgba(44,42,39,0.04)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-1.5">
                        <span className="rounded-full bg-[#EEF6E2] px-2 py-0.5 text-[10px] font-extrabold text-[#4E7E16]">
                          내 루틴
                        </span>
                        <span className="text-[11px] font-semibold text-[#8C8479]">
                          약 {routine.estimatedMinutes}분 · {routine.exercises.length}종목
                        </span>
                      </div>
                      <h4 className="truncate text-[15px] font-extrabold text-[#2C2A27]">
                        {routine.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-[#6F685E]">
                        {routine.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenRoutineBuilder(routine)}
                      className="shrink-0 rounded-full border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-bold text-[#5C554B]"
                    >
                      편집
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {routine.exercises.slice(0, 5).map((item, idx) => {
                      const def = getExerciseById(item.exerciseId);
                      if (!def) return null;
                      return (
                        <span
                          key={`${item.exerciseId}_${idx}`}
                          className="rounded-lg bg-[#FAF7F2] border border-[#EFE9DD] px-2 py-0.5 text-[10px] font-semibold text-[#4A453E]"
                        >
                          {def.nameKo}
                        </span>
                      );
                    })}
                    {routine.exercises.length > 5 && (
                      <span className="rounded-lg bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-bold text-[#8C8479]">
                        +{routine.exercises.length - 5}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartRoutine(routine)}
                    className="mt-3 w-full rounded-xl bg-[#6CA824] py-2.5 text-xs font-extrabold text-white shadow-sm transition active:scale-[0.98]"
                  >
                    이 루틴 시작하기 →
                  </button>
                </div>
              ))}
            </section>
          )}

          {/* Starter Home Workout Programs */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-extrabold text-[#2C2A27]">
                추천 홈트 프로그램
              </h3>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "all", label: "전체" },
                    { id: "bodyweight", label: "맨몸" },
                    { id: "dumbbell", label: "덤벨" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRoutineEquipFilter(tab.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      routineEquipFilter === tab.id
                        ? "bg-[#2C2A27] text-white"
                        : "bg-white border border-[#E6DFD2] text-[#6F685E]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredStarterRoutines.map((routine) => (
              <div
                key={routine.id}
                className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 shadow-[0_6px_22px_rgba(44,42,39,0.04)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#EEF6E2] px-2 py-0.5 text-[10px] font-extrabold text-[#4E7E16]">
                        {routine.tag}
                      </span>
                      <span className="rounded-full bg-[#F4EFE6] px-2 py-0.5 text-[10px] font-bold text-[#6A6359]">
                        {routine.difficulty}
                      </span>
                      <span className="text-[11px] font-semibold text-[#8C8479]">
                        약 {routine.estimatedMinutes}분 · {routine.exercises.length}종목
                      </span>
                    </div>
                    <h4 className="text-[15px] font-extrabold tracking-tight text-[#2C2A27]">
                      {routine.name}
                    </h4>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#6F685E]">
                      {routine.subtitle}
                    </p>
                  </div>
                </div>

                {/* Clickable Exercise Preview Pills */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {routine.exercises.map((item, idx) => {
                    const def = getExerciseById(item.exerciseId);
                    if (!def) return null;
                    return (
                      <button
                        key={`${item.exerciseId}_${idx}`}
                        type="button"
                        onClick={() => onOpenExerciseGuide(def)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#EFE9DD] bg-[#FAF7F2] px-2 py-1 text-[11px] font-semibold text-[#4A453E] transition hover:border-[#6CA824]"
                      >
                        <span>{def.nameKo}</span>
                        <span className="text-[10px] font-bold text-[#8C8479]">
                          {item.targetSets}×{item.repMax}
                          {def.trackingType === "duration" ? "초" : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartRoutine(routine)}
                    className="flex-1 rounded-xl bg-[#6CA824] py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#5E941E] active:scale-[0.98]"
                  >
                    루틴 시작하기 →
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenRoutineBuilder(routine)}
                    className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2.5 text-xs font-bold text-[#5C554B] transition active:scale-95"
                  >
                    커스텀
                  </button>
                </div>
              </div>
            ))}
          </section>

          {/* Recent Detailed Workout History */}
          <section className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 shadow-[0_6px_22px_rgba(44,42,39,0.04)]">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#2C2A27]">
                최근 상세 운동 기록
              </h3>
              <span className="text-[11px] font-semibold text-[#8C8479]">
                총 {sessions.length}회
              </span>
            </div>

            {recentSessions.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF7F2] p-5 text-center">
                <p className="text-xs font-bold text-[#5C554B]">
                  아직 기록된 세트 세션이 없어요.
                </p>
                <p className="mt-1 text-[11px] text-[#8C8479]">
                  위 추천 홈트 루틴 중 하나를 시작해 첫 세트를 기록해 보세요!
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F1ECE2]">
                {recentSessions.map((session) => (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => onOpenSessionDetail(session)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition active:opacity-70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#EEF6E2] px-1.5 py-0.5 text-[10px] font-bold text-[#4E7E16]">
                          {formatDateShort(session.dateKey)}
                        </span>
                        {session.prCount > 0 && (
                          <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B45309]">
                            🏆 PR {session.prCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-extrabold text-[#2C2A27]">
                        {session.routineName}
                      </p>
                      <p className="text-[11px] text-[#7D756A]">
                        {Math.max(1, Math.round(session.durationSec / 60))}분 ·{" "}
                        {session.completedWorkingSets}세트
                        {session.totalVolumeKg > 0
                          ? ` · ${session.totalVolumeKg.toLocaleString()}kg`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-[#8C8479]">
                      상세 ›
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        /* ==================== EXERCISE GUIDE LIBRARY ==================== */
        <section className="space-y-3">
          {/* Search & Equipment Filter */}
          <div className="rounded-[24px] border border-[#ECE5D8] bg-white p-3.5 shadow-[0_6px_22px_rgba(44,42,39,0.04)] space-y-2.5">
            <input
              type="text"
              value={guideSearch}
              onChange={(e) => setGuideSearch(e.target.value)}
              placeholder="운동 이름 또는 부위 검색 (예: 스쿼트, 둔근, 덤벨)"
              className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#2C2A27] placeholder:text-[#9A9286] focus:border-[#6CA824] focus:outline-none"
            />

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setGuideEquipFilter("all")}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                  guideEquipFilter === "all"
                    ? "bg-[#2C2A27] text-white"
                    : "bg-[#F2ECE1] text-[#5C554B]"
                }`}
              >
                전체 장비
              </button>
              {(["bodyweight", "dumbbell", "mat"] as const).map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => setGuideEquipFilter(eq)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                    guideEquipFilter === eq
                      ? "bg-[#6CA824] text-white"
                      : "bg-[#F2ECE1] text-[#5C554B]"
                  }`}
                >
                  {EQUIPMENT_META[eq].emoji} {EQUIPMENT_META[eq].labelKo}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setGuideMuscleFilter("all")}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  guideMuscleFilter === "all"
                    ? "bg-[#EEF6E2] text-[#4E7E16] ring-1 ring-[#6CA824]"
                    : "bg-[#FAF7F2] text-[#7D756A] border border-[#ECE5D8]"
                }`}
              >
                전체 부위
              </button>
              {ALL_MUSCLES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setGuideMuscleFilter(m)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    guideMuscleFilter === m
                      ? "bg-[#EEF6E2] text-[#4E7E16] ring-1 ring-[#6CA824]"
                      : "bg-[#FAF7F2] text-[#7D756A] border border-[#ECE5D8]"
                  }`}
                >
                  {MUSCLE_META[m].shortKo}
                </button>
              ))}
            </div>
          </div>

          <p className="px-1 text-[11px] font-semibold text-[#8C8479]">
            {filteredExercises.length}개 3D 해부학 동작 가이드 · 탭하여 동작 영상과 자세 팁 보기
          </p>

          {/* Exercise Cards */}
          <div className="space-y-2.5">
            {filteredExercises.map((ex) => {
              const rank = rankByExerciseId.get(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onOpenExerciseGuide(ex)}
                  className="flex w-full items-center gap-3 rounded-[22px] border border-[#ECE5D8] bg-white p-3 text-left shadow-[0_4px_16px_rgba(44,42,39,0.03)] transition hover:border-[#C8E0A7] active:scale-[0.99]"
                >
                  <div className="relative h-[64px] w-[84px] shrink-0 overflow-hidden rounded-2xl border border-[#ECE5D8] bg-[#E8E2D7]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/v2/posters/${ex.id}.jpg?v=10`}
                      alt={`${ex.nameKo} 동작 미리보기`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span
                      className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#231F1B]/75 text-[9px] text-white shadow-sm"
                      aria-hidden="true"
                    >
                      ▶
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1 mb-0.5">
                      <span className="rounded-md bg-[#F4EFE6] px-1.5 py-0.5 text-[9px] font-bold text-[#6A6359]">
                        {EQUIPMENT_META[ex.equipment].labelKo}
                      </span>
                      <span className="rounded-md bg-[#EEF6E2] px-1.5 py-0.5 text-[9px] font-bold text-[#4E7E16]">
                        {ex.primaryMuscles
                          .map((m) => MUSCLE_META[m].shortKo)
                          .join("·")}
                      </span>
                      {rank && (
                        <TierBadge
                          tier={rank.tier}
                          label={rank.displayLabel}
                          size="sm"
                        />
                      )}
                    </div>
                    <h4 className="truncate text-[14px] font-extrabold text-[#2C2A27]">
                      {ex.nameKo}
                    </h4>
                    <p className="truncate text-[11px] text-[#8C8479]">
                      {ex.defaultSets}세트 · {ex.repRange[0]}~{ex.repRange[1]}
                      {ex.trackingType === "duration" ? "초" : "회"} · {ex.difficulty}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-[#A39C92]">
                    ›
                  </span>
                </button>
              );
            })}

            {filteredExercises.length === 0 && (
              <div className="rounded-[24px] border border-[#ECE5D8] bg-white p-8 text-center">
                <p className="text-xs font-bold text-[#5C554B]">
                  조건에 맞는 운동 가이드가 없어요.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setGuideSearch("");
                    setGuideEquipFilter("all");
                    setGuideMuscleFilter("all");
                  }}
                  className="mt-2 rounded-full bg-[#EEF6E2] px-3.5 py-1.5 text-xs font-bold text-[#4E7E16]"
                >
                  필터 초기화
                </button>
              </div>
            )}
          </div>

          <p className="px-1 pt-1 text-center text-[10px] leading-relaxed text-[#A39C92]">
            동작 애니메이션: Robin Jüngerich (CC BY 4.0) · Écorché / BodyParts3D / Z-Anatomy (CC BY-SA 4.0)
          </p>
        </section>
      )}
    </div>
  );
}
