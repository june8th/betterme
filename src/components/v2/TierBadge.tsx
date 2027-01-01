"use client";

import React from "react";
import { TIER_META } from "@/lib/v2/training-analytics";
import type { StrengthTierKey } from "@/lib/v2/training-types";

export interface TierBadgeProps {
  tier: StrengthTierKey;
  label: string;
  size?: "sm" | "md" | "lg";
}

export default function TierBadge({
  tier,
  label,
  size = "sm",
}: TierBadgeProps) {
  const meta = TIER_META[tier];

  if (size === "lg") {
    return (
      <div
        className="inline-flex shrink-0 items-center gap-2 rounded-2xl border px-3 py-2 shadow-sm whitespace-nowrap"
        style={{
          backgroundColor: meta.bg,
          borderColor: meta.border,
          color: meta.text,
        }}
      >
        <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" aria-hidden="true">
          <path
            d="M14 2.5L24 7V14.5C24 20.1 19.8 24.4 14 26C8.2 24.4 4 20.1 4 14.5V7L14 2.5Z"
            fill={meta.fill}
            stroke={meta.accent}
            strokeWidth="1.5"
          />
          <path
            d="M14 7.5L18.5 13.5L14 19.5L9.5 13.5L14 7.5Z"
            fill="#FFFFFF"
            fillOpacity="0.88"
          />
        </svg>
        <div className="leading-tight">
          <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
            {meta.labelEn}
          </p>
          <p className="text-[14px] font-extrabold tracking-tight">{label}</p>
        </div>
      </div>
    );
  }

  const isMd = size === "md";

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border font-extrabold leading-none whitespace-nowrap ${
        isMd ? "px-2.5 py-1 text-[11px]" : "px-2 py-0.5 text-[10px]"
      }`}
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
        color: meta.text,
      }}
    >
      <svg
        viewBox="0 0 20 20"
        className={isMd ? "h-3.5 w-3.5 shrink-0" : "h-3 w-3 shrink-0"}
        aria-hidden="true"
      >
        <path
          d="M10 1.8L17.2 5V10.4C17.2 14.4 14.2 17.5 10 18.7C5.8 17.5 2.8 14.4 2.8 10.4V5L10 1.8Z"
          fill={meta.fill}
        />
        <path d="M10 5.5L13.2 10L10 14.5L6.8 10L10 5.5Z" fill="#FFFFFF" fillOpacity="0.85" />
      </svg>
      <span>{label}</span>
    </span>
  );
}
