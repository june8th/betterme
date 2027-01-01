"use client";

import React from "react";
import type { MovementPattern } from "@/lib/v2/training-types";

export interface ExercisePoseSvgProps {
  pattern: MovementPattern;
  phase?: "start" | "peak";
  hasDumbbell?: boolean;
  className?: string;
}

/**
 * Warm BetterMe-style home-fitness movement illustrations.
 * Pure SVG with zero <defs> IDs so dozens of cards render safely on iOS Safari.
 */
export default function ExercisePoseSvg({
  pattern,
  phase = "peak",
  hasDumbbell = false,
  className = "w-full h-full",
}: ExercisePoseSvgProps) {
  const isPeak = phase === "peak";
  const skin = "#C99679";
  const head = "#4E3A2D";
  const top = "#6CA824";
  const pants = "#3F352E";
  const db = "#4A453E";
  const mat = "#8F9F77";

  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
      {/* Warm home studio background */}
      <rect width="120" height="68" fill="#EFE7DA" />
      <rect y="68" width="120" height="28" fill="#D4C2AB" />
      {/* Sunlit window subtle highlight */}
      <rect x="10" y="10" width="22" height="36" rx="3" fill="#FAF6EE" opacity="0.7" />
      <line x1="21" y1="10" x2="21" y2="46" stroke="#E5D9C7" strokeWidth="1.5" />
      <line x1="10" y1="28" x2="32" y2="28" stroke="#E5D9C7" strokeWidth="1.5" />

      {/* Floor mat for floor/bodyweight patterns */}
      {(pattern === "push_up" ||
        pattern === "floor_press" ||
        pattern === "bridge" ||
        pattern === "plank" ||
        pattern === "core_crunch" ||
        pattern === "cardio") && (
        <rect x="16" y="75" width="88" height="5" rx="2.5" fill={mat} opacity="0.85" />
      )}

      {/* 1. SQUAT / GOBLET SQUAT / WALL SIT */}
      {pattern === "squat" && (
        <>
          {isPeak ? (
            <>
              <circle cx="56" cy="34" r="6" fill={head} />
              <path d="M52 41L60 41L65 57L52 57Z" fill={top} />
              <path
                d="M57 57L43 60L45 77M61 57L72 60L70 77"
                stroke={pants}
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d={hasDumbbell ? "M54 44L47 50L52 51" : "M54 44L38 45"}
                stroke={skin}
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {hasDumbbell && (
                <rect x="44" y="45" width="8" height="12" rx="2.5" fill={db} />
              )}
              <path
                d="M58 21L58 26M55 24L58 27L61 24"
                stroke="#5B8E1D"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <circle cx="60" cy="20" r="6" fill={head} />
              <rect x="54" y="27" width="12" height="21" rx="4" fill={top} />
              <path
                d="M57 48L55 77M63 48L65 77"
                stroke={pants}
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={hasDumbbell ? "M54 31L51 39L57 38M66 31L69 39L63 38" : "M54 31L48 45M66 31L72 45"}
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {hasDumbbell && (
                <rect x="56" y="32" width="8" height="11" rx="2.5" fill={db} />
              )}
            </>
          )}
        </>
      )}

      {/* 2. HINGE / RDL */}
      {pattern === "hinge" && (
        <>
          {isPeak ? (
            <>
              <circle cx="42" cy="36" r="5.8" fill={head} />
              <path
                d="M47 39L68 47L66 54L45 45Z"
                fill={top}
              />
              <path
                d="M66 51L63 65L62 77M69 51L70 65L69 77"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M50 43L52 63"
                stroke={skin}
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
              {hasDumbbell && (
                <rect x="46" y="61" width="12" height="5" rx="2" fill={db} />
              )}
              <path
                d="M78 46L84 46M81 43L84 46L81 49"
                stroke="#5B8E1D"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <circle cx="60" cy="20" r="5.8" fill={head} />
              <rect x="54" y="27" width="12" height="21" rx="4" fill={top} />
              <path
                d="M57 48L56 77M63 48L64 77"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M54 31L52 52M66 31L68 52"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                fill="none"
              />
              {hasDumbbell && (
                <>
                  <rect x="47" y="50" width="9" height="4.5" rx="1.8" fill={db} />
                  <rect x="64" y="50" width="9" height="4.5" rx="1.8" fill={db} />
                </>
              )}
            </>
          )}
        </>
      )}

      {/* 3. PUSH-UP */}
      {pattern === "push_up" && (
        <>
          {isPeak ? (
            <>
              <circle cx="84" cy="56" r="5.5" fill={head} />
              <path
                d="M78 60L54 64L53 70L77 66Z"
                fill={top}
              />
              <path
                d="M54 67L28 73"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M74 63L69 70L77 74"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <circle cx="84" cy="40" r="5.5" fill={head} />
              <path
                d="M78 44L54 55L56 61L80 50Z"
                fill={top}
              />
              <path
                d="M55 58L28 73"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M76 48L78 74"
                stroke={skin}
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}
        </>
      )}

      {/* 4. FLOOR PRESS / FLY / PULLOVER */}
      {pattern === "floor_press" && (
        <>
          <circle cx="32" cy="67" r="5.2" fill={head} />
          <rect x="38" y="65" width="26" height="8" rx="4" fill={top} />
          <path
            d="M64 69L78 58L88 73"
            stroke={pants}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {isPeak ? (
            <>
              <path
                d="M47 65L47 42"
                stroke={skin}
                strokeWidth="4.2"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="40" y="37" width="14" height="5.5" rx="2.2" fill={db} />
              <path
                d="M60 49L60 41M57 44L60 41L63 44"
                stroke="#5B8E1D"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <path
                d="M47 66L54 68L52 57"
                stroke={skin}
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <rect x="45" y="53" width="14" height="5.5" rx="2.2" fill={db} />
            </>
          )}
        </>
      )}

      {/* 5. ROW */}
      {pattern === "row" && (
        <>
          <circle cx="40" cy="36" r="5.8" fill={head} />
          <path d="M45 39L68 47L66 54L43 46Z" fill={top} />
          <path
            d="M66 51L62 65L60 77M69 51L75 64L78 77"
            stroke={pants}
            strokeWidth="4.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {isPeak ? (
            <>
              <path
                d="M50 44L59 49L56 56"
                stroke={skin}
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <rect x="50" y="54" width="12" height="5" rx="2" fill={db} />
              <path
                d="M78 39L78 33M75 36L78 33L81 36"
                stroke="#5B8E1D"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <path
                d="M49 44L49 67"
                stroke={skin}
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="43" y="65" width="12" height="5" rx="2" fill={db} />
            </>
          )}
        </>
      )}

      {/* 6. SHOULDER PRESS */}
      {pattern === "shoulder_press" && (
        <>
          <circle cx="60" cy="30" r="5.8" fill={head} />
          <rect x="54" y="37" width="12" height="20" rx="4" fill={top} />
          <path
            d="M57 57L55 78M63 57L65 78"
            stroke={pants}
            strokeWidth="4.8"
            strokeLinecap="round"
            fill="none"
          />
          {isPeak ? (
            <>
              <path
                d="M54 40L49 18M66 40L71 18"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="43" y="13" width="11" height="4.5" rx="2" fill={db} />
              <rect x="66" y="13" width="11" height="4.5" rx="2" fill={db} />
            </>
          ) : (
            <>
              <path
                d="M54 40L44 41L44 30M66 40L76 41L76 30"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <rect x="38" y="26" width="11" height="4.5" rx="2" fill={db} />
              <rect x="71" y="26" width="11" height="4.5" rx="2" fill={db} />
            </>
          )}
        </>
      )}

      {/* 7. LATERAL RAISE / REAR DELT */}
      {pattern === "lateral_raise" && (
        <>
          <circle cx="60" cy="24" r="5.8" fill={head} />
          <rect x="54" y="31" width="12" height="22" rx="4" fill={top} />
          <path
            d="M57 53L55 78M63 53L65 78"
            stroke={pants}
            strokeWidth="4.8"
            strokeLinecap="round"
            fill="none"
          />
          {isPeak ? (
            <>
              <path
                d="M54 35L32 34M66 35L88 34"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="26" y="31" width="8" height="5.5" rx="2" fill={db} />
              <rect x="86" y="31" width="8" height="5.5" rx="2" fill={db} />
            </>
          ) : (
            <>
              <path
                d="M54 35L49 54M66 35L71 54"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="45" y="53" width="8" height="4.5" rx="2" fill={db} />
              <rect x="67" y="53" width="8" height="4.5" rx="2" fill={db} />
            </>
          )}
        </>
      )}

      {/* 8. BICEP / HAMMER CURL */}
      {pattern === "curl" && (
        <>
          <circle cx="60" cy="22" r="5.8" fill={head} />
          <rect x="54" y="29" width="12" height="22" rx="4" fill={top} />
          <path
            d="M57 51L55 78M63 51L65 78"
            stroke={pants}
            strokeWidth="4.8"
            strokeLinecap="round"
            fill="none"
          />
          {isPeak ? (
            <>
              <path
                d="M54 33L50 45L45 35M66 33L70 45L75 35"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <rect x="40" y="31" width="9" height="4.5" rx="2" fill={db} />
              <rect x="71" y="31" width="9" height="4.5" rx="2" fill={db} />
            </>
          ) : (
            <>
              <path
                d="M54 33L51 54M66 33L69 54"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="46" y="53" width="9" height="4.5" rx="2" fill={db} />
              <rect x="65" y="53" width="9" height="4.5" rx="2" fill={db} />
            </>
          )}
        </>
      )}

      {/* 9. TRICEP EXTENSION / CHAIR DIPS */}
      {pattern === "tricep" && (
        <>
          <circle cx="60" cy="28" r="5.8" fill={head} />
          <rect x="54" y="35" width="12" height="21" rx="4" fill={top} />
          <path
            d="M57 56L55 78M63 56L65 78"
            stroke={pants}
            strokeWidth="4.8"
            strokeLinecap="round"
            fill="none"
          />
          {isPeak ? (
            <>
              <path
                d="M55 37L56 16M65 37L64 16"
                stroke={skin}
                strokeWidth="3.6"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="54" y="10" width="12" height="6" rx="2.2" fill={db} />
            </>
          ) : (
            <>
              <path
                d="M55 37L54 22L60 25M65 37L66 22L60 25"
                stroke={skin}
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <rect x="55" y="21" width="10" height="5.5" rx="2" fill={db} />
            </>
          )}
        </>
      )}

      {/* 10. LUNGE / BULGARIAN SPLIT SQUAT */}
      {pattern === "lunge" && (
        <>
          {isPeak ? (
            <>
              <circle cx="58" cy="28" r="5.8" fill={head} />
              <rect x="53" y="35" width="11" height="20" rx="4" fill={top} />
              <path
                d="M57 55L40 59L40 77M61 55L66 71L82 72"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M55 39L52 57M63 39L66 57"
                stroke={skin}
                strokeWidth="3.6"
                strokeLinecap="round"
                fill="none"
              />
              {hasDumbbell && (
                <>
                  <rect x="47" y="55" width="9" height="4.5" rx="1.8" fill={db} />
                  <rect x="62" y="55" width="9" height="4.5" rx="1.8" fill={db} />
                </>
              )}
            </>
          ) : (
            <>
              <circle cx="58" cy="20" r="5.8" fill={head} />
              <rect x="53" y="27" width="11" height="21" rx="4" fill={top} />
              <path
                d="M56 48L46 77M62 48L72 77"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M54 31L51 50M63 31L66 50"
                stroke={skin}
                strokeWidth="3.6"
                strokeLinecap="round"
                fill="none"
              />
              {hasDumbbell && (
                <>
                  <rect x="47" y="48" width="9" height="4.5" rx="1.8" fill={db} />
                  <rect x="62" y="48" width="9" height="4.5" rx="1.8" fill={db} />
                </>
              )}
            </>
          )}
        </>
      )}

      {/* 11. GLUTE BRIDGE / HIP THRUST / SUPERMAN */}
      {pattern === "bridge" && (
        <>
          {isPeak ? (
            <>
              <circle cx="30" cy="67" r="5" fill={head} />
              <path
                d="M36 69L64 52L67 59L39 74Z"
                fill={top}
              />
              <path
                d="M65 55L83 56L84 74"
                stroke={pants}
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M44 68L61 73"
                stroke={skin}
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />
              {hasDumbbell && (
                <rect x="60" y="47" width="12" height="5.5" rx="2.2" fill={db} />
              )}
            </>
          ) : (
            <>
              <circle cx="30" cy="67" r="5" fill={head} />
              <rect x="36" y="66" width="28" height="7" rx="3.5" fill={top} />
              <path
                d="M64 70L76 57L84 74"
                stroke={pants}
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {hasDumbbell && (
                <rect x="59" y="61" width="12" height="5" rx="2" fill={db} />
              )}
            </>
          )}
        </>
      )}

      {/* 12. PLANK */}
      {pattern === "plank" && (
        <>
          <circle cx="84" cy="49" r="5.2" fill={head} />
          <path
            d="M78 52L54 57L55 63L79 58Z"
            fill={top}
          />
          <path
            d="M55 60L27 72"
            stroke={pants}
            strokeWidth="4.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M76 56L75 72L86 72"
            stroke={skin}
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {isPeak && (
            <line
              x1="32"
              y1="52"
              x2="78"
              y2="41"
              stroke="#6CA824"
              strokeWidth="1.6"
              strokeDasharray="3 3"
              opacity="0.7"
            />
          )}
        </>
      )}

      {/* 13. CORE CRUNCH / V-UP / DEAD BUG / TWIST */}
      {pattern === "core_crunch" && (
        <>
          {isPeak ? (
            <>
              <circle cx="43" cy="42" r="5.2" fill={head} />
              <path
                d="M46 48L59 68L52 71L41 52Z"
                fill={top}
              />
              <path
                d="M58 68L78 44"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M47 50L70 43"
                stroke={skin}
                strokeWidth="3.6"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <circle cx="30" cy="67" r="5.2" fill={head} />
              <rect x="36" y="65" width="26" height="7.5" rx="3.5" fill={top} />
              <path
                d="M62 69L90 69"
                stroke={pants}
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M40 66L20 62"
                stroke={skin}
                strokeWidth="3.6"
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}
        </>
      )}

      {/* 14. CALF RAISE */}
      {pattern === "calf" && (
        <>
          <circle cx="60" cy={isPeak ? 17 : 22} r="5.8" fill={head} />
          <rect x="54" y={isPeak ? 24 : 29} width="12" height="22" rx="4" fill={top} />
          <path
            d={isPeak ? "M57 46L56 71L59 77M63 46L64 71L67 77" : "M57 51L56 77M63 51L64 77"}
            stroke={pants}
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d={isPeak ? "M54 28L48 44M66 28L72 44" : "M54 33L48 49M66 33L72 49"}
            stroke={skin}
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}

      {/* 15. CARDIO / MOUNTAIN CLIMBER / BURPEE */}
      {pattern === "cardio" && (
        <>
          {isPeak ? (
            <>
              <circle cx="60" cy="18" r="5.5" fill={head} />
              <rect x="54" y="25" width="12" height="20" rx="4" fill={top} />
              <path
                d="M57 45L52 67M63 45L68 67"
                stroke={pants}
                strokeWidth="4.6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M54 28L43 13M66 28L77 13"
                stroke={skin}
                strokeWidth="3.6"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : (
            <>
              <circle cx="82" cy="43" r="5.2" fill={head} />
              <path d="M76 47L54 57L56 63L78 53Z" fill={top} />
              <path
                d="M55 60L30 73M56 59L68 62L63 72"
                stroke={pants}
                strokeWidth="4.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M74 51L76 73"
                stroke={skin}
                strokeWidth="3.8"
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}
        </>
      )}
    </svg>
  );
}
