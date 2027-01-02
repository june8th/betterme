"use client";

import React, { useEffect, useState } from "react";
import { EQUIPMENT_META, MUSCLE_META } from "@/lib/v2/exercise-library";
import {
  evaluateStrengthRank,
  getBestExerciseScoreFromSessions,
} from "@/lib/v2/training-analytics";
import type {
  ExerciseDefinition,
  V2UserSettings,
  WorkoutSessionLog,
} from "@/lib/v2/training-types";
import ExercisePoseSvg from "@/components/v2/ExercisePoseSvg";
import MuscleBodyMapSvg from "@/components/v2/MuscleBodyMapSvg";
import TierBadge from "@/components/v2/TierBadge";

export interface ExerciseGuideModalProps {
  exercise: ExerciseDefinition | null;
  sessions: WorkoutSessionLog[];
  settings: V2UserSettings;
  onClose: () => void;
  onStartWithExercise?: (exercise: ExerciseDefinition) => void;
  actionLabel?: string;
}

export default function ExerciseGuideModal({
  exercise,
  sessions,
  settings,
  onClose,
  onStartWithExercise,
  actionLabel = "이 종목 바로 기록하기",
}: ExerciseGuideModalProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<0.5 | 1>(1);
  const [progressPct, setProgressPct] = useState(0);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    if (!exercise) return;
    setIsPlaying(true);
    setPlaybackRate(1);
    setProgressPct(0);
    setVideoError(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [exercise, onClose]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = playbackRate;
  }, [playbackRate, exercise]);

  if (!exercise) return null;

  const videoSrc = `/v2/videos/${exercise.id}.mp4?v=10`;
  const posterSrc = `/v2/posters/${exercise.id}.jpg?v=10`;

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play().catch(() => undefined);
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const equipMeta = EQUIPMENT_META[exercise.equipment];
  const best = getBestExerciseScoreFromSessions(exercise.id, sessions);
  const rank = best
    ? evaluateStrengthRank(exercise, best.value, settings.bodyWeightKg, settings.sex)
    : null;

  const repRangeLabel =
    exercise.trackingType === "duration"
      ? `${exercise.repRange[0]}~${exercise.repRange[1]}초`
      : `${exercise.repRange[0]}~${exercise.repRange[1]}회`;

  return (
    <div
      className="fixed inset-0 !mt-0 z-50 flex items-end justify-center bg-[#231F1B]/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-guide-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[430px] flex-col rounded-t-[28px] border-t border-[#ECE5D8] bg-[#FAF7F2] shadow-[0_-14px_40px_rgba(35,31,27,0.24)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Bar & Sticky Top Header */}
        <div className="shrink-0 px-5 pt-3 pb-3 border-b border-[#ECE5D8]/90">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D9D1C3]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#EEF6E2] px-2 py-0.5 text-[10px] font-bold text-[#4E7E16]">
                  {equipMeta.emoji} {equipMeta.labelKo}
                </span>
                <span className="rounded-full bg-[#F1ECE2] px-2 py-0.5 text-[10px] font-bold text-[#5C554B]">
                  {exercise.difficulty}
                </span>
                <span className="rounded-full bg-[#F1ECE2] px-2 py-0.5 text-[10px] font-semibold text-[#6F685E]">
                  {exercise.movementLabel}
                </span>
              </div>
              <h2
                id="exercise-guide-title"
                className="text-[19px] font-extrabold tracking-tight text-[#2C2A27]"
              >
                {exercise.nameKo}
              </h2>
              <p className="text-xs font-medium text-[#8C8479]">
                {exercise.nameEn}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="가이드 닫기"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EDE7DC] text-sm font-bold text-[#5C554B] transition active:scale-95"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Real-Person Looping Video Guide */}
          <div className="overflow-hidden rounded-[22px] border border-[#E6DFD2] bg-white shadow-sm">
            <div className="relative aspect-[4/3] w-full bg-[#E8E2D7] overflow-hidden">
              {!videoError ? (
                <>
                  <video
                    ref={videoRef}
                    key={exercise.id}
                    src={videoSrc}
                    poster={posterSrc}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="auto"
                    onClick={togglePlay}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onTimeUpdate={(e) => {
                      const vid = e.currentTarget;
                      if (vid.duration > 0) {
                        setProgressPct(
                          Math.min(100, (vid.currentTime / vid.duration) * 100)
                        );
                      }
                    }}
                    onError={() => setVideoError(true)}
                    className="h-full w-full object-cover cursor-pointer"
                  />

                  {/* Subtle Top Badge */}
                  <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#231F1B]/75 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-sm shadow-sm">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isPlaying ? "bg-[#8BC83F] animate-pulse" : "bg-white/60"
                      }`}
                    />
                    <span>
                      {playbackRate === 0.5 ? "슬로우 자세 보기 (0.5×)" : "실전 동작 가이드"}
                    </span>
                  </div>

                  {/* Playback Controls Pill */}
                  <div className="absolute bottom-3 right-2.5 flex items-center gap-1 rounded-full bg-[#231F1B]/75 p-1 text-white backdrop-blur-sm shadow-md">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? "일시정지" : "재생"}
                      className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold transition hover:bg-white/25 active:scale-95"
                    >
                      {isPlaying ? (
                        <>
                          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 fill-current" aria-hidden="true">
                            <rect x="2" y="1.5" width="3" height="9" rx="0.8" />
                            <rect x="7" y="1.5" width="3" height="9" rx="0.8" />
                          </svg>
                          <span>정지</span>
                        </>
                      ) : (
                        <>
                          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 fill-current" aria-hidden="true">
                            <path d="M2.5 1.8L10 6L2.5 10.2V1.8Z" />
                          </svg>
                          <span>재생</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPlaybackRate((prev) => (prev === 1 ? 0.5 : 1))
                      }
                      aria-label="재생 속도 전환"
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition active:scale-95 ${
                        playbackRate === 0.5
                          ? "bg-[#6CA824] text-white"
                          : "bg-white/15 text-white hover:bg-white/25"
                      }`}
                    >
                      {playbackRate === 0.5 ? "0.5× 느리게" : "1× 속도"}
                    </button>
                  </div>

                  {/* Bottom Loop Progress Hairline */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-black/15">
                    <div
                      className="h-full bg-[#6CA824] transition-[width] duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </>
              ) : (
                <ExercisePoseSvg
                  pattern={exercise.motionPattern}
                  phase="peak"
                  hasDumbbell={exercise.equipment === "dumbbell"}
                  className="h-full w-full"
                />
              )}
            </div>
            <div className="p-3.5">
              <p className="text-xs leading-relaxed text-[#4A453E]">
                {exercise.summary}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[#FAF7F2] px-2.5 py-2 text-center border border-[#EFE9DD]">
                  <p className="text-[10px] font-semibold text-[#8C8479]">권장 세트</p>
                  <p className="text-xs font-extrabold text-[#2C2A27]">
                    {exercise.defaultSets}세트
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] px-2.5 py-2 text-center border border-[#EFE9DD]">
                  <p className="text-[10px] font-semibold text-[#8C8479]">목표 범위</p>
                  <p className="text-xs font-extrabold text-[#2C2A27]">
                    {repRangeLabel}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] px-2.5 py-2 text-center border border-[#EFE9DD]">
                  <p className="text-[10px] font-semibold text-[#8C8479]">휴식 시간</p>
                  <p className="text-xs font-extrabold text-[#2C2A27]">
                    {exercise.defaultRestSec}초
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Personal Rank & Best PR (if recorded) */}
          {rank && best && (
            <div className="rounded-[20px] border border-[#D4E6BC] bg-[#F3F9EA] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-[#4E7E16]">
                    나의 최고 기록 · 근력 티어
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#293B14]">
                    {best.bestSetLabel}
                    {exercise.trackingType === "weight_reps" && (
                      <span className="ml-1.5 text-xs font-bold text-[#527A22]">
                        (추정 1RM {rank.scoreValue}kg)
                      </span>
                    )}
                  </p>
                </div>
                <TierBadge tier={rank.tier} label={rank.displayLabel} size="md" />
              </div>
              {rank.nextRankLabel && (
                <div className="mt-2.5">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#526936]">
                    <span>다음 티어: {rank.nextRankLabel}</span>
                    <span>{rank.deltaToNextText}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className="h-full rounded-full bg-[#6CA824]"
                      style={{ width: `${Math.max(6, rank.progressToNextPct)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Target Muscle Map */}
          <div className="rounded-[22px] border border-[#ECE5D8] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#2C2A27]">
                자극 근육 부위
              </h3>
              <div className="flex items-center gap-2.5 text-[10px] font-semibold text-[#6F685E]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#6CA824]" />
                  주동근
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#BEDB95]" />
                  보조근
                </span>
              </div>
            </div>
            <MuscleBodyMapSvg
              mode="exercise"
              primaryMuscles={exercise.primaryMuscles}
              secondaryMuscles={exercise.secondaryMuscles}
              compact
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {exercise.primaryMuscles.map((m) => (
                <span
                  key={m}
                  className="rounded-full bg-[#EEF6E2] px-2.5 py-1 text-[11px] font-bold text-[#4E7E16]"
                >
                  주동 · {MUSCLE_META[m].labelKo}
                </span>
              ))}
              {exercise.secondaryMuscles.map((m) => (
                <span
                  key={m}
                  className="rounded-full bg-[#F4F0E8] px-2.5 py-1 text-[11px] font-semibold text-[#6A6359]"
                >
                  보조 · {MUSCLE_META[m].labelKo}
                </span>
              ))}
            </div>
          </div>

          {/* Step-by-step Execution */}
          <div className="rounded-[22px] border border-[#ECE5D8] bg-white p-4">
            <h3 className="mb-2.5 text-xs font-extrabold text-[#2C2A27]">
              동작 순서 (Step-by-Step)
            </h3>
            <ol className="space-y-2.5">
              {exercise.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#3F3A34]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6CA824] text-[10px] font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Form Cues */}
          <div className="rounded-[22px] border border-[#ECE5D8] bg-white p-4">
            <h3 className="mb-2 text-xs font-extrabold text-[#2C2A27]">
              핵심 자세 포인트 ✓
            </h3>
            <ul className="space-y-2">
              {exercise.formCues.map((cue, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs leading-relaxed text-[#4A453E]"
                >
                  <span className="mt-0.5 font-extrabold text-[#6CA824]">•</span>
                  <span>{cue}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Common Mistakes */}
          <div className="rounded-[22px] border border-[#F0DDD6] bg-[#FFF8F6] p-4">
            <h3 className="mb-2.5 text-xs font-extrabold text-[#9F3D2B]">
              흔한 실수 & 교정 팁
            </h3>
            <div className="space-y-2.5">
              {exercise.commonMistakes.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white/90 p-3 border border-[#F4E3DC]"
                >
                  <p className="text-xs font-bold text-[#9F3D2B]">
                    ✕ {item.mistake}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#4A453E]">
                    → {item.fix}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Breathing & Home Tip */}
          <div className="rounded-[22px] border border-[#ECE5D8] bg-white p-4 space-y-2.5">
            <div>
              <p className="text-[11px] font-bold text-[#6CA824]">호흡법</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#4A453E]">
                {exercise.breathingCue}
              </p>
            </div>
            <div className="border-t border-[#F1ECE2] pt-2.5">
              <p className="text-[11px] font-bold text-[#8B6334]">홈트 실전 팁</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#4A453E]">
                {exercise.homeTip}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        {onStartWithExercise && (
          <div className="shrink-0 border-t border-[#ECE5D8] bg-[#FAF7F2] px-5 pt-3 pb-[max(1.1rem,env(safe-area-inset-bottom,0px))]">
            <button
              type="button"
              onClick={() => {
                onStartWithExercise(exercise);
                onClose();
              }}
              className="w-full rounded-2xl bg-[#6CA824] py-3.5 text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(108,168,36,0.28)] transition hover:bg-[#5E941E] active:scale-[0.98]"
            >
              {actionLabel} →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
