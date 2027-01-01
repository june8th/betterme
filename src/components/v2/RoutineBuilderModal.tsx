"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ALL_MUSCLES,
  EQUIPMENT_META,
  EXERCISE_LIBRARY,
  getExerciseById,
  MUSCLE_META,
} from "@/lib/v2/exercise-library";
import type {
  DifficultyLevel,
  MuscleGroup,
  RoutineExerciseItem,
  WorkoutRoutine,
} from "@/lib/v2/training-types";

export interface RoutineBuilderModalProps {
  isOpen: boolean;
  initialRoutine?: WorkoutRoutine | null;
  onClose: () => void;
  onSave: (routine: WorkoutRoutine) => Promise<void> | void;
  onDelete?: (routineId: string) => Promise<void> | void;
}

export default function RoutineBuilderModal({
  isOpen,
  initialRoutine,
  onClose,
  onSave,
  onDelete,
}: RoutineBuilderModalProps) {
  const [name, setName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("초급");
  const [items, setItems] = useState<RoutineExerciseItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | "all">("all");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialRoutine) {
      setName(
        initialRoutine.isStarter
          ? `${initialRoutine.name} (내 버전)`
          : initialRoutine.name
      );
      setSubtitle(initialRoutine.subtitle);
      setDifficulty(initialRoutine.difficulty);
      setItems(initialRoutine.exercises.map((e) => ({ ...e })));
    } else {
      setName("");
      setSubtitle("");
      setDifficulty("초급");
      setItems([]);
    }
    setPickerOpen(false);
    setSearch("");
    setMuscleFilter("all");
    setErrorMsg(null);
    setSaving(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, initialRoutine]);

  const filteredLibrary = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (muscleFilter !== "all" && !ex.primaryMuscles.includes(muscleFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        ex.nameKo.toLowerCase().includes(q) ||
        ex.nameEn.toLowerCase().includes(q)
      );
    });
  }, [search, muscleFilter]);

  if (!isOpen) return null;

  const isEditingExistingCustom = Boolean(
    initialRoutine && !initialRoutine.isStarter
  );

  const handleAddExercise = (exerciseId: string) => {
    const def = getExerciseById(exerciseId);
    if (!def) return;
    setItems((prev) => [
      ...prev,
      {
        exerciseId: def.id,
        targetSets: def.defaultSets,
        repMin: def.repRange[0],
        repMax: def.repRange[1],
        restSec: def.defaultRestSec,
        ...(def.defaultWeightKg !== undefined
          ? { defaultWeightKg: def.defaultWeightKg }
          : {}),
      },
    ]);
    setPickerOpen(false);
    setErrorMsg(null);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleRemove = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateItem = (
    index: number,
    patch: Partial<RoutineExerciseItem>
  ) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg("루틴 이름을 입력해 주세요.");
      return;
    }
    if (items.length === 0) {
      setErrorMsg("최소 1개 이상의 운동 종목을 추가해 주세요.");
      return;
    }

    const hasDumbbell = items.some(
      (i) => getExerciseById(i.exerciseId)?.equipment === "dumbbell"
    );
    const hasBodyweight = items.some(
      (i) => getExerciseById(i.exerciseId)?.equipment !== "dumbbell"
    );
    const equipmentFocus: WorkoutRoutine["equipmentFocus"] =
      hasDumbbell && hasBodyweight
        ? "mixed"
        : hasDumbbell
        ? "dumbbell"
        : "bodyweight";

    const totalSets = items.reduce((sum, i) => sum + i.targetSets, 0);
    const estimatedMinutes = Math.max(8, Math.round(totalSets * 1.6));

    const routine: WorkoutRoutine = {
      id: isEditingExistingCustom
        ? initialRoutine!.id
        : `custom_${Date.now().toString(36)}`,
      name: trimmedName,
      subtitle: subtitle.trim() || `${items.length}개 종목 · 나만의 홈트 루틴`,
      tag: "내 루틴",
      estimatedMinutes,
      equipmentFocus,
      difficulty,
      isStarter: false,
      exercises: items,
      updatedAt: new Date().toISOString(),
    };

    setSaving(true);
    try {
      await onSave(routine);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 !mt-0 z-50 flex items-end justify-center bg-[#231F1B]/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="routine-builder-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[430px] flex-col rounded-t-[28px] border-t border-[#ECE5D8] bg-[#FAF7F2] shadow-[0_-14px_40px_rgba(35,31,27,0.24)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-5 pt-3 pb-3 border-b border-[#ECE5D8]">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D9D1C3]" />
          <div className="flex items-center justify-between">
            <h2
              id="routine-builder-title"
              className="text-[18px] font-extrabold text-[#2C2A27]"
            >
              {isEditingExistingCustom ? "루틴 수정" : "나만의 루틴 만들기"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EDE7DC] text-sm font-bold text-[#5C554B]"
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Routine Name & Subtitle */}
            <div className="space-y-3 rounded-[20px] border border-[#ECE5D8] bg-white p-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A453E]">
                  루틴 이름
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  maxLength={40}
                  placeholder="예: 퇴근 후 20분 덤벨 상체"
                  className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A453E]">
                  간단 설명 (선택)
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  maxLength={80}
                  placeholder="예: 주 3회 가볍게 땀내는 홈트"
                  className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                />
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#4A453E]">
                  난이도
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(["초급", "중급", "고급"] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setDifficulty(level)}
                      className={`rounded-xl py-2 text-xs font-bold border transition ${
                        difficulty === level
                          ? "border-[#6CA824] bg-[#EEF6E2] text-[#4E7E16]"
                          : "border-[#E6DFD2] bg-[#FAF7F2] text-[#6F685E]"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Selected Exercises List */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#2C2A27]">
                  포함된 운동 ({items.length}개)
                </h3>
                <button
                  type="button"
                  onClick={() => setPickerOpen((v) => !v)}
                  className="rounded-full bg-[#6CA824] px-3 py-1 text-xs font-bold text-white shadow-sm transition active:scale-95"
                >
                  {pickerOpen ? "목록 닫기" : "+ 종목 추가"}
                </button>
              </div>

              {/* Exercise Picker Drawer */}
              {pickerOpen && (
                <div className="mb-3 rounded-[20px] border border-[#C8E0A7] bg-white p-3 shadow-sm space-y-2.5">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="운동 이름 검색 (예: 스쿼트, 푸시업, 덤벨)"
                    className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C2A27] focus:border-[#6CA824] focus:outline-none"
                  />
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    <button
                      type="button"
                      onClick={() => setMuscleFilter("all")}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        muscleFilter === "all"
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
                        onClick={() => setMuscleFilter(m)}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          muscleFilter === m
                            ? "bg-[#6CA824] text-white"
                            : "bg-[#F1ECE2] text-[#5C554B]"
                        }`}
                      >
                        {MUSCLE_META[m].shortKo}
                      </button>
                    ))}
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-[#F1ECE2]">
                    {filteredLibrary.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleAddExercise(ex.id)}
                        className="flex w-full items-center justify-between py-2 text-left transition hover:bg-[#FAF7F2] px-1 rounded-lg"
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

              {items.length === 0 ? (
                <div className="rounded-[20px] border border-dashed border-[#D9D0C1] bg-white/70 p-6 text-center">
                  <p className="text-xs font-semibold text-[#7D756A]">
                    아직 추가된 운동이 없어요.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="mt-2 rounded-full bg-[#EEF6E2] px-3.5 py-1.5 text-xs font-bold text-[#4E7E16]"
                  >
                    + 첫 종목 추가하기
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {items.map((item, idx) => {
                    const def = getExerciseById(item.exerciseId);
                    if (!def) return null;
                    const unit = def.trackingType === "duration" ? "초" : "회";
                    return (
                      <div
                        key={`${item.exerciseId}_${idx}`}
                        className="rounded-2xl border border-[#ECE5D8] bg-white p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#2C2A27]">
                              {idx + 1}. {def.nameKo}
                            </p>
                            <p className="text-[10px] text-[#8C8479]">
                              {def.primaryMuscles
                                .map((m) => MUSCLE_META[m].shortKo)
                                .join(" · ")}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMove(idx, -1)}
                              disabled={idx === 0}
                              className="h-6 w-6 rounded-lg bg-[#F4EFE6] text-[11px] font-bold text-[#5C554B] disabled:opacity-35"
                              aria-label="위로 이동"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMove(idx, 1)}
                              disabled={idx === items.length - 1}
                              className="h-6 w-6 rounded-lg bg-[#F4EFE6] text-[11px] font-bold text-[#5C554B] disabled:opacity-35"
                              aria-label="아래로 이동"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemove(idx)}
                              className="h-6 w-6 rounded-lg bg-[#FDEEEB] text-[11px] font-bold text-[#B8412E]"
                              aria-label="삭제"
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        <div className="mt-2.5 grid grid-cols-3 gap-2">
                          <label className="block">
                            <span className="text-[10px] font-semibold text-[#8C8479]">
                              세트 수
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={item.targetSets}
                              onChange={(e) =>
                                handleUpdateItem(idx, {
                                  targetSets: Math.max(
                                    1,
                                    Math.min(10, Number(e.target.value) || 1)
                                  ),
                                })
                              }
                              className="mt-0.5 w-full rounded-lg border border-[#E6DFD2] bg-[#FAF7F2] px-2 py-1 text-center text-xs font-bold text-[#2C2A27]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-semibold text-[#8C8479]">
                              목표 ({unit})
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={300}
                              value={item.repMax}
                              onChange={(e) => {
                                const val = Math.max(
                                  1,
                                  Math.min(300, Number(e.target.value) || 1)
                                );
                                handleUpdateItem(idx, {
                                  repMin: Math.max(1, Math.min(item.repMin, val)),
                                  repMax: val,
                                });
                              }}
                              className="mt-0.5 w-full rounded-lg border border-[#E6DFD2] bg-[#FAF7F2] px-2 py-1 text-center text-xs font-bold text-[#2C2A27]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-semibold text-[#8C8479]">
                              휴식 (초)
                            </span>
                            <input
                              type="number"
                              min={15}
                              max={240}
                              step={15}
                              value={item.restSec}
                              onChange={(e) =>
                                handleUpdateItem(idx, {
                                  restSec: Math.max(
                                    15,
                                    Math.min(240, Number(e.target.value) || 60)
                                  ),
                                })
                              }
                              className="mt-0.5 w-full rounded-lg border border-[#E6DFD2] bg-[#FAF7F2] px-2 py-1 text-center text-xs font-bold text-[#2C2A27]"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-[#C94A38]">{errorMsg}</p>
            )}
          </div>

          <div className="shrink-0 border-t border-[#ECE5D8] bg-[#FAF7F2] px-5 pt-3 pb-[max(1.1rem,env(safe-area-inset-bottom,0px))] flex items-center gap-2">
            {isEditingExistingCustom && onDelete && (
              <button
                type="button"
                onClick={async () => {
                  await onDelete(initialRoutine!.id);
                  onClose();
                }}
                className="rounded-2xl border border-[#F0CFC7] bg-[#FFF4F1] px-4 py-3 text-xs font-bold text-[#B8412E]"
              >
                삭제
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-2xl bg-[#6CA824] py-3.5 text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(108,168,36,0.28)] transition hover:bg-[#5E941E] active:scale-[0.98] disabled:opacity-60"
            >
              {saving ? "저장 중..." : "루틴 저장하기 ✓"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
