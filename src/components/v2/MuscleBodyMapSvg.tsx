"use client";

import React from "react";
import { TIER_META } from "@/lib/v2/training-analytics";
import type {
  MuscleGroup,
  MuscleVolumeSummary,
  StrengthRankResult,
  VolumeZone,
} from "@/lib/v2/training-types";

export interface MuscleBodyMapSvgProps {
  mode: "exercise" | "volume" | "rank";
  primaryMuscles?: MuscleGroup[];
  secondaryMuscles?: MuscleGroup[];
  volumeMap?: Partial<Record<MuscleGroup, MuscleVolumeSummary>>;
  sessionSetCounts?: Partial<Record<MuscleGroup, number>>;
  rankMap?: Partial<Record<MuscleGroup, StrengthRankResult | null>>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  compact?: boolean;
}

const VOLUME_ZONE_COLORS: Record<VolumeZone, string> = {
  untrained: "#E8E1D5",
  starter: "#C6E19E",
  growth: "#6CA824",
  high: "#3C6B11",
};

export default function MuscleBodyMapSvg({
  mode,
  primaryMuscles = [],
  secondaryMuscles = [],
  volumeMap,
  sessionSetCounts,
  rankMap,
  selectedMuscle,
  onSelectMuscle,
  compact = false,
}: MuscleBodyMapSvgProps) {
  const getMuscleFill = (muscle: MuscleGroup): string => {
    if (mode === "exercise") {
      if (primaryMuscles.includes(muscle)) return "#6CA824";
      if (secondaryMuscles.includes(muscle)) return "#BEDB95";
      return "#E8E1D5";
    }

    if (mode === "rank") {
      const rank = rankMap?.[muscle];
      if (!rank) return "#E8E1D5";
      return TIER_META[rank.tier].fill;
    }

    // volume mode (supports either rolling volumeMap or single-session set counts)
    if (sessionSetCounts) {
      const sets = sessionSetCounts[muscle] ?? 0;
      if (sets <= 0) return "#E8E1D5";
      if (sets <= 2) return "#C6E19E";
      if (sets <= 5) return "#6CA824";
      return "#3C6B11";
    }

    const summary = volumeMap?.[muscle];
    if (!summary) return "#E8E1D5";
    return VOLUME_ZONE_COLORS[summary.zone];
  };

  const getMuscleStroke = (muscle: MuscleGroup): string => {
    if (selectedMuscle === muscle) return "#2C2A27";
    return "#FAF7F2";
  };

  const getStrokeWidth = (muscle: MuscleGroup): number => {
    return selectedMuscle === muscle ? 2.2 : 1.1;
  };

  const interactiveClass = onSelectMuscle
    ? "cursor-pointer transition-opacity hover:opacity-85"
    : "";

  const handleClick = (muscle: MuscleGroup) => {
    if (onSelectMuscle) {
      onSelectMuscle(muscle);
    }
  };

  return (
    <div className={`grid grid-cols-2 ${compact ? "gap-2" : "gap-3"} items-center`}>
      {/* FRONT SILHOUETTE */}
      <div className="flex flex-col items-center">
        <svg
          viewBox="0 0 140 245"
          className={compact ? "h-[145px] w-auto" : "h-[205px] w-auto"}
          role="img"
          aria-label="전면 근육 바디맵"
        >
          {/* Base Neutral Silhouette */}
          <circle cx="70" cy="22" r="14" fill="#DCD4C6" />
          <rect x="64" y="35" width="12" height="9" rx="4" fill="#DCD4C6" />
          {/* Neutral Torso & Forearms & Hands & Shins */}
          <path
            d="M46 46 Q70 40 94 46 L90 128 L50 128 Z"
            fill="#EDE7DC"
          />
          {/* Forearms & hands */}
          <path
            d="M32 95 L23 130 Q21 136 27 137 Q32 137 34 131 L42 98 Z"
            fill="#DCD4C6"
          />
          <path
            d="M108 95 L117 130 Q119 136 113 137 Q108 137 106 131 L98 98 Z"
            fill="#DCD4C6"
          />
          {/* Lower legs / shins / feet */}
          <path
            d="M48 184 L46 226 Q45 234 52 235 L60 235 Q64 234 64 228 L65 184 Z"
            fill="#DCD4C6"
          />
          <path
            d="M92 184 L94 226 Q95 234 88 235 L80 235 Q76 234 76 228 L75 184 Z"
            fill="#DCD4C6"
          />

          {/* SHOULDERS (Front Delts) */}
          <g
            onClick={() => handleClick("shoulders")}
            className={interactiveClass}
          >
            <path
              d="M48 45 Q34 46 31 60 Q31 70 40 72 L49 62 Z"
              fill={getMuscleFill("shoulders")}
              stroke={getMuscleStroke("shoulders")}
              strokeWidth={getStrokeWidth("shoulders")}
            />
            <path
              d="M92 45 Q106 46 109 60 Q109 70 100 72 L91 62 Z"
              fill={getMuscleFill("shoulders")}
              stroke={getMuscleStroke("shoulders")}
              strokeWidth={getStrokeWidth("shoulders")}
            />
          </g>

          {/* CHEST */}
          <g onClick={() => handleClick("chest")} className={interactiveClass}>
            <path
              d="M50 47 Q60 44 69 49 L69 74 Q57 78 48 68 Z"
              fill={getMuscleFill("chest")}
              stroke={getMuscleStroke("chest")}
              strokeWidth={getStrokeWidth("chest")}
            />
            <path
              d="M90 47 Q80 44 71 49 L71 74 Q83 78 92 68 Z"
              fill={getMuscleFill("chest")}
              stroke={getMuscleStroke("chest")}
              strokeWidth={getStrokeWidth("chest")}
            />
          </g>

          {/* BICEPS */}
          <g onClick={() => handleClick("biceps")} className={interactiveClass}>
            <path
              d="M35 71 L45 71 L42 97 L31 96 Z"
              fill={getMuscleFill("biceps")}
              stroke={getMuscleStroke("biceps")}
              strokeWidth={getStrokeWidth("biceps")}
            />
            <path
              d="M105 71 L95 71 L98 97 L109 96 Z"
              fill={getMuscleFill("biceps")}
              stroke={getMuscleStroke("biceps")}
              strokeWidth={getStrokeWidth("biceps")}
            />
          </g>

          {/* CORE / ABS */}
          <g onClick={() => handleClick("core")} className={interactiveClass}>
            <rect
              x="54"
              y="77"
              width="32"
              height="44"
              rx="10"
              fill={getMuscleFill("core")}
              stroke={getMuscleStroke("core")}
              strokeWidth={getStrokeWidth("core")}
            />
            {/* Subtle ab definition lines */}
            <line x1="70" y1="81" x2="70" y2="117" stroke="#FAF7F2" strokeWidth="1" opacity="0.65" />
            <line x1="58" y1="92" x2="82" y2="92" stroke="#FAF7F2" strokeWidth="1" opacity="0.65" />
            <line x1="58" y1="104" x2="82" y2="104" stroke="#FAF7F2" strokeWidth="1" opacity="0.65" />
          </g>

          {/* QUADS */}
          <g onClick={() => handleClick("quads")} className={interactiveClass}>
            <path
              d="M49 127 L68 127 L66 184 Q56 187 47 182 Q44 155 49 127 Z"
              fill={getMuscleFill("quads")}
              stroke={getMuscleStroke("quads")}
              strokeWidth={getStrokeWidth("quads")}
            />
            <path
              d="M91 127 L72 127 L74 184 Q84 187 93 182 Q96 155 91 127 Z"
              fill={getMuscleFill("quads")}
              stroke={getMuscleStroke("quads")}
              strokeWidth={getStrokeWidth("quads")}
            />
          </g>
        </svg>
        <span className="mt-1 text-[11px] font-bold text-[#7D756A]">전면</span>
      </div>

      {/* BACK SILHOUETTE */}
      <div className="flex flex-col items-center">
        <svg
          viewBox="0 0 140 245"
          className={compact ? "h-[145px] w-auto" : "h-[205px] w-auto"}
          role="img"
          aria-label="후면 근육 바디맵"
        >
          {/* Base Neutral Silhouette */}
          <circle cx="70" cy="22" r="14" fill="#DCD4C6" />
          <rect x="64" y="35" width="12" height="9" rx="4" fill="#DCD4C6" />
          <path d="M46 46 Q70 40 94 46 L90 124 L50 124 Z" fill="#EDE7DC" />
          {/* Forearms & hands */}
          <path
            d="M32 95 L23 130 Q21 136 27 137 Q32 137 34 131 L42 98 Z"
            fill="#DCD4C6"
          />
          <path
            d="M108 95 L117 130 Q119 136 113 137 Q108 137 106 131 L98 98 Z"
            fill="#DCD4C6"
          />
          {/* Ankles & feet */}
          <rect x="49" y="222" width="14" height="13" rx="5" fill="#DCD4C6" />
          <rect x="77" y="222" width="14" height="13" rx="5" fill="#DCD4C6" />

          {/* SHOULDERS (Rear Delts) */}
          <g
            onClick={() => handleClick("shoulders")}
            className={interactiveClass}
          >
            <path
              d="M48 45 Q34 46 31 60 Q31 70 40 72 L49 62 Z"
              fill={getMuscleFill("shoulders")}
              stroke={getMuscleStroke("shoulders")}
              strokeWidth={getStrokeWidth("shoulders")}
            />
            <path
              d="M92 45 Q106 46 109 60 Q109 70 100 72 L91 62 Z"
              fill={getMuscleFill("shoulders")}
              stroke={getMuscleStroke("shoulders")}
              strokeWidth={getStrokeWidth("shoulders")}
            />
          </g>

          {/* BACK (Traps + Lats + Lower Back) */}
          <g onClick={() => handleClick("back")} className={interactiveClass}>
            <path
              d="M52 44 L70 39 L88 44 L93 68 L85 113 Q70 118 55 113 L47 68 Z"
              fill={getMuscleFill("back")}
              stroke={getMuscleStroke("back")}
              strokeWidth={getStrokeWidth("back")}
            />
            <line x1="70" y1="45" x2="70" y2="110" stroke="#FAF7F2" strokeWidth="1.2" opacity="0.6" />
          </g>

          {/* TRICEPS */}
          <g onClick={() => handleClick("triceps")} className={interactiveClass}>
            <path
              d="M35 71 L45 71 L42 97 L31 96 Z"
              fill={getMuscleFill("triceps")}
              stroke={getMuscleStroke("triceps")}
              strokeWidth={getStrokeWidth("triceps")}
            />
            <path
              d="M105 71 L95 71 L98 97 L109 96 Z"
              fill={getMuscleFill("triceps")}
              stroke={getMuscleStroke("triceps")}
              strokeWidth={getStrokeWidth("triceps")}
            />
          </g>

          {/* GLUTES */}
          <g onClick={() => handleClick("glutes")} className={interactiveClass}>
            <path
              d="M51 114 Q60 112 69 116 L69 144 Q54 148 48 134 Z"
              fill={getMuscleFill("glutes")}
              stroke={getMuscleStroke("glutes")}
              strokeWidth={getStrokeWidth("glutes")}
            />
            <path
              d="M89 114 Q80 112 71 116 L71 144 Q86 148 92 134 Z"
              fill={getMuscleFill("glutes")}
              stroke={getMuscleStroke("glutes")}
              strokeWidth={getStrokeWidth("glutes")}
            />
          </g>

          {/* HAMSTRINGS */}
          <g
            onClick={() => handleClick("hamstrings")}
            className={interactiveClass}
          >
            <path
              d="M49 143 Q59 147 68 144 L66 184 L48 184 Q45 164 49 143 Z"
              fill={getMuscleFill("hamstrings")}
              stroke={getMuscleStroke("hamstrings")}
              strokeWidth={getStrokeWidth("hamstrings")}
            />
            <path
              d="M91 143 Q81 147 72 144 L74 184 L92 184 Q95 164 91 143 Z"
              fill={getMuscleFill("hamstrings")}
              stroke={getMuscleStroke("hamstrings")}
              strokeWidth={getStrokeWidth("hamstrings")}
            />
          </g>

          {/* CALVES */}
          <g onClick={() => handleClick("calves")} className={interactiveClass}>
            <path
              d="M48 186 L65 186 Q67 205 62 222 L50 222 Q44 205 48 186 Z"
              fill={getMuscleFill("calves")}
              stroke={getMuscleStroke("calves")}
              strokeWidth={getStrokeWidth("calves")}
            />
            <path
              d="M92 186 L75 186 Q73 205 78 222 L90 222 Q96 205 92 186 Z"
              fill={getMuscleFill("calves")}
              stroke={getMuscleStroke("calves")}
              strokeWidth={getStrokeWidth("calves")}
            />
          </g>
        </svg>
        <span className="mt-1 text-[11px] font-bold text-[#7D756A]">후면</span>
      </div>
    </div>
  );
}
