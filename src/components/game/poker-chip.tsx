"use client";

import { ChipColor } from "@/types/game";
import { CHIP_META } from "@/utils/themes";

interface PokerChipProps {
  color: ChipColor;
  className?: string;
  size?: number;
  title?: string;
}

/**
 * Tactile vector poker chip inspired by classic Sequence tokens:
 * crisp colored disc, 6 white perimeter notches, and subtle inner ring.
 */
export function PokerChip({ color, className = "", size, title }: PokerChipProps) {
  const meta = CHIP_META[color];
  const style = size ? { width: size, height: size } : undefined;

  return (
    <svg
      viewBox="0 0 40 40"
      style={style}
      className={`block drop-shadow-[0_2px_4px_rgba(0,0,0,0.38)] ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* Outer rim */}
      <circle cx="20" cy="20" r="18.5" fill={meta.ring} />
      {/* Base chip body */}
      <circle cx="20" cy="20" r="17" fill={meta.hex} />
      {/* 6 white edge notches */}
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <rect
          key={angle}
          x="17.2"
          y="2.2"
          width="5.6"
          height="4.4"
          rx="1"
          fill="#FFFFFF"
          fillOpacity="0.92"
          transform={`rotate(${angle} 20 20)`}
        />
      ))}
      {/* Subtle inner dashed/solid ring */}
      <circle
        cx="20"
        cy="20"
        r="11.2"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.88"
        strokeWidth="1.4"
      />
      {/* Top specular highlight */}
      <circle
        cx="20"
        cy="20"
        r="9.4"
        fill={meta.light}
        fillOpacity="0.16"
      />
      <ellipse
        cx="16"
        cy="13.5"
        rx="4.2"
        ry="2.2"
        fill="#FFFFFF"
        fillOpacity="0.2"
        transform="rotate(-25 16 13.5)"
      />
    </svg>
  );
}
