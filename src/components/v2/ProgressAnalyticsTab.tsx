"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ALL_MUSCLES,
  EXERCISE_LIBRARY,
  getExerciseById,
  MUSCLE_META,
} from "@/lib/v2/exercise-library";
import {
  buildExerciseTrendSeries,
  calculateAllStrengthRanks,
  calculateMuscleVolumeSummaries,
  TIER_META,
  TIER_ORDER,
} from "@/lib/v2/training-analytics";
import type {
  ExerciseDefinition,
  MuscleGroup,
  UserSex,
  V2UserSettings,
  VolumeLevel,
  WorkoutSessionLog,
} from "@/lib/v2/training-types";
import MuscleBodyMapSvg from "@/components/v2/MuscleBodyMapSvg";
import TierBadge from "@/components/v2/TierBadge";

export interface ProgressAnalyticsTabProps {
  sessions: WorkoutSessionLog[];
  settings: V2UserSettings;
  onUpdateSettings: (partial: Partial<V2UserSettings>) => Promise<void> | void;
  onOpenExerciseGuide: (exercise: ExerciseDefinition) => void;
  onStartWithExercise: (exercise: ExerciseDefinition) => void;
}

const VOLUME_ZONE_BADGE: Record<
  string,
  { bg: string; text: string; bar: string }
> = {
  untrained: { bg: "bg-[#F3EFE6]", text: "text-[#8C8479]", bar: "#DDD5C7" },
  starter: { bg: "bg-[#EEF6E2]", text: "text-[#58851F]", bar: "#B5D687" },
  growth: { bg: "bg-[#E2F2C8]", text: "text-[#3C6912]", bar: "#6CA824" },
  high: { bg: "bg-[#D5EBB4]", text: "text-[#284A0A]", bar: "#3C6B11" },
};

export default function ProgressAnalyticsTab({
  sessions,
  settings,
  onUpdateSettings,
  onOpenExerciseGuide,
  onStartWithExercise,
}: ProgressAnalyticsTabProps) {
  const [subTab, setSubTab] = useState<"bodymap" | "ranks">("bodymap");
  const [windowDays, setWindowDays] = useState<7 | 30>(7);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup>("chest");
  const [selectedChartExerciseId, setSelectedChartExerciseId] = useState<string>("");

  const volumeSummaries = useMemo(
    () =>
      calculateMuscleVolumeSummaries(sessions, windowDays, settings.volumeLevel),
    [sessions, windowDays, settings.volumeLevel]
  );

  const totalWindowSets = useMemo(
    () =>
      ALL_MUSCLES.reduce((sum, m) => sum + (volumeSummaries[m]?.sets ?? 0), 0),
    [volumeSummaries]
  );

  const trainedMuscleCount = useMemo(
    () =>
      ALL_MUSCLES.filter((m) => (volumeSummaries[m]?.sets ?? 0) > 0).length,
    [volumeSummaries]
  );

  const ranksSummary = useMemo(
    () => calculateAllStrengthRanks(sessions, settings),
    [sessions, settings]
  );

  // Pick a sensible default exercise for the 1RM / PR trend chart
  useEffect(() => {
    if (
      selectedChartExerciseId &&
      ranksSummary.exerciseRanks.some(
        (r) => r.exercise.id === selectedChartExerciseId
      )
    ) {
      return;
    }
    if (ranksSummary.exerciseRanks.length > 0) {
      setSelectedChartExerciseId(ranksSummary.exerciseRanks[0].exercise.id);
    } else {
      setSelectedChartExerciseId("db_goblet_squat");
    }
  }, [ranksSummary.exerciseRanks, selectedChartExerciseId]);

  const chartExercise = getExerciseById(selectedChartExerciseId);
  const chartPoints = useMemo(
    () =>
      selectedChartExerciseId
        ? buildExerciseTrendSeries(selectedChartExerciseId, sessions)
        : [],
    [selectedChartExerciseId, sessions]
  );

  const selectedMuscleSummary = volumeSummaries[selectedMuscle];
  const recommendedForSelectedMuscle = useMemo(
    () =>
      EXERCISE_LIBRARY.filter((ex) =>
        ex.primaryMuscles.includes(selectedMuscle)
      ).slice(0, 3),
    [selectedMuscle]
  );

  const untrainedMuscles = useMemo(
    () => ALL_MUSCLES.filter((m) => (volumeSummaries[m]?.sets ?? 0) === 0),
    [volumeSummaries]
  );

  return (
    <div className="space-y-4 px-4 pt-3 pb-8">
      {/* Sub-tab Segmented Control */}
      <div className="grid grid-cols-2 rounded-2xl border border-[#ECE5D8] bg-[#F2ECE1] p-1">
        <button
          type="button"
          onClick={() => setSubTab("bodymap")}
          className={`rounded-xl py-2 text-xs font-extrabold transition ${
            subTab === "bodymap"
              ? "bg-white text-[#2C2A27] shadow-sm"
              : "text-[#7D756A]"
          }`}
        >
          근육 바디맵 · 볼륨
        </button>
        <button
          type="button"
          onClick={() => setSubTab("ranks")}
          className={`rounded-xl py-2 text-xs font-extrabold transition ${
            subTab === "ranks"
              ? "bg-white text-[#2C2A27] shadow-sm"
              : "text-[#7D756A]"
          }`}
        >
          근력 티어 · 1RM
        </button>
      </div>

      {subTab === "bodymap" ? (
        <>
          {/* Body Map Overview Card */}
          <section className="rounded-[26px] border border-[#ECE5D8] bg-white p-4 shadow-[0_8px_26px_rgba(44,42,39,0.05)]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-[#6CA824]">
                  MUSCLE VOLUME MAP
                </p>
                <h2 className="text-[17px] font-extrabold tracking-tight text-[#2C2A27]">
                  {windowDays === 7 ? "최근 7일" : "최근 30일"} 근육 볼륨
                </h2>
              </div>
              <div className="inline-flex rounded-full bg-[#F3EFE6] p-0.5">
                {([7, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setWindowDays(days)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                      windowDays === days
                        ? "bg-[#6CA824] text-white shadow-sm"
                        : "text-[#6F685E]"
                    }`}
                  >
                    {days}일
                  </button>
                ))}
              </div>
            </div>

            {/* Quick KPI Pills */}
            <div className="mb-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#EFE9DD] px-3 py-2">
                <p className="text-[10px] font-semibold text-[#8C8479]">
                  주동근 유효 세트
                </p>
                <p className="text-base font-extrabold text-[#2C2A27]">
                  {totalWindowSets}세트
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#EFE9DD] px-3 py-2">
                <p className="text-[10px] font-semibold text-[#8C8479]">
                  자극 완료 부위
                </p>
                <p className="text-base font-extrabold text-[#5B8E1D]">
                  {trainedMuscleCount} / 10 부위
                </p>
              </div>
            </div>

            {/* Front & Back Interactive SVG Body Map */}
            <MuscleBodyMapSvg
              mode="volume"
              volumeMap={volumeSummaries}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={setSelectedMuscle}
            />

            {/* PeakBFF 4-Zone Legend */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-t border-[#F1ECE2] pt-3 text-[10px] font-bold text-[#6F685E]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E8E1D5]" />
                미훈련 (0)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#C6E19E]" />
                보강 (1~5)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#6CA824]" />
                성장 구간 (6~11)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3C6B11]" />
                고볼륨 (12+)
              </span>
            </div>

            {/* Target Level Switcher */}
            <div className="mt-3 rounded-2xl bg-[#FAF7F2] px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#6A6359]">
                  주간 부위별 세트 목표
                </span>
                <span className="text-[10px] font-semibold text-[#8C8479]">
                  주동근 기준
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "beginner", label: "입문 · 6세트" },
                    { id: "intermediate", label: "중급 · 10세트" },
                    { id: "advanced", label: "상급 · 14세트" },
                  ] as Array<{ id: VolumeLevel; label: string }>
                ).map((lv) => (
                  <button
                    key={lv.id}
                    type="button"
                    onClick={() => onUpdateSettings({ volumeLevel: lv.id })}
                    className={`whitespace-nowrap rounded-xl py-1.5 px-2 text-[11px] font-bold transition ${
                      settings.volumeLevel === lv.id
                        ? "bg-[#2C2A27] text-white shadow-sm"
                        : "bg-white text-[#7D756A] border border-[#E6DFD2]"
                    }`}
                  >
                    {lv.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Selected Muscle Inspector + Smart Recommendations */}
          {selectedMuscleSummary && (
            <section className="rounded-[24px] border border-[#D4E6BC] bg-[#F5FAEE] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-[#5B8E1D]">
                    선택 부위 상세 (바디맵 탭하여 변경)
                  </span>
                  <h3 className="text-[16px] font-extrabold text-[#253612]">
                    {MUSCLE_META[selectedMuscle].labelKo} ·{" "}
                    {selectedMuscleSummary.sets} / {selectedMuscleSummary.targetSets}
                    세트
                  </h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                    VOLUME_ZONE_BADGE[selectedMuscleSummary.zone].bg
                  } ${VOLUME_ZONE_BADGE[selectedMuscleSummary.zone].text}`}
                >
                  {selectedMuscleSummary.zoneLabelKo}
                </span>
              </div>

              {selectedMuscleSummary.exerciseNames.length > 0 ? (
                <p className="text-xs text-[#465E2A]">
                  최근 수행:{" "}
                  <span className="font-bold">
                    {selectedMuscleSummary.exerciseNames.join(", ")}
                  </span>
                </p>
              ) : (
                <p className="text-xs text-[#526936]">
                  최근 {windowDays}일간 아직 자극하지 않은 부위예요. 아래 추천 종목으로 가볍게 채워 보세요!
                </p>
              )}

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#4E7E16]">
                  {MUSCLE_META[selectedMuscle].labelKo} 추천 홈트
                </p>
                {recommendedForSelectedMuscle.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/95 border border-[#DCEAC8] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenExerciseGuide(ex)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-extrabold text-[#2C2A27]">
                        {ex.nameKo}
                      </p>
                      <p className="text-[10px] text-[#7D756A]">
                        {ex.defaultSets}세트 · {ex.repRange[0]}~{ex.repRange[1]}
                        {ex.trackingType === "duration" ? "초" : "회"} · 가이드 보기
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartWithExercise(ex)}
                      className="shrink-0 rounded-lg bg-[#6CA824] px-2.5 py-1.5 text-[10px] font-extrabold text-white active:scale-95"
                    >
                      바로 기록
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Untrained Muscle Callout */}
          {untrainedMuscles.length > 0 && untrainedMuscles.length < 10 && (
            <div className="rounded-2xl border border-[#ECE5D8] bg-white px-4 py-3">
              <p className="text-[11px] font-bold text-[#7D756A]">
                아직 이번 {windowDays === 7 ? "주" : "달"}에 쉬고 있는 부위 (탭하여 추천 보기)
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {untrainedMuscles.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedMuscle(m)}
                    className="rounded-full border border-[#E6DFD2] bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-bold text-[#5C554B] hover:border-[#6CA824]"
                  >
                    {MUSCLE_META[m].labelKo}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Full 10-Muscle Progress Breakdown */}
          <section className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 shadow-[0_6px_22px_rgba(44,42,39,0.04)]">
            <h3 className="mb-3 text-sm font-extrabold text-[#2C2A27]">
              부위별 세트 현황
            </h3>
            <div className="space-y-2.5">
              {ALL_MUSCLES.map((m) => {
                const summary = volumeSummaries[m];
                const pct = Math.min(
                  100,
                  Math.round((summary.sets / Math.max(1, summary.targetSets)) * 100)
                );
                const style = VOLUME_ZONE_BADGE[summary.zone];
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedMuscle(m)}
                    className={`block w-full rounded-xl p-2 text-left transition ${
                      selectedMuscle === m
                        ? "bg-[#F4FAEB] ring-1 ring-[#C8E0A7]"
                        : "hover:bg-[#FAF7F2]"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#2C2A27]">
                        {MUSCLE_META[m].labelKo}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${style.bg} ${style.text}`}
                        >
                          {summary.zoneLabelKo}
                        </span>
                        <span className="w-12 text-right font-extrabold text-[#4A453E]">
                          {summary.sets}/{summary.targetSets}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE9DD]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${summary.sets > 0 ? Math.max(6, pct) : 0}%`,
                          backgroundColor: style.bar,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        /* ==================== STRENGTH RANKS & 1RM CHARTS ==================== */
        <>
          {/* Overall Rank Hero Card */}
          <section className="rounded-[26px] border border-[#ECE5D8] bg-white p-4 shadow-[0_8px_26px_rgba(44,42,39,0.05)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-[#6CA824]">
                  STRENGTH RANKS
                </p>
                <h2 className="mt-0.5 text-[18px] font-extrabold tracking-tight text-[#2C2A27]">
                  나의 홈트 근력 티어
                </h2>
                <p className="mt-0.5 text-[11px] text-[#8C8479]">
                  아이언부터 챌린저까지 10단계 · 최고 세트 기준 자동 산정
                </p>
              </div>
              {ranksSummary.overallRank && (
                <TierBadge
                  tier={ranksSummary.overallRank.tier}
                  label={ranksSummary.overallRank.displayLabel}
                  size="lg"
                />
              )}
            </div>

            {ranksSummary.overallRank ? (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#EFE9DD] p-3">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#4A453E]">
                    종합 랭크 ({ranksSummary.rankedMuscleCount}/10 부위 ·{" "}
                    {ranksSummary.rankedExerciseCount}종목)
                  </span>
                  {ranksSummary.overallRank.nextRankLabel && (
                    <span className="font-bold text-[#5B8E1D]">
                      다음: {ranksSummary.overallRank.nextRankLabel}
                    </span>
                  )}
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8E1D5]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7BB72E] to-[#5B8E1D]"
                    style={{
                      width: `${Math.max(
                        8,
                        ranksSummary.overallRank.progressToNextPct
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#D6CEBF] bg-[#FAF7F2] p-4 text-center">
                <p className="text-xs font-bold text-[#5C554B]">
                  아직 산정된 근력 티어가 없어요!
                </p>
                <p className="mt-1 text-[11px] text-[#8C8479]">
                  운동·가이드 탭에서 첫 세트를 완료하면 바로 티어가 열립니다.
                </p>
              </div>
            )}

            {/* Body Weight & Sex Benchmark Controls (live recalc!) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF7F2] border border-[#EFE9DD] px-3 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#6A6359]">
                  체중 기준
                </span>
                <input
                  type="number"
                  min={35}
                  max={160}
                  value={settings.bodyWeightKg}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val) && val >= 30 && val <= 200) {
                      void onUpdateSettings({ bodyWeightKg: val });
                    }
                  }}
                  aria-label="체중 kg"
                  className="w-14 rounded-lg border border-[#E5DEC9] bg-white px-2 py-1 text-center text-xs font-extrabold text-[#2C2A27]"
                />
                <span className="text-[11px] font-bold text-[#7D756A]">kg</span>
              </div>

              <div className="inline-flex rounded-xl bg-white p-0.5 border border-[#E6DFD2]">
                {(
                  [
                    { id: "male", label: "남성 기준" },
                    { id: "female", label: "여성 기준" },
                  ] as Array<{ id: UserSex; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void onUpdateSettings({ sex: item.id })}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      settings.sex === item.id
                        ? "bg-[#6CA824] text-white"
                        : "text-[#7D756A]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Muscle Rank Body Map */}
            <MuscleBodyMapSvg
              mode="rank"
              rankMap={ranksSummary.muscleRanks}
              compact
            />

            {/* 10-Tier Color Scale Mini Strip */}
            <div className="flex flex-wrap justify-center gap-1 pt-1">
              {TIER_ORDER.map((t) => (
                <span
                  key={t}
                  className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold"
                  style={{
                    backgroundColor: TIER_META[t].bg,
                    color: TIER_META[t].text,
                  }}
                >
                  {TIER_META[t].labelKo}
                </span>
              ))}
            </div>
          </section>

          {/* Interactive 1RM / Max Record SVG Trend Chart */}
          <section className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 shadow-[0_6px_22px_rgba(44,42,39,0.04)] space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#2C2A27]">
                추정 1RM · 최고 기록 성장 그래프
              </h3>
              <p className="text-[11px] text-[#8C8479]">
                종목을 선택하면 세션별 성장 추이를 한눈에 확인할 수 있어요
              </p>
            </div>

            {ranksSummary.exerciseRanks.length > 0 ? (
              <>
                {/* Exercise Selector Pills */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {ranksSummary.exerciseRanks.map(({ exercise }) => (
                    <button
                      key={exercise.id}
                      type="button"
                      onClick={() => setSelectedChartExerciseId(exercise.id)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                        selectedChartExerciseId === exercise.id
                          ? "bg-[#6CA824] text-white shadow-sm"
                          : "bg-[#F3EFE6] text-[#5C554B]"
                      }`}
                    >
                      {exercise.nameKo}
                    </button>
                  ))}
                </div>

                {/* Crisp SVG Line/Area Chart */}
                {chartExercise && chartPoints.length > 0 && (
                  <ExerciseTrendChartSvg
                    exercise={chartExercise}
                    points={chartPoints}
                  />
                )}
              </>
            ) : (
              <div className="rounded-2xl bg-[#FAF7F2] p-5 text-center">
                <p className="text-xs font-semibold text-[#7D756A]">
                  운동 세트를 기록하면 종목별 추정 1RM과 최고 횟수 그래프가 자동으로 그려집니다.
                </p>
              </div>
            )}
          </section>

          {/* Per-Exercise Rank List */}
          <section className="rounded-[24px] border border-[#ECE5D8] bg-white p-4 shadow-[0_6px_22px_rgba(44,42,39,0.04)]">
            <h3 className="mb-3 text-sm font-extrabold text-[#2C2A27]">
              종목별 근력 티어 ({ranksSummary.exerciseRanks.length})
            </h3>

            {ranksSummary.exerciseRanks.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#8C8479]">
                아직 기록된 종목이 없어요. 첫 운동을 완료해 티어를 열어 보세요!
              </p>
            ) : (
              <div className="space-y-2.5">
                {ranksSummary.exerciseRanks.map(
                  ({ exercise, rank, bestSetLabel }) => (
                    <button
                      key={exercise.id}
                      type="button"
                      onClick={() => onOpenExerciseGuide(exercise)}
                      className="block w-full rounded-2xl border border-[#EFE9DD] bg-[#FAF7F2] p-3 text-left transition hover:border-[#C8E0A7]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-[#2C2A27]">
                            {exercise.nameKo}
                          </p>
                          <p className="text-[11px] font-semibold text-[#6F685E]">
                            최고 {bestSetLabel}
                            {exercise.trackingType === "weight_reps" && (
                              <span className="ml-1 inline-block whitespace-nowrap text-[#5B8E1D]">
                                (추정 1RM {rank.scoreValue}kg)
                              </span>
                            )}
                          </p>
                        </div>
                        <TierBadge
                          tier={rank.tier}
                          label={rank.displayLabel}
                          size="md"
                        />
                      </div>

                      {rank.nextRankLabel && (
                        <div className="mt-2">
                          <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[#7D756A]">
                            <span>다음: {rank.nextRankLabel}</span>
                            <span className="font-bold text-[#4E7E16]">
                              {rank.deltaToNextText}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(8, rank.progressToNextPct)}%`,
                                backgroundColor: TIER_META[rank.tier].fill,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </button>
                  )
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function ExerciseTrendChartSvg({
  exercise,
  points,
}: {
  exercise: ExerciseDefinition;
  points: Array<{
    dateKey: string;
    sessionId: string;
    value: number;
    volumeKg: number;
    bestSetLabel: string;
  }>;
}) {
  const unitLabel =
    exercise.trackingType === "weight_reps"
      ? "추정 1RM (kg)"
      : exercise.trackingType === "duration"
      ? "최고 유지 시간 (초)"
      : "최고 횟수 (회)";

  const unitSuffix =
    exercise.trackingType === "weight_reps"
      ? "kg"
      : exercise.trackingType === "duration"
      ? "초"
      : "회";

  const recent = points.slice(-10);
  const values = recent.map((p) => p.value);
  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const pad = Math.max(1, (maxVal - minVal) * 0.25);
  const yMax = maxVal + pad;
  const yMin = Math.max(0, minVal - pad);
  const ySpan = Math.max(1, yMax - yMin);

  const width = 320;
  const height = 148;
  const left = 36;
  const right = 14;
  const top = 16;
  const bottom = 26;
  const plotW = width - left - right;
  const plotH = height - top - bottom;

  const coords = recent.map((p, idx) => {
    const x =
      recent.length === 1
        ? left + plotW / 2
        : left + (idx / (recent.length - 1)) * plotW;
    const y = top + plotH - ((p.value - yMin) / ySpan) * plotH;
    return { ...p, x, y };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x.toFixed(1)} ${(top + plotH).toFixed(1)} ` +
        coords.map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ") +
        ` L ${coords[coords.length - 1].x.toFixed(1)} ${(top + plotH).toFixed(1)} Z`
      : "";

  const latest = recent[recent.length - 1];
  const first = recent[0];
  const delta = Math.round((latest.value - first.value) * 10) / 10;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between rounded-2xl bg-[#F4FAEB] px-3 py-2 border border-[#DCEAC8]">
        <div>
          <p className="text-[10px] font-bold text-[#527A22]">{unitLabel}</p>
          <p className="text-sm font-extrabold text-[#253612]">
            최고 {maxVal}
            {unitSuffix} · 최근 {latest.bestSetLabel}
          </p>
        </div>
        {recent.length > 1 && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
              delta >= 0
                ? "bg-[#6CA824] text-white"
                : "bg-[#FDEEEB] text-[#B8412E]"
            }`}
          >
            {delta >= 0 ? `+${delta}${unitSuffix}` : `${delta}${unitSuffix}`}
          </span>
        )}
      </div>

      <div className="rounded-2xl border border-[#EFE9DD] bg-[#FAF7F2] p-2">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((frac) => {
            const y = top + plotH * frac;
            const labelVal = Math.round((yMax - ySpan * frac) * 10) / 10;
            return (
              <g key={frac}>
                <line
                  x1={left}
                  y1={y}
                  x2={width - right}
                  y2={y}
                  stroke="#E5DEC9"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={left - 5}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#8C8479"
                  fontWeight="600"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="#6CA824" fillOpacity="0.14" />}

          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#6CA824"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
          )}

          {coords.map((c, idx) => {
            const showDate =
              coords.length <= 5 ||
              idx === 0 ||
              idx === coords.length - 1 ||
              idx === Math.floor(coords.length / 2);
            const [, mm, dd] = c.dateKey.split("-");
            return (
              <g key={`${c.sessionId}_${idx}`}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r="4"
                  fill="#FFFFFF"
                  stroke="#6CA824"
                  strokeWidth="2.4"
                />
                {showDate && (
                  <text
                    x={c.x}
                    y={height - 7}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#7D756A"
                    fontWeight="600"
                  >
                    {Number(mm)}/{Number(dd)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
