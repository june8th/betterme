import { getTodayKey } from "@/lib/date-utils";
import {
  ALL_MUSCLES,
  EXERCISE_LIBRARY,
  getExerciseById,
} from "@/lib/v2/exercise-library";
import type {
  ExerciseDefinition,
  ExerciseTrendPoint,
  LoggedExercise,
  LoggedSet,
  MuscleGroup,
  MuscleVolumeSummary,
  OverloadSuggestion,
  StrengthRankResult,
  StrengthTierKey,
  UserSex,
  V2UserSettings,
  VolumeLevel,
  VolumeZone,
  WorkoutSessionLog,
} from "@/lib/v2/training-types";

export const TIER_ORDER: readonly StrengthTierKey[] = [
  "iron",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "emerald",
  "diamond",
  "master",
  "grandmaster",
  "challenger",
] as const;

export const TIER_META: Record<
  StrengthTierKey,
  {
    key: StrengthTierKey;
    labelKo: string;
    labelEn: string;
    bg: string;
    border: string;
    text: string;
    fill: string;
    accent: string;
  }
> = {
  iron: {
    key: "iron",
    labelKo: "아이언",
    labelEn: "Iron",
    bg: "#F1EFEA",
    border: "#D4CFC5",
    text: "#5C574F",
    fill: "#8A8378",
    accent: "#6B655C",
  },
  bronze: {
    key: "bronze",
    labelKo: "브론즈",
    labelEn: "Bronze",
    bg: "#FBF1E8",
    border: "#E5C3A5",
    text: "#8F4E1E",
    fill: "#B96F3A",
    accent: "#9C5725",
  },
  silver: {
    key: "silver",
    labelKo: "실버",
    labelEn: "Silver",
    bg: "#F2F5F8",
    border: "#CBD5E1",
    text: "#475569",
    fill: "#8FA1B5",
    accent: "#64748B",
  },
  gold: {
    key: "gold",
    labelKo: "골드",
    labelEn: "Gold",
    bg: "#FEF8E6",
    border: "#F2D27A",
    text: "#92620A",
    fill: "#D99B16",
    accent: "#B87D0E",
  },
  platinum: {
    key: "platinum",
    labelKo: "플래티넘",
    labelEn: "Platinum",
    bg: "#EAF8F6",
    border: "#9CD9D0",
    text: "#156C63",
    fill: "#2A9D8F",
    accent: "#1F7F74",
  },
  emerald: {
    key: "emerald",
    labelKo: "에메랄드",
    labelEn: "Emerald",
    bg: "#ECF7E6",
    border: "#A8D68D",
    text: "#2F6B1A",
    fill: "#5B9E28",
    accent: "#427D1A",
  },
  diamond: {
    key: "diamond",
    labelKo: "다이아몬드",
    labelEn: "Diamond",
    bg: "#EEF5FD",
    border: "#9EC5F2",
    text: "#1D569C",
    fill: "#3B82D6",
    accent: "#2563B8",
  },
  master: {
    key: "master",
    labelKo: "마스터",
    labelEn: "Master",
    bg: "#F7EEFA",
    border: "#D8AEE8",
    text: "#7B2B9E",
    fill: "#9F47C7",
    accent: "#7E32A1",
  },
  grandmaster: {
    key: "grandmaster",
    labelKo: "그랜드마스터",
    labelEn: "Grandmaster",
    bg: "#FDEEEF",
    border: "#F0AEAE",
    text: "#A3242C",
    fill: "#D44048",
    accent: "#B52D35",
  },
  challenger: {
    key: "challenger",
    labelKo: "챌린저",
    labelEn: "Challenger",
    bg: "#FFF5DB",
    border: "#EAB308",
    text: "#7C4A03",
    fill: "#E5960B",
    accent: "#B46906",
  },
};

const DIVISIONS = ["III", "II", "I"] as const;

export function estimate1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(reps) || reps <= 0) {
    return 0;
  }
  const clampedReps = Math.min(reps, 30);
  if (clampedReps <= 1) {
    return Math.round(weightKg * 10) / 10;
  }
  // Epley formula
  return Math.round(weightKg * (1 + clampedReps / 30) * 10) / 10;
}

export function getSetPerformanceScore(
  exercise: ExerciseDefinition,
  set: LoggedSet
): { value: number; unit: "kg" | "회" | "초" } {
  if (exercise.trackingType === "weight_reps") {
    const w = typeof set.weightKg === "number" && set.weightKg > 0 ? set.weightKg : 0;
    const r = typeof set.reps === "number" && set.reps > 0 ? set.reps : 0;
    if (w > 0 && r > 0) {
      return { value: estimate1RM(w, r), unit: "kg" };
    }
    return { value: 0, unit: "kg" };
  }
  if (exercise.trackingType === "duration") {
    const d = typeof set.durationSec === "number" && set.durationSec > 0 ? set.durationSec : 0;
    return { value: Math.round(d), unit: "초" };
  }
  const r = typeof set.reps === "number" && set.reps > 0 ? set.reps : 0;
  return { value: Math.round(r), unit: "회" };
}

export function calculateSetVolumeKg(
  exercise: ExerciseDefinition,
  set: LoggedSet
): number {
  if (!set.completed || set.type === "warmup") {
    return 0;
  }
  if (exercise.trackingType !== "weight_reps") {
    return 0;
  }
  const w = typeof set.weightKg === "number" && set.weightKg > 0 ? set.weightKg : 0;
  const r = typeof set.reps === "number" && set.reps > 0 ? set.reps : 0;
  const multiplier = exercise.rankBenchmarks.perHand ? 2 : 1;
  return Math.round(w * multiplier * r * 10) / 10;
}

export function calculateSessionMetrics(exercises: LoggedExercise[]): {
  totalVolumeKg: number;
  completedWorkingSets: number;
  prCount: number;
} {
  let totalVolumeKg = 0;
  let completedWorkingSets = 0;
  let prCount = 0;

  for (const logged of exercises) {
    const def = getExerciseById(logged.exerciseId);
    for (let i = 0; i < logged.sets.length; i += 1) {
      const s = logged.sets[i];
      if (!s.completed) continue;
      if (s.type !== "warmup") {
        // Drop sets group with the previous working set for working-set count (PeakBFF rule)
        if (s.type !== "drop" || i === 0) {
          completedWorkingSets += 1;
        }
        if (s.isPR) {
          prCount += 1;
        }
        if (def) {
          totalVolumeKg += calculateSetVolumeKg(def, s);
        }
      }
    }
  }

  return {
    totalVolumeKg: Math.round(totalVolumeKg),
    completedWorkingSets,
    prCount,
  };
}

export function getExerciseRankThresholds(
  exercise: ExerciseDefinition,
  bodyWeightKg: number,
  sex: UserSex
): number[] {
  const safeBw = Math.max(35, Math.min(180, bodyWeightKg || 65));
  const raw = sex === "female" ? exercise.rankBenchmarks.female : exercise.rankBenchmarks.male;
  if (exercise.trackingType === "weight_reps") {
    return raw.map((ratio) => Math.round(ratio * safeBw * 10) / 10);
  }
  return [...raw];
}

export function evaluateStrengthRank(
  exercise: ExerciseDefinition,
  scoreValue: number,
  bodyWeightKg: number,
  sex: UserSex
): StrengthRankResult | null {
  if (!Number.isFinite(scoreValue) || scoreValue <= 0) {
    return null;
  }

  const unit: "kg" | "회" | "초" =
    exercise.trackingType === "weight_reps"
      ? "kg"
      : exercise.trackingType === "duration"
      ? "초"
      : "회";

  const thresholds = getExerciseRankThresholds(exercise, bodyWeightKg, sex);

  // Challenger top tier (index 9)
  if (scoreValue >= thresholds[9]) {
    return {
      tier: "challenger",
      tierLabelKo: TIER_META.challenger.labelKo,
      division: "",
      displayLabel: TIER_META.challenger.labelKo,
      scoreValue: Math.round(scoreValue * 10) / 10,
      scoreUnit: unit,
      overallPoints: 1000,
      progressToNextPct: 100,
      nextRankLabel: null,
      deltaToNextText: null,
    };
  }

  // Below Iron floor -> Iron III with progress toward Iron II
  let tierIdx = 0;
  for (let i = 8; i >= 0; i -= 1) {
    if (scoreValue >= thresholds[i]) {
      tierIdx = i;
      break;
    }
  }

  const tierKey = TIER_ORDER[tierIdx];
  const tierFloor = tierIdx === 0 ? Math.min(thresholds[0] * 0.4, scoreValue) : thresholds[tierIdx];
  const tierCeiling = thresholds[tierIdx + 1];
  const span = Math.max(0.1, tierCeiling - tierFloor);
  const ratioInTier = Math.max(0, Math.min(0.9999, (scoreValue - tierFloor) / span));

  // 3 divisions: III (0..1/3), II (1/3..2/3), I (2/3..1)
  const divIdx = Math.min(2, Math.floor(ratioInTier * 3));
  const division = DIVISIONS[divIdx];
  const divStart = tierFloor + (span * divIdx) / 3;
  const divEnd = tierFloor + (span * (divIdx + 1)) / 3;
  const progressInDiv = Math.max(
    0,
    Math.min(100, Math.round(((scoreValue - divStart) / Math.max(0.1, divEnd - divStart)) * 100))
  );

  const nextRankLabel =
    divIdx < 2
      ? `${TIER_META[tierKey].labelKo} ${DIVISIONS[divIdx + 1]}`
      : tierIdx + 1 === 9
      ? TIER_META.challenger.labelKo
      : `${TIER_META[TIER_ORDER[tierIdx + 1]].labelKo} III`;

  const rawDelta = Math.max(0.1, divEnd - scoreValue);
  const formattedDelta =
    unit === "kg"
      ? `+${Math.max(0.5, Math.ceil(rawDelta * 2) / 2)}kg`
      : unit === "초"
      ? `+${Math.max(1, Math.ceil(rawDelta))}초`
      : `+${Math.max(1, Math.ceil(rawDelta))}회`;

  const overallPoints = Math.round((tierIdx + ratioInTier) * 100);

  return {
    tier: tierKey,
    tierLabelKo: TIER_META[tierKey].labelKo,
    division,
    displayLabel: `${TIER_META[tierKey].labelKo} ${division}`,
    scoreValue: Math.round(scoreValue * 10) / 10,
    scoreUnit: unit,
    overallPoints: Math.min(999, Math.max(10, overallPoints)),
    progressToNextPct: progressInDiv,
    nextRankLabel,
    deltaToNextText: formattedDelta,
  };
}

export function getBestExerciseScoreFromSessions(
  exerciseId: string,
  sessions: WorkoutSessionLog[]
): { value: number; unit: "kg" | "회" | "초"; bestSetLabel: string; dateKey: string } | null {
  const def = getExerciseById(exerciseId);
  if (!def) return null;

  let bestValue = 0;
  let bestUnit: "kg" | "회" | "초" =
    def.trackingType === "weight_reps"
      ? "kg"
      : def.trackingType === "duration"
      ? "초"
      : "회";
  let bestSetLabel = "";
  let bestDateKey = "";

  for (const session of sessions) {
    for (const ex of session.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const set of ex.sets) {
        if (!set.completed || set.type === "warmup") continue;
        const { value, unit } = getSetPerformanceScore(def, set);
        if (value > bestValue) {
          bestValue = value;
          bestUnit = unit;
          bestDateKey = session.dateKey;
          bestSetLabel = formatSetCompact(def, set);
        }
      }
    }
  }

  if (bestValue <= 0) {
    return null;
  }

  return {
    value: bestValue,
    unit: bestUnit,
    bestSetLabel,
    dateKey: bestDateKey,
  };
}

export function checkSetIsNewPR(
  exerciseId: string,
  candidateSet: LoggedSet,
  priorSessions: WorkoutSessionLog[],
  otherCompletedSetsInCurrentSession: LoggedSet[]
): boolean {
  if (!candidateSet.completed || candidateSet.type === "warmup") {
    return false;
  }
  const def = getExerciseById(exerciseId);
  if (!def) return false;

  const { value } = getSetPerformanceScore(def, candidateSet);
  if (value <= 0) return false;

  let priorBest = 0;
  const historical = getBestExerciseScoreFromSessions(exerciseId, priorSessions);
  if (historical) {
    priorBest = historical.value;
  }

  for (const other of otherCompletedSetsInCurrentSession) {
    if (other.id === candidateSet.id || !other.completed || other.type === "warmup") {
      continue;
    }
    const otherScore = getSetPerformanceScore(def, other).value;
    if (otherScore > priorBest) {
      priorBest = otherScore;
    }
  }

  // Only celebrate PR when beating an actual previous record OR first-ever logged PR if priorBest === 0 -> let's celebrate strictly when beating priorBest > 0 OR first set ever?
  // PeakBFF marks PR when you beat a previous record (if you have prior history). If no prior history at all, first session sets your baseline; beating it next time or beating an earlier set in-session counts if priorBest > 0.
  return priorBest > 0 && value > priorBest;
}

export function formatSetCompact(
  exercise: ExerciseDefinition,
  set: Pick<LoggedSet, "weightKg" | "reps" | "durationSec">
): string {
  if (exercise.trackingType === "weight_reps") {
    const w = set.weightKg ?? 0;
    const r = set.reps ?? 0;
    return `${w}kg × ${r}회`;
  }
  if (exercise.trackingType === "duration") {
    return `${set.durationSec ?? 0}초`;
  }
  return `${set.reps ?? 0}회`;
}

export function getLastExercisePerformance(
  exerciseId: string,
  sessions: WorkoutSessionLog[]
): { dateKey: string; sets: LoggedSet[] } | null {
  const sorted = [...sessions].sort((a, b) =>
    b.finishedAt.localeCompare(a.finishedAt)
  );
  for (const session of sorted) {
    const match = session.exercises.find(
      (ex) =>
        ex.exerciseId === exerciseId &&
        ex.sets.some((s) => s.completed && s.type !== "warmup")
    );
    if (match) {
      return {
        dateKey: session.dateKey,
        sets: match.sets.filter((s) => s.completed && s.type !== "warmup"),
      };
    }
  }
  return null;
}

/**
 * PeakBFF-style Progressive Overload suggestion:
 * - Only fires when you have a previous finished session for this exercise.
 * - Looks at completed working sets from the last session.
 * - If all working sets were at the same weight (for weighted) and hit the TOP of repRange -> suggest adding weight (weightStepKg).
 * - Else if all working sets hit at least the LOW end of repRange -> suggest +1 rep (or +5s for duration).
 */
export function computeOverloadSuggestion(
  exercise: ExerciseDefinition,
  sessions: WorkoutSessionLog[],
  overrideRepRange?: [number, number]
): OverloadSuggestion | null {
  const last = getLastExercisePerformance(exercise.id, sessions);
  if (!last || last.sets.length === 0) {
    return null;
  }

  const [repMin, repMax] = overrideRepRange ?? exercise.repRange;

  if (exercise.trackingType === "weight_reps") {
    const weights = last.sets.map((s) => s.weightKg ?? 0);
    const reps = last.sets.map((s) => s.reps ?? 0);
    const firstWeight = weights[0];
    if (firstWeight <= 0) return null;

    const uniformWeight = weights.every((w) => Math.abs(w - firstWeight) < 0.01);
    if (!uniformWeight) return null;

    const minPerformed = Math.min(...reps);
    if (minPerformed < repMin) return null;

    if (minPerformed >= repMax && exercise.weightStepKg > 0) {
      const nextWeight = Math.round((firstWeight + exercise.weightStepKg) * 10) / 10;
      return {
        kind: "weight",
        headline: `지난번 목표(${repMax}회) 달성! +${exercise.weightStepKg}kg 증량 추천`,
        detail: `${firstWeight}kg → ${nextWeight}kg (${repMin}회 목표)로 올려 볼까요?`,
        suggestedWeightKg: nextWeight,
        suggestedReps: repMin,
      };
    }

    const nextReps = Math.min(repMax, minPerformed + 1);
    return {
      kind: "reps",
      headline: `안정적으로 완료했어요! +1회 도전 추천`,
      detail: `${firstWeight}kg 유지하고 ${nextReps}회로 점진적 과부하를 적용해 보세요.`,
      suggestedWeightKg: firstWeight,
      suggestedReps: nextReps,
    };
  }

  if (exercise.trackingType === "duration") {
    const durations = last.sets.map((s) => s.durationSec ?? 0);
    const minPerformed = Math.min(...durations);
    if (minPerformed < repMin) return null;
    const nextSec = minPerformed + 5;
    return {
      kind: "duration",
      headline: `지난번 ${minPerformed}초 완주! +5초 늘려볼까요?`,
      detail: `이번 세션은 세트당 ${nextSec}초 유지에 도전해 보세요.`,
      suggestedDurationSec: nextSec,
    };
  }

  // Bodyweight reps
  const reps = last.sets.map((s) => s.reps ?? 0);
  const minPerformed = Math.min(...reps);
  if (minPerformed < repMin) return null;
  const bump = minPerformed >= repMax ? 2 : 1;
  const nextReps = minPerformed + bump;
  return {
    kind: "reps",
    headline: `지난번 ${minPerformed}회 달성! +${bump}회 추가 추천`,
    detail: `이번 세션은 세트당 ${nextReps}회로 한 단계 올려 보세요.`,
    suggestedReps: nextReps,
  };
}

function daysAgoDateKey(todayKey: string, daysAgo: number): string {
  const [y, m, d] = todayKey.split("-").map(Number);
  const date = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) - daysAgo));
  const yy = String(date.getUTCFullYear()).padStart(4, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getWeeklyTargetByLevel(level: VolumeLevel): number {
  if (level === "beginner") return 6;
  if (level === "advanced") return 14;
  return 10;
}

export function getVolumeZone(sets: number, windowDays: 7 | 30): {
  zone: VolumeZone;
  labelKo: string;
} {
  const scale = windowDays === 30 ? 4 : 1;
  if (sets <= 0) {
    return { zone: "untrained", labelKo: "미훈련" };
  }
  if (sets < 6 * scale) {
    return { zone: "starter", labelKo: "보강 필요" };
  }
  if (sets < 12 * scale) {
    return { zone: "growth", labelKo: "성장 구간" };
  }
  return { zone: "high", labelKo: "고볼륨" };
}

export function calculateMuscleVolumeSummaries(
  sessions: WorkoutSessionLog[],
  windowDays: 7 | 30,
  volumeLevel: VolumeLevel,
  todayKey = getTodayKey()
): Record<MuscleGroup, MuscleVolumeSummary> {
  const cutoffKey = daysAgoDateKey(todayKey, windowDays - 1);
  const baseTarget = getWeeklyTargetByLevel(volumeLevel) * (windowDays === 30 ? 4 : 1);

  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    biceps: 0,
    triceps: 0,
    core: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    calves: 0,
  };
  const exerciseSetByMuscle: Record<MuscleGroup, Set<string>> = {
    chest: new Set(),
    back: new Set(),
    shoulders: new Set(),
    biceps: new Set(),
    triceps: new Set(),
    core: new Set(),
    quads: new Set(),
    hamstrings: new Set(),
    glutes: new Set(),
    calves: new Set(),
  };

  for (const session of sessions) {
    if (session.dateKey < cutoffKey || session.dateKey > todayKey) {
      continue;
    }
    for (const logged of session.exercises) {
      const def = getExerciseById(logged.exerciseId);
      if (!def) continue;

      let workingSetCount = 0;
      for (let i = 0; i < logged.sets.length; i += 1) {
        const s = logged.sets[i];
        if (!s.completed || s.type === "warmup") continue;
        if (s.type === "drop" && i > 0) continue;
        workingSetCount += 1;
      }

      if (workingSetCount <= 0) continue;

      for (const muscle of def.primaryMuscles) {
        counts[muscle] += workingSetCount;
        exerciseSetByMuscle[muscle].add(def.nameKo);
      }
    }
  }

  const result = {} as Record<MuscleGroup, MuscleVolumeSummary>;
  for (const muscle of ALL_MUSCLES) {
    const sets = counts[muscle];
    const { zone, labelKo } = getVolumeZone(sets, windowDays);
    result[muscle] = {
      muscle,
      sets,
      targetSets: baseTarget,
      zone,
      zoneLabelKo: labelKo,
      exerciseNames: Array.from(exerciseSetByMuscle[muscle]),
    };
  }

  return result;
}

export function calculateSessionMuscleSets(
  exercises: LoggedExercise[]
): Record<MuscleGroup, number> {
  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    biceps: 0,
    triceps: 0,
    core: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    calves: 0,
  };

  for (const logged of exercises) {
    const def = getExerciseById(logged.exerciseId);
    if (!def) continue;
    let working = 0;
    for (let i = 0; i < logged.sets.length; i += 1) {
      const s = logged.sets[i];
      if (!s.completed || s.type === "warmup") continue;
      if (s.type === "drop" && i > 0) continue;
      working += 1;
    }
    if (working <= 0) continue;
    for (const m of def.primaryMuscles) {
      counts[m] += working;
    }
  }

  return counts;
}

export interface AllRanksSummary {
  overallRank: StrengthRankResult | null;
  rankedExerciseCount: number;
  rankedMuscleCount: number;
  exerciseRanks: Array<{
    exercise: ExerciseDefinition;
    rank: StrengthRankResult;
    bestSetLabel: string;
    dateKey: string;
  }>;
  muscleRanks: Record<MuscleGroup, StrengthRankResult | null>;
}

export function calculateAllStrengthRanks(
  sessions: WorkoutSessionLog[],
  settings: Pick<V2UserSettings, "bodyWeightKg" | "sex">
): AllRanksSummary {
  const exerciseRanks: AllRanksSummary["exerciseRanks"] = [];
  const muscleRanks: Record<MuscleGroup, StrengthRankResult | null> = {
    chest: null,
    back: null,
    shoulders: null,
    biceps: null,
    triceps: null,
    core: null,
    quads: null,
    hamstrings: null,
    glutes: null,
    calves: null,
  };

  for (const exercise of EXERCISE_LIBRARY) {
    const best = getBestExerciseScoreFromSessions(exercise.id, sessions);
    if (!best) continue;
    const rank = evaluateStrengthRank(
      exercise,
      best.value,
      settings.bodyWeightKg,
      settings.sex
    );
    if (!rank) continue;

    exerciseRanks.push({
      exercise,
      rank,
      bestSetLabel: best.bestSetLabel,
      dateKey: best.dateKey,
    });

    for (const m of exercise.primaryMuscles) {
      const existing = muscleRanks[m];
      if (!existing || rank.overallPoints > existing.overallPoints) {
        muscleRanks[m] = rank;
      }
    }
  }

  exerciseRanks.sort((a, b) => b.rank.overallPoints - a.rank.overallPoints);

  const rankedMuscleValues = Object.values(muscleRanks).filter(
    (r): r is StrengthRankResult => Boolean(r)
  );

  let overallRank: StrengthRankResult | null = null;
  if (rankedMuscleValues.length > 0) {
    const avgPoints = Math.round(
      rankedMuscleValues.reduce((sum, r) => sum + r.overallPoints, 0) /
        rankedMuscleValues.length
    );
    const tierIdx = Math.min(9, Math.floor(avgPoints / 100));
    const tierKey = TIER_ORDER[tierIdx];
    const remainder = avgPoints % 100;
    const divIdx = tierIdx === 9 ? 0 : Math.min(2, Math.floor((remainder / 100) * 3));
    const division = tierIdx === 9 ? "" : DIVISIONS[divIdx];
    const divProgress =
      tierIdx === 9
        ? 100
        : Math.round(((remainder - (divIdx * 100) / 3) / (100 / 3)) * 100);
    const nextRankLabel =
      tierIdx === 9
        ? null
        : divIdx < 2
        ? `${TIER_META[tierKey].labelKo} ${DIVISIONS[divIdx + 1]}`
        : tierIdx + 1 === 9
        ? TIER_META.challenger.labelKo
        : `${TIER_META[TIER_ORDER[tierIdx + 1]].labelKo} III`;

    overallRank = {
      tier: tierKey,
      tierLabelKo: TIER_META[tierKey].labelKo,
      division,
      displayLabel: division
        ? `${TIER_META[tierKey].labelKo} ${division}`
        : TIER_META[tierKey].labelKo,
      scoreValue: avgPoints,
      scoreUnit: "kg",
      overallPoints: avgPoints,
      progressToNextPct: Math.max(0, Math.min(100, divProgress)),
      nextRankLabel,
      deltaToNextText: nextRankLabel ? `${rankedMuscleValues.length}/10 부위 랭크` : null,
    };
  }

  return {
    overallRank,
    rankedExerciseCount: exerciseRanks.length,
    rankedMuscleCount: rankedMuscleValues.length,
    exerciseRanks,
    muscleRanks,
  };
}

export function buildExerciseTrendSeries(
  exerciseId: string,
  sessions: WorkoutSessionLog[]
): ExerciseTrendPoint[] {
  const def = getExerciseById(exerciseId);
  if (!def) return [];

  const sorted = [...sessions].sort((a, b) =>
    a.finishedAt.localeCompare(b.finishedAt)
  );

  const points: ExerciseTrendPoint[] = [];

  for (const session of sorted) {
    const match = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (!match) continue;

    let bestValue = 0;
    let bestSetLabel = "";
    let volumeKg = 0;

    for (const set of match.sets) {
      if (!set.completed || set.type === "warmup") continue;
      volumeKg += calculateSetVolumeKg(def, set);
      const { value } = getSetPerformanceScore(def, set);
      if (value > bestValue) {
        bestValue = value;
        bestSetLabel = formatSetCompact(def, set);
      }
    }

    if (bestValue > 0) {
      points.push({
        dateKey: session.dateKey,
        sessionId: session.id,
        value: Math.round(bestValue * 10) / 10,
        volumeKg: Math.round(volumeKg),
        bestSetLabel,
      });
    }
  }

  return points;
}

export function inferBetterMeCategoriesForSession(
  exercises: LoggedExercise[]
): Array<"home" | "strength" | "cardio" | "stretch"> {
  const set = new Set<"home" | "strength" | "cardio" | "stretch">();
  for (const ex of exercises) {
    if (!ex.sets.some((s) => s.completed)) continue;
    const def = getExerciseById(ex.exerciseId);
    if (def) {
      set.add(def.bettermeCategory);
    }
  }
  if (set.size === 0) {
    set.add("home");
  }
  return Array.from(set);
}

export function buildCalendarNoteFromSession(session: WorkoutSessionLog): string {
  const summary = `${session.routineName} · ${session.completedWorkingSets}세트${
    session.totalVolumeKg > 0 ? ` (${session.totalVolumeKg.toLocaleString()}kg)` : ""
  }`;
  if (session.note && session.note.trim().length > 0) {
    return `${session.note.trim()}`.slice(0, 60);
  }
  return summary.slice(0, 60);
}
