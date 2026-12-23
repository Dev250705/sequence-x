"use client";

import { useState } from "react";
import { audioEngine } from "@/utils/audio-engine";

const SEGMENTS = [
  { value: 100, label: "100", fill: "#164838", ink: "#F7F6F1" },
  { value: 1000, label: "1k", fill: "#E5BE5C", ink: "#13211B" },
  { value: 250, label: "250", fill: "#1F5D48", ink: "#F7F6F1" },
  { value: 500, label: "500", fill: "#EFECE2", ink: "#16231E" },
  { value: 750, label: "750", fill: "#164838", ink: "#F7F6F1" },
  { value: 5000, label: "5k", fill: "#D4A842", ink: "#13211B" },
  { value: 1500, label: "1.5k", fill: "#1F5D48", ink: "#F7F6F1" },
  { value: 2500, label: "2.5k", fill: "#EFECE2", ink: "#16231E" },
];

interface SpinResponse {
  ok: boolean;
  reward?: number;
  winnerIndex?: number;
  error?: string;
}

interface DailySpinWheelProps {
  alreadySpun: boolean;
  blocked?: boolean;
  onSpin: () => Promise<SpinResponse>;
  onResult: (res: SpinResponse) => void;
}

export function DailySpinWheel({
  alreadySpun,
  blocked = false,
  onSpin,
  onResult,
}: DailySpinWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const sliceAngle = 360 / SEGMENTS.length;

  const handleSpin = async () => {
    if (spinning || alreadySpun || blocked) return;
    audioEngine.playClick();
    setSpinning(true);

    const res = await onSpin();
    if (!res.ok) {
      setSpinning(false);
      audioEngine.playError();
      onResult(res);
      return;
    }

    const winnerIdx =
      typeof res.winnerIndex === "number" && res.winnerIndex >= 0 && res.winnerIndex < SEGMENTS.length
        ? res.winnerIndex
        : Math.max(
            0,
            SEGMENTS.findIndex((s) => s.value === res.reward)
          );
    const centerOfSlice = winnerIdx * sliceAngle + sliceAngle / 2;
    const extraSpins = 360 * 5;
    const nextRotation = rotation - (rotation % 360) + extraSpins + (360 - centerOfSlice);
    setRotation(nextRotation);

    setTimeout(() => {
      setSpinning(false);
      audioEngine.playCoin();
      onResult({ ...res, reward: res.reward ?? SEGMENTS[winnerIdx].value });
    }, 3400);
  };

  return (
    <div className="rounded-xl bg-white border border-[#E1E2DC] p-4 flex flex-col sm:flex-row items-center gap-4">
      {/* Wheel SVG */}
      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
        {/* Top brass pointer */}
        <div
          className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[11px] border-l-transparent border-r-transparent border-t-[#D63838]"
          aria-hidden="true"
        />

        <svg
          viewBox="0 0 200 200"
          className="w-full h-full drop-shadow-sm"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? "transform 3.3s cubic-bezier(0.16, 1, 0.3, 1)" : "none",
          }}
        >
          <circle cx="100" cy="100" r="98" fill="#123D30" />
          {SEGMENTS.map((seg, idx) => {
            const startDeg = idx * sliceAngle - 90;
            const endDeg = startDeg + sliceAngle;
            const startRad = (startDeg * Math.PI) / 180;
            const endRad = (endDeg * Math.PI) / 180;
            const x1 = 100 + 92 * Math.cos(startRad);
            const y1 = 100 + 92 * Math.sin(startRad);
            const x2 = 100 + 92 * Math.cos(endRad);
            const y2 = 100 + 92 * Math.sin(endRad);
            const midDeg = startDeg + sliceAngle / 2;
            const midRad = (midDeg * Math.PI) / 180;
            const tx = 100 + 61 * Math.cos(midRad);
            const ty = 100 + 61 * Math.sin(midRad);

            return (
              <g key={seg.label + idx}>
                <path
                  d={`M 100 100 L ${x1} ${y1} A 92 92 0 0 1 ${x2} ${y2} Z`}
                  fill={seg.fill}
                  stroke="#FFFFFF"
                  strokeOpacity="0.25"
                  strokeWidth="1"
                />
                <text
                  x={tx}
                  y={ty}
                  fill={seg.ink}
                  fontSize="13"
                  fontWeight="700"
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(${midDeg + 90} ${tx} ${ty})`}
                >
                  {seg.label}
                </text>
              </g>
            );
          })}
          <circle cx="100" cy="100" r="18" fill="#F7F6F1" stroke="#123D30" strokeWidth="3" />
          <circle cx="100" cy="100" r="6" fill="#E5BE5C" />
        </svg>
      </div>

      {/* Controls */}
      <div className="flex-1 text-center sm:text-left space-y-2">
        <div>
          <h3 className="text-sm font-bold text-[#16231E]">Daily lucky wheel</h3>
          <p className="text-xs text-[#56635E] mt-0.5 leading-relaxed">
            Spin once every day for up to 5,000 bonus coins.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSpin()}
          disabled={spinning || alreadySpun || blocked}
          className={`px-5 py-2 rounded-full text-xs font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors ${
            blocked
              ? "bg-[#FCE8E8] text-[#B91C1C]"
              : "bg-[#E5BE5C] hover:bg-[#ECCD78] disabled:bg-[#EEEDE6] disabled:text-[#7D8A84] text-[#13211B]"
          }`}
        >
          {blocked ? "Blocked" : alreadySpun ? "Spun today" : spinning ? "Spinning…" : "Spin now"}
        </button>
      </div>
    </div>
  );
}
