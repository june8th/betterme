"use client";

import React, { useEffect } from "react";
import { getWeekdayLabelKo } from "@/lib/date-utils";
import { getExerciseById } from "@/lib/v2/exercise-library";
import {
  calculateSessionMuscleSets,
  formatSetCompact,
} from "@/lib/v2/training-analytics";
import type { WorkoutSessionLog } from "@/lib/v2/training-types";
import MuscleBodyMapSvg from "@/components/v2/MuscleBodyMapSvg";

export interface SessionDetailModalProps {
  session: WorkoutSessionLog | null;
  onClose: () => void;
  onRepeatSession?: (session: WorkoutSessionLog) => void;
  onDeleteSession?: (sessionId: string) => Promise<void> | void;
}

function formatDurationKo(sec: number): string {
  const mins = Math.max(1, Math.round(sec / 60));
  if (mins < 60) return `${mins}분`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
}

function formatKoreanDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return dateKey;
  }
  const wk = getWeekdayLabelKo(y, m - 1, d);
  return `${y}년 ${m}월 ${d}일 (${wk})`;
}

const SET_TYPE_BADGE: Record<string, { text: string; cls: string }> = {
  warmup: { text: "W", cls: "bg-[#F3EDE2] text-[#8C8479]" },
  failure: { text: "F", cls: "bg-[#FDEEEB] text-[#C84A38]" },
  drop: { text: "D", cls: "bg-[#EEF3FD] text-[#3566B5]" },
};

export default function SessionDetailModal({
  session,
  onClose,
  onRepeatSession,
  onDeleteSession,
}: SessionDetailModalProps) {
  useEffect(() => {
    if (!session) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [session]);

  if (!session) return null;

  const sessionMuscleSets = calculateSessionMuscleSets(session.exercises);

  return (
    <div
      className="fixed inset-0 !mt-0 z-50 flex items-end justify-center bg-[#231F1B]/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-detail-title"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[430px] flex-col rounded-t-[28px] border-t border-[#ECE5D8] bg-[#FAF7F2] shadow-[0_-14px_40px_rgba(35,31,27,0.24)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-5 pt-3 pb-3 border-b border-[#ECE5D8]">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D9D1C3]" />
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-[#6CA824]">
                {formatKoreanDate(session.dateKey)}
              </p>
              <h2
                id="session-detail-title"
                className="text-[18px] font-extrabold tracking-tight text-[#2C2A27]"
              >
                {session.routineName}
              </h2>
            </div>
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

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Metrics Row */}
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-2xl border border-[#ECE5D8] bg-white p-2.5 text-center">
              <p className="text-[10px] font-semibold text-[#8C8479]">시간</p>
              <p className="mt-0.5 text-xs font-extrabold text-[#2C2A27]">
                {formatDurationKo(session.durationSec)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECE5D8] bg-white p-2.5 text-center">
              <p className="text-[10px] font-semibold text-[#8C8479]">세트</p>
              <p className="mt-0.5 text-xs font-extrabold text-[#2C2A27]">
                {session.completedWorkingSets}세트
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECE5D8] bg-white p-2.5 text-center">
              <p className="text-[10px] font-semibold text-[#8C8479]">볼륨</p>
              <p className="mt-0.5 text-xs font-extrabold text-[#2C2A27]">
                {session.totalVolumeKg > 0
                  ? `${session.totalVolumeKg.toLocaleString()}kg`
                  : "맨몸"}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECE5D8] bg-white p-2.5 text-center">
              <p className="text-[10px] font-semibold text-[#8C8479]">PR</p>
              <p className="mt-0.5 text-xs font-extrabold text-[#D97706]">
                {session.prCount > 0 ? `🏆 ${session.prCount}` : "-"}
              </p>
            </div>
          </div>

          {/* Trained Muscle Map */}
          <div className="rounded-[22px] border border-[#ECE5D8] bg-white p-3.5">
            <p className="mb-2 text-xs font-extrabold text-[#2C2A27]">
              이번 세션 자극 부위
            </p>
            <MuscleBodyMapSvg
              mode="volume"
              sessionSetCounts={sessionMuscleSets}
              compact
            />
          </div>

          {session.note && (
            <div className="rounded-2xl border border-[#ECE5D8] bg-white p-3.5">
              <p className="text-[11px] font-bold text-[#8C8479]">운동 메모</p>
              <p className="mt-1 text-xs leading-relaxed text-[#3F3A34]">
                “{session.note}”
              </p>
            </div>
          )}

          {/* Exercise Breakdown */}
          <div className="space-y-2.5">
            {session.exercises.map((ex, exIdx) => {
              const def = getExerciseById(ex.exerciseId);
              if (!def) return null;
              const doneSets = ex.sets.filter((s) => s.completed);
              if (doneSets.length === 0) return null;

              return (
                <div
                  key={`${ex.exerciseId}_${exIdx}`}
                  className="rounded-2xl border border-[#ECE5D8] bg-white p-3.5"
                >
                  <p className="mb-2 text-xs font-extrabold text-[#2C2A27]">
                    {def.nameKo}
                  </p>
                  <div className="space-y-1.5">
                    {doneSets.map((s, sIdx) => {
                      const badge = SET_TYPE_BADGE[s.type];
                      return (
                        <div
                          key={s.id}
                          className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-extrabold ${
                                badge ? badge.cls : "bg-[#EEF6E2] text-[#4E7E16]"
                              }`}
                            >
                              {badge ? badge.text : sIdx + 1}
                            </span>
                            <span className="font-bold text-[#2C2A27]">
                              {formatSetCompact(def, s)}
                            </span>
                          </div>
                          {s.isPR && (
                            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#B45309]">
                              🏆 NEW PR
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 border-t border-[#ECE5D8] bg-[#FAF7F2] px-5 pt-3 pb-[max(1.1rem,env(safe-area-inset-bottom,0px))] flex items-center gap-2">
          {onDeleteSession && (
            <button
              type="button"
              onClick={async () => {
                await onDeleteSession(session.id);
                onClose();
              }}
              className="rounded-2xl border border-[#F0CFC7] bg-[#FFF4F1] px-4 py-3 text-xs font-bold text-[#B8412E]"
            >
              삭제
            </button>
          )}
          {onRepeatSession && (
            <button
              type="button"
              onClick={() => {
                onRepeatSession(session);
                onClose();
              }}
              className="flex-1 rounded-2xl bg-[#6CA824] py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98]"
            >
              이 루틴으로 다시 시작 →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
