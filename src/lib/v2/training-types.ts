export type MuscleGroup =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "core"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves";

export type EquipmentType = "bodyweight" | "dumbbell" | "mat";

export type TrackingType = "weight_reps" | "reps" | "duration";

export type DifficultyLevel = "초급" | "중급" | "고급";

export type MovementPattern =
  | "squat"
  | "hinge"
  | "push_up"
  | "floor_press"
  | "row"
  | "shoulder_press"
  | "lateral_raise"
  | "curl"
  | "tricep"
  | "lunge"
  | "bridge"
  | "plank"
  | "core_crunch"
  | "calf"
  | "cardio";

export type SetType = "normal" | "warmup" | "failure" | "drop";

export type UserSex = "male" | "female";

export type VolumeLevel = "beginner" | "intermediate" | "advanced";

export type StrengthTierKey =
  | "iron"
  | "bronze"
  | "silver"
  | "gold"
  | "platinum"
  | "emerald"
  | "diamond"
  | "master"
  | "grandmaster"
  | "challenger";

export interface ExerciseMistake {
  mistake: string;
  fix: string;
}

export interface ExerciseRankBenchmarks {
  /**
   * For "weight_reps": ratio of Est. 1RM (single dumbbell weight * 2 or total load in kg) / bodyWeightKg
   * for [iron, bronze, silver, gold, platinum, emerald, diamond, master, grandmaster, challenger].
   * For "reps": best reps in a single working set.
   * For "duration": best hold duration in seconds in a single working set.
   */
  male: readonly [number, number, number, number, number, number, number, number, number, number];
  female: readonly [number, number, number, number, number, number, number, number, number, number];
  /** Whether the user enters per-hand dumbbell weight (true) or total weight (false). */
  perHand?: boolean;
}

export interface ExerciseDefinition {
  id: string;
  nameKo: string;
  nameEn: string;
  equipment: EquipmentType;
  trackingType: TrackingType;
  difficulty: DifficultyLevel;
  movementLabel: string;
  motionPattern: MovementPattern;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  bettermeCategory: "home" | "strength" | "cardio" | "stretch";
  defaultSets: number;
  repRange: [number, number]; // reps for weight_reps/reps, seconds for duration
  defaultRestSec: number;
  weightStepKg: number; // 0 for bodyweight/duration, 1 or 2 for dumbbells
  defaultWeightKg?: number;
  summary: string;
  steps: string[];
  formCues: string[];
  commonMistakes: ExerciseMistake[];
  breathingCue: string;
  homeTip: string;
  rankBenchmarks: ExerciseRankBenchmarks;
}

export interface RoutineExerciseItem {
  exerciseId: string;
  targetSets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  defaultWeightKg?: number;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  subtitle: string;
  tag: string;
  estimatedMinutes: number;
  equipmentFocus: "bodyweight" | "dumbbell" | "mixed";
  difficulty: DifficultyLevel;
  isStarter?: boolean;
  exercises: RoutineExerciseItem[];
  updatedAt?: string;
}

export interface LoggedSet {
  id: string;
  type: SetType;
  weightKg?: number; // total weight or dumbbell weight per hand (matching ExerciseDefinition.rankBenchmarks.perHand)
  reps?: number;
  durationSec?: number;
  completed: boolean;
  isPR?: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  sets: LoggedSet[];
  note?: string;
}

export interface WorkoutSessionLog {
  id: string;
  dateKey: string; // "YYYY-MM-DD" local date
  startedAt: string; // ISO
  finishedAt: string; // ISO
  durationSec: number;
  routineId?: string;
  routineName: string;
  exercises: LoggedExercise[];
  totalVolumeKg: number;
  completedWorkingSets: number;
  prCount: number;
  note?: string;
  syncedToCalendar?: boolean;
}

export interface ActiveSessionDraft {
  id: string;
  startedAt: string;
  routineId?: string;
  routineName: string;
  exercises: LoggedExercise[];
  note: string;
}

export interface V2UserSettings {
  bodyWeightKg: number;
  sex: UserSex;
  volumeLevel: VolumeLevel;
  defaultRestSec: number;
  soundEnabled: boolean;
}

export interface V2UserTrainingData {
  nickname: string;
  updatedAt: string;
  settings: V2UserSettings;
  customRoutines: WorkoutRoutine[];
  sessions: WorkoutSessionLog[];
}

export interface StrengthRankResult {
  tier: StrengthTierKey;
  tierLabelKo: string;
  division: "III" | "II" | "I" | "";
  displayLabel: string;
  scoreValue: number; // Est 1RM kg, best reps, or best duration sec
  scoreUnit: "kg" | "회" | "초";
  overallPoints: number; // 0 .. 1000 continuous rank score
  progressToNextPct: number; // 0 .. 100
  nextRankLabel: string | null;
  deltaToNextText: string | null;
}

export interface OverloadSuggestion {
  kind: "weight" | "reps" | "duration";
  headline: string;
  detail: string;
  suggestedWeightKg?: number;
  suggestedReps?: number;
  suggestedDurationSec?: number;
}

export type VolumeZone = "untrained" | "starter" | "growth" | "high";

export interface MuscleVolumeSummary {
  muscle: MuscleGroup;
  sets: number;
  targetSets: number;
  zone: VolumeZone;
  zoneLabelKo: string;
  exerciseNames: string[];
}

export interface ExerciseTrendPoint {
  dateKey: string;
  sessionId: string;
  value: number; // Est 1RM kg, max reps, or max durationSec
  volumeKg: number;
  bestSetLabel: string;
}

export const DEFAULT_V2_SETTINGS: V2UserSettings = {
  bodyWeightKg: 65,
  sex: "male",
  volumeLevel: "intermediate",
  defaultRestSec: 75,
  soundEnabled: true,
};
