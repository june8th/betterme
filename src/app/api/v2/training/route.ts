import fs from "fs";
import path from "path";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_V2_SETTINGS,
  type LoggedExercise,
  type LoggedSet,
  type RoutineExerciseItem,
  type SetType,
  type UserSex,
  type V2UserSettings,
  type V2UserTrainingData,
  type VolumeLevel,
  type WorkoutRoutine,
  type WorkoutSessionLog,
} from "@/lib/v2/training-types";

export const dynamic = "force-dynamic";

interface ServerV2TrainingStore {
  version: 1;
  profiles: Record<string, V2UserTrainingData>;
  deletedSessionIds?: Record<string, Record<string, string>>;
  deletedRoutineIds?: Record<string, Record<string, string>>;
}

type GlobalWithV2Store = typeof globalThis & {
  __bettermeV2TrainingStore?: ServerV2TrainingStore;
  __bettermeV2ReadOnlyFallback?: boolean;
  __bettermeV2WriteQueue?: Promise<unknown>;
};

const globalStoreHolder = globalThis as GlobalWithV2Store;

const DEFAULT_PRIMARY_DATA_FILE = path.join(
  process.cwd(),
  "data",
  "v2-training.json"
);
const TMP_DATA_FILE = "/tmp/betterme-v2-training.json";
const BLOB_STORE_PATHNAME = "betterme/v2-training-store-v1.json";

function shouldUseVercelBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function normalizeNicknameKey(nickname: string): string {
  return nickname.trim().toLowerCase();
}

function sanitizeNickname(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().slice(0, 24).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeSetType(raw: unknown): SetType {
  if (raw === "warmup" || raw === "failure" || raw === "drop") {
    return raw;
  }
  return "normal";
}

function sanitizeSettings(raw: unknown): V2UserSettings {
  const obj = raw && typeof raw === "object" ? (raw as Partial<V2UserSettings>) : {};
  const bw =
    typeof obj.bodyWeightKg === "number" &&
    Number.isFinite(obj.bodyWeightKg) &&
    obj.bodyWeightKg >= 30 &&
    obj.bodyWeightKg <= 200
      ? Math.round(obj.bodyWeightKg * 10) / 10
      : DEFAULT_V2_SETTINGS.bodyWeightKg;
  const sex: UserSex = obj.sex === "female" ? "female" : "male";
  const volumeLevel: VolumeLevel =
    obj.volumeLevel === "beginner" || obj.volumeLevel === "advanced"
      ? obj.volumeLevel
      : "intermediate";
  const defaultRestSec =
    typeof obj.defaultRestSec === "number" &&
    Number.isFinite(obj.defaultRestSec) &&
    obj.defaultRestSec >= 15 &&
    obj.defaultRestSec <= 300
      ? Math.round(obj.defaultRestSec)
      : DEFAULT_V2_SETTINGS.defaultRestSec;
  const soundEnabled =
    typeof obj.soundEnabled === "boolean"
      ? obj.soundEnabled
      : DEFAULT_V2_SETTINGS.soundEnabled;

  return {
    bodyWeightKg: bw,
    sex,
    volumeLevel,
    defaultRestSec,
    soundEnabled,
  };
}

function sanitizeLoggedSet(raw: unknown, idx: number): LoggedSet | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<LoggedSet>;
  const id =
    typeof obj.id === "string" && obj.id.trim().length > 0
      ? obj.id.trim().slice(0, 64)
      : `set_${idx + 1}`;
  const weightKg =
    typeof obj.weightKg === "number" && Number.isFinite(obj.weightKg) && obj.weightKg >= 0
      ? Math.min(500, Math.round(obj.weightKg * 10) / 10)
      : undefined;
  const reps =
    typeof obj.reps === "number" && Number.isFinite(obj.reps) && obj.reps >= 0
      ? Math.min(500, Math.round(obj.reps))
      : undefined;
  const durationSec =
    typeof obj.durationSec === "number" &&
    Number.isFinite(obj.durationSec) &&
    obj.durationSec >= 0
      ? Math.min(7200, Math.round(obj.durationSec))
      : undefined;

  return {
    id,
    type: sanitizeSetType(obj.type),
    ...(weightKg !== undefined ? { weightKg } : {}),
    ...(reps !== undefined ? { reps } : {}),
    ...(durationSec !== undefined ? { durationSec } : {}),
    completed: Boolean(obj.completed),
    ...(obj.isPR ? { isPR: true } : {}),
  };
}

function sanitizeLoggedExercise(raw: unknown): LoggedExercise | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<LoggedExercise>;
  const exerciseId =
    typeof obj.exerciseId === "string" ? obj.exerciseId.trim().slice(0, 64) : "";
  if (!exerciseId) return null;

  const sets = Array.isArray(obj.sets)
    ? obj.sets
        .slice(0, 30)
        .map((s, idx) => sanitizeLoggedSet(s, idx))
        .filter((s): s is LoggedSet => Boolean(s))
    : [];

  const note =
    typeof obj.note === "string" && obj.note.trim().length > 0
      ? obj.note.trim().slice(0, 120)
      : undefined;

  return {
    exerciseId,
    sets,
    ...(note ? { note } : {}),
  };
}

function sanitizeSessionLog(raw: unknown): WorkoutSessionLog | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<WorkoutSessionLog>;
  const id = typeof obj.id === "string" ? obj.id.trim().slice(0, 80) : "";
  const dateKey =
    typeof obj.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey.trim())
      ? obj.dateKey.trim()
      : "";
  if (!id || !dateKey) return null;

  const nowIso = new Date().toISOString();
  const startedAt =
    typeof obj.startedAt === "string" && obj.startedAt.trim().length > 0
      ? obj.startedAt.trim()
      : nowIso;
  const finishedAt =
    typeof obj.finishedAt === "string" && obj.finishedAt.trim().length > 0
      ? obj.finishedAt.trim()
      : nowIso;
  const durationSec =
    typeof obj.durationSec === "number" &&
    Number.isFinite(obj.durationSec) &&
    obj.durationSec >= 0
      ? Math.min(28800, Math.round(obj.durationSec))
      : 0;
  const routineName =
    typeof obj.routineName === "string" && obj.routineName.trim().length > 0
      ? obj.routineName.trim().slice(0, 60)
      : "홈트 운동 세션";
  const routineId =
    typeof obj.routineId === "string" && obj.routineId.trim().length > 0
      ? obj.routineId.trim().slice(0, 64)
      : undefined;

  const exercises = Array.isArray(obj.exercises)
    ? obj.exercises
        .slice(0, 40)
        .map((e) => sanitizeLoggedExercise(e))
        .filter((e): e is LoggedExercise => Boolean(e))
    : [];

  const totalVolumeKg =
    typeof obj.totalVolumeKg === "number" &&
    Number.isFinite(obj.totalVolumeKg) &&
    obj.totalVolumeKg >= 0
      ? Math.round(obj.totalVolumeKg)
      : 0;
  const completedWorkingSets =
    typeof obj.completedWorkingSets === "number" &&
    Number.isFinite(obj.completedWorkingSets) &&
    obj.completedWorkingSets >= 0
      ? Math.round(obj.completedWorkingSets)
      : 0;
  const prCount =
    typeof obj.prCount === "number" && Number.isFinite(obj.prCount) && obj.prCount >= 0
      ? Math.round(obj.prCount)
      : 0;
  const note =
    typeof obj.note === "string" && obj.note.trim().length > 0
      ? obj.note.trim().slice(0, 120)
      : undefined;

  return {
    id,
    dateKey,
    startedAt,
    finishedAt,
    durationSec,
    ...(routineId ? { routineId } : {}),
    routineName,
    exercises,
    totalVolumeKg,
    completedWorkingSets,
    prCount,
    ...(note ? { note } : {}),
    syncedToCalendar: Boolean(obj.syncedToCalendar),
  };
}

function sanitizeRoutineItem(raw: unknown): RoutineExerciseItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<RoutineExerciseItem>;
  const exerciseId =
    typeof obj.exerciseId === "string" ? obj.exerciseId.trim().slice(0, 64) : "";
  if (!exerciseId) return null;

  const targetSets =
    typeof obj.targetSets === "number" && Number.isFinite(obj.targetSets)
      ? Math.max(1, Math.min(12, Math.round(obj.targetSets)))
      : 3;
  const repMin =
    typeof obj.repMin === "number" && Number.isFinite(obj.repMin)
      ? Math.max(1, Math.min(600, Math.round(obj.repMin)))
      : 8;
  const repMax =
    typeof obj.repMax === "number" && Number.isFinite(obj.repMax)
      ? Math.max(repMin, Math.min(600, Math.round(obj.repMax)))
      : Math.max(repMin, 12);
  const restSec =
    typeof obj.restSec === "number" && Number.isFinite(obj.restSec)
      ? Math.max(15, Math.min(300, Math.round(obj.restSec)))
      : 60;
  const defaultWeightKg =
    typeof obj.defaultWeightKg === "number" &&
    Number.isFinite(obj.defaultWeightKg) &&
    obj.defaultWeightKg >= 0
      ? Math.min(500, Math.round(obj.defaultWeightKg * 10) / 10)
      : undefined;

  return {
    exerciseId,
    targetSets,
    repMin,
    repMax,
    restSec,
    ...(defaultWeightKg !== undefined ? { defaultWeightKg } : {}),
  };
}

function sanitizeRoutine(raw: unknown): WorkoutRoutine | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<WorkoutRoutine>;
  const id = typeof obj.id === "string" ? obj.id.trim().slice(0, 80) : "";
  const name = typeof obj.name === "string" ? obj.name.trim().slice(0, 48) : "";
  if (!id || !name) return null;

  const exercises = Array.isArray(obj.exercises)
    ? obj.exercises
        .slice(0, 25)
        .map((e) => sanitizeRoutineItem(e))
        .filter((e): e is RoutineExerciseItem => Boolean(e))
    : [];
  if (exercises.length === 0) return null;

  const difficulty =
    obj.difficulty === "중급" || obj.difficulty === "고급" ? obj.difficulty : "초급";
  const equipmentFocus =
    obj.equipmentFocus === "dumbbell" || obj.equipmentFocus === "mixed"
      ? obj.equipmentFocus
      : "bodyweight";

  return {
    id,
    name,
    subtitle:
      typeof obj.subtitle === "string" && obj.subtitle.trim().length > 0
        ? obj.subtitle.trim().slice(0, 100)
        : "나만의 맞춤 홈트 루틴",
    tag:
      typeof obj.tag === "string" && obj.tag.trim().length > 0
        ? obj.tag.trim().slice(0, 20)
        : "내 루틴",
    estimatedMinutes:
      typeof obj.estimatedMinutes === "number" && Number.isFinite(obj.estimatedMinutes)
        ? Math.max(5, Math.min(180, Math.round(obj.estimatedMinutes)))
        : Math.max(10, exercises.length * 4),
    equipmentFocus,
    difficulty,
    isStarter: false,
    exercises,
    updatedAt:
      typeof obj.updatedAt === "string" && obj.updatedAt.trim().length > 0
        ? obj.updatedAt.trim()
        : new Date().toISOString(),
  };
}

function createEmptyUserTrainingData(nickname: string): V2UserTrainingData {
  return {
    nickname,
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_V2_SETTINGS },
    customRoutines: [],
    sessions: [],
  };
}

function sanitizeUserTrainingData(
  raw: unknown,
  fallbackNickname: string
): V2UserTrainingData {
  if (!raw || typeof raw !== "object") {
    return createEmptyUserTrainingData(fallbackNickname);
  }
  const obj = raw as Partial<V2UserTrainingData>;
  const nickname = sanitizeNickname(obj.nickname) ?? fallbackNickname;
  const sessions = Array.isArray(obj.sessions)
    ? obj.sessions
        .slice(0, 500)
        .map((s) => sanitizeSessionLog(s))
        .filter((s): s is WorkoutSessionLog => Boolean(s))
        .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
    : [];
  const customRoutines = Array.isArray(obj.customRoutines)
    ? obj.customRoutines
        .slice(0, 50)
        .map((r) => sanitizeRoutine(r))
        .filter((r): r is WorkoutRoutine => Boolean(r))
    : [];

  return {
    nickname,
    updatedAt:
      typeof obj.updatedAt === "string" && obj.updatedAt.trim().length > 0
        ? obj.updatedAt.trim()
        : new Date().toISOString(),
    settings: sanitizeSettings(obj.settings),
    customRoutines,
    sessions,
  };
}

function parseStoreJson(raw: string): ServerV2TrainingStore | null {
  try {
    const parsed = JSON.parse(raw) as Partial<ServerV2TrainingStore>;
    if (!parsed || typeof parsed !== "object") return null;
    const profiles: Record<string, V2UserTrainingData> = {};
    if (parsed.profiles && typeof parsed.profiles === "object") {
      for (const [key, val] of Object.entries(parsed.profiles)) {
        const cleanKey = normalizeNicknameKey(key);
        if (!cleanKey) continue;
        profiles[cleanKey] = sanitizeUserTrainingData(val, key);
      }
    }
    return {
      version: 1,
      profiles,
      deletedSessionIds:
        parsed.deletedSessionIds && typeof parsed.deletedSessionIds === "object"
          ? parsed.deletedSessionIds
          : {},
      deletedRoutineIds:
        parsed.deletedRoutineIds && typeof parsed.deletedRoutineIds === "object"
          ? parsed.deletedRoutineIds
          : {},
    };
  } catch {
    return null;
  }
}

function createEmptyStore(): ServerV2TrainingStore {
  return {
    version: 1,
    profiles: {},
    deletedSessionIds: {},
    deletedRoutineIds: {},
  };
}

async function readStoreWithMeta(): Promise<{
  store: ServerV2TrainingStore;
  etag?: string;
}> {
  if (shouldUseVercelBlob()) {
    try {
      const blobResult = await get(BLOB_STORE_PATHNAME, {
        access: "private",
        useCache: false,
      });
      if (blobResult && blobResult.statusCode === 200 && blobResult.stream) {
        const raw = await new Response(blobResult.stream).text();
        const parsed = parseStoreJson(raw);
        if (parsed) {
          globalStoreHolder.__bettermeV2TrainingStore = parsed;
          return { store: parsed, etag: blobResult.blob.etag };
        }
      }
    } catch {
      if (globalStoreHolder.__bettermeV2TrainingStore) {
        return { store: globalStoreHolder.__bettermeV2TrainingStore };
      }
    }

    try {
      if (fs.existsSync(TMP_DATA_FILE)) {
        const parsed = parseStoreJson(fs.readFileSync(TMP_DATA_FILE, "utf8"));
        if (parsed) {
          globalStoreHolder.__bettermeV2TrainingStore = parsed;
          return { store: parsed };
        }
      }
    } catch {
      // ignore
    }

    return {
      store: globalStoreHolder.__bettermeV2TrainingStore ?? createEmptyStore(),
    };
  }

  if (!globalStoreHolder.__bettermeV2ReadOnlyFallback) {
    try {
      if (fs.existsSync(DEFAULT_PRIMARY_DATA_FILE)) {
        const parsed = parseStoreJson(
          fs.readFileSync(DEFAULT_PRIMARY_DATA_FILE, "utf8")
        );
        if (parsed) {
          globalStoreHolder.__bettermeV2TrainingStore = parsed;
          return { store: parsed };
        }
      }
    } catch {
      // ignore
    }
  }

  try {
    if (fs.existsSync(TMP_DATA_FILE)) {
      const parsed = parseStoreJson(fs.readFileSync(TMP_DATA_FILE, "utf8"));
      if (parsed) {
        globalStoreHolder.__bettermeV2TrainingStore = parsed;
        return { store: parsed };
      }
    }
  } catch {
    // ignore
  }

  return {
    store: globalStoreHolder.__bettermeV2TrainingStore ?? createEmptyStore(),
  };
}

async function writeStore(store: ServerV2TrainingStore): Promise<void> {
  globalStoreHolder.__bettermeV2TrainingStore = store;
  const serialized = JSON.stringify(store, null, 2);

  if (shouldUseVercelBlob()) {
    try {
      await put(BLOB_STORE_PATHNAME, serialized, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
      });
      return;
    } catch {
      // fallback to /tmp
    }
  }

  if (!globalStoreHolder.__bettermeV2ReadOnlyFallback) {
    try {
      fs.mkdirSync(path.dirname(DEFAULT_PRIMARY_DATA_FILE), { recursive: true });
      fs.writeFileSync(DEFAULT_PRIMARY_DATA_FILE, serialized, "utf8");
      return;
    } catch {
      globalStoreHolder.__bettermeV2ReadOnlyFallback = true;
    }
  }

  try {
    fs.writeFileSync(TMP_DATA_FILE, serialized, "utf8");
  } catch {
    // keep in memory
  }
}

function isPreconditionFailed(err: unknown): boolean {
  if (err instanceof BlobPreconditionFailedError) return true;
  return (
    Boolean(err) &&
    typeof err === "object" &&
    (err as { name?: string }).name === "BlobPreconditionFailedError"
  );
}

async function mutateStore<T>(
  mutator: (store: ServerV2TrainingStore) => T
): Promise<{ store: ServerV2TrainingStore; result: T }> {
  const prev = globalStoreHolder.__bettermeV2WriteQueue ?? Promise.resolve();
  const runTask = async (): Promise<{ store: ServerV2TrainingStore; result: T }> => {
    if (shouldUseVercelBlob()) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const { store, etag } = await readStoreWithMeta();
        const draft = JSON.parse(JSON.stringify(store)) as ServerV2TrainingStore;
        const result = mutator(draft);
        const serialized = JSON.stringify(draft, null, 2);
        try {
          await put(BLOB_STORE_PATHNAME, serialized, {
            access: "private",
            addRandomSuffix: false,
            allowOverwrite: true,
            contentType: "application/json",
            ...(etag ? { ifMatch: etag } : {}),
          });
          globalStoreHolder.__bettermeV2TrainingStore = draft;
          return { store: draft, result };
        } catch (err) {
          if (isPreconditionFailed(err) && attempt < 4) {
            await new Promise((r) => setTimeout(r, 30 * (attempt + 1)));
            continue;
          }
          if (!isPreconditionFailed(err)) {
            await writeStore(draft);
            return { store: draft, result };
          }
        }
      }
    }

    const { store } = await readStoreWithMeta();
    const draft = JSON.parse(JSON.stringify(store)) as ServerV2TrainingStore;
    const result = mutator(draft);
    await writeStore(draft);
    return { store: draft, result };
  };

  const chained = prev.then(runTask, runTask);
  globalStoreHolder.__bettermeV2WriteQueue = chained.catch(() => undefined);
  return chained;
}

function mergeUserData(
  serverData: V2UserTrainingData,
  clientData: V2UserTrainingData,
  deletedSessionMap: Record<string, string>,
  deletedRoutineMap: Record<string, string>
): V2UserTrainingData {
  // Merge sessions by id, respecting tombstones
  const sessionMap = new Map<string, WorkoutSessionLog>();
  for (const s of serverData.sessions) {
    if (!deletedSessionMap[s.id]) {
      sessionMap.set(s.id, s);
    }
  }
  for (const s of clientData.sessions) {
    if (deletedSessionMap[s.id]) continue;
    const existing = sessionMap.get(s.id);
    if (!existing || s.finishedAt >= existing.finishedAt) {
      sessionMap.set(s.id, s);
    }
  }

  // Merge custom routines by id, respecting tombstones
  const routineMap = new Map<string, WorkoutRoutine>();
  for (const r of serverData.customRoutines) {
    if (!deletedRoutineMap[r.id]) {
      routineMap.set(r.id, r);
    }
  }
  for (const r of clientData.customRoutines) {
    if (deletedRoutineMap[r.id]) continue;
    const existing = routineMap.get(r.id);
    if (!existing || (r.updatedAt ?? "") >= (existing.updatedAt ?? "")) {
      routineMap.set(r.id, r);
    }
  }

  const useClientSettings = clientData.updatedAt >= serverData.updatedAt;

  return {
    nickname: clientData.nickname || serverData.nickname,
    updatedAt:
      clientData.updatedAt >= serverData.updatedAt
        ? clientData.updatedAt
        : serverData.updatedAt,
    settings: useClientSettings ? clientData.settings : serverData.settings,
    customRoutines: Array.from(routineMap.values()),
    sessions: Array.from(sessionMap.values()).sort((a, b) =>
      b.finishedAt.localeCompare(a.finishedAt)
    ),
  };
}

export async function GET(request: NextRequest) {
  try {
    const rawNickname = request.nextUrl.searchParams.get("nickname");
    const nickname = sanitizeNickname(rawNickname);
    if (!nickname) {
      return NextResponse.json(
        { ok: false, error: "닉네임이 필요합니다." },
        { status: 400 }
      );
    }
    const key = normalizeNicknameKey(nickname);
    const { store } = await readStoreWithMeta();
    const data = store.profiles[key] ?? createEmptyUserTrainingData(nickname);

    return NextResponse.json({
      ok: true,
      data,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "v2 운동 데이터를 불러오지 못했습니다." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";
    const nickname = sanitizeNickname(body.nickname);
    if (!nickname) {
      return NextResponse.json(
        { ok: false, error: "닉네임이 필요합니다." },
        { status: 400 }
      );
    }

    const key = normalizeNicknameKey(nickname);
    const nowIso = new Date().toISOString();

    const { result } = await mutateStore((store) => {
      if (!store.deletedSessionIds) store.deletedSessionIds = {};
      if (!store.deletedRoutineIds) store.deletedRoutineIds = {};
      if (!store.deletedSessionIds[key]) store.deletedSessionIds[key] = {};
      if (!store.deletedRoutineIds[key]) store.deletedRoutineIds[key] = {};

      const existing = store.profiles[key] ?? createEmptyUserTrainingData(nickname);
      existing.nickname = nickname;

      if (action === "save_session") {
        const cleanSession = sanitizeSessionLog(body.session);
        if (cleanSession) {
          delete store.deletedSessionIds[key][cleanSession.id];
          const filtered = existing.sessions.filter((s) => s.id !== cleanSession.id);
          existing.sessions = [cleanSession, ...filtered].sort((a, b) =>
            b.finishedAt.localeCompare(a.finishedAt)
          );
          existing.updatedAt = nowIso;
        }
      } else if (action === "delete_session") {
        const sessionId =
          typeof body.sessionId === "string" ? body.sessionId.trim() : "";
        if (sessionId) {
          existing.sessions = existing.sessions.filter((s) => s.id !== sessionId);
          store.deletedSessionIds[key][sessionId] = nowIso;
          existing.updatedAt = nowIso;
        }
      } else if (action === "save_routine") {
        const cleanRoutine = sanitizeRoutine(body.routine);
        if (cleanRoutine) {
          delete store.deletedRoutineIds[key][cleanRoutine.id];
          const filtered = existing.customRoutines.filter(
            (r) => r.id !== cleanRoutine.id
          );
          existing.customRoutines = [cleanRoutine, ...filtered];
          existing.updatedAt = nowIso;
        }
      } else if (action === "delete_routine") {
        const routineId =
          typeof body.routineId === "string" ? body.routineId.trim() : "";
        if (routineId) {
          existing.customRoutines = existing.customRoutines.filter(
            (r) => r.id !== routineId
          );
          store.deletedRoutineIds[key][routineId] = nowIso;
          existing.updatedAt = nowIso;
        }
      } else if (action === "update_settings") {
        existing.settings = sanitizeSettings(body.settings);
        existing.updatedAt = nowIso;
      } else if (action === "sync_profile") {
        const incoming = sanitizeUserTrainingData(body.data, nickname);
        const merged = mergeUserData(
          existing,
          incoming,
          store.deletedSessionIds[key],
          store.deletedRoutineIds[key]
        );
        store.profiles[key] = merged;
        return merged;
      }

      store.profiles[key] = existing;
      return existing;
    });

    return NextResponse.json({
      ok: true,
      data: result,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "v2 운동 데이터를 저장하지 못했습니다." },
      { status: 500 }
    );
  }
}
