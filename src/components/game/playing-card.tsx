"use client";

import { Suit } from "@/types/game";
import { isOneEyedJack, isTwoEyedJack } from "@/utils/sequence-utils";
import { BoardStyle, getCardBackTheme } from "@/utils/themes";

const SUIT_SYMBOLS: Record<Suit, string> = {
  S: "♠",
  H: "♥",
  D: "♦",
  C: "♣",
};

const SUIT_HEX: Record<Suit, string> = {
  S: "#16181A",
  C: "#16181A",
  H: "#CF2323",
  D: "#CF2323",
};

// Classic playing-card pip positions (x%, y%, flipped?)
const PIP_LAYOUTS: Record<string, [number, number, boolean?][]> = {
  A: [[50, 50]],
  "2": [
    [50, 26],
    [50, 74, true],
  ],
  "3": [
    [50, 22],
    [50, 50],
    [50, 78, true],
  ],
  "4": [
    [32, 26],
    [68, 26],
    [32, 74, true],
    [68, 74, true],
  ],
  "5": [
    [32, 26],
    [68, 26],
    [50, 50],
    [32, 74, true],
    [68, 74, true],
  ],
  "6": [
    [32, 24],
    [68, 24],
    [32, 50],
    [68, 50],
    [32, 76, true],
    [68, 76, true],
  ],
  "7": [
    [32, 22],
    [68, 22],
    [50, 36],
    [32, 50],
    [68, 50],
    [32, 78, true],
    [68, 78, true],
  ],
  "8": [
    [32, 21],
    [68, 21],
    [50, 35],
    [32, 50],
    [68, 50],
    [50, 65, true],
    [32, 79, true],
    [68, 79, true],
  ],
  "9": [
    [30, 19],
    [70, 19],
    [30, 40],
    [70, 40],
    [50, 50],
    [30, 60, true],
    [70, 60, true],
    [30, 81, true],
    [70, 81, true],
  ],
  "10": [
    [30, 19],
    [70, 19],
    [50, 31],
    [30, 40],
    [70, 40],
    [30, 60, true],
    [70, 60, true],
    [50, 69, true],
    [30, 81, true],
    [70, 81, true],
  ],
};

function CourtEmblem({ rank, suit }: { rank: string; suit: Suit }) {
  const isRed = suit === "H" || suit === "D";
  const accent = isRed ? "#B91C1C" : "#1E3A5F";
  const gold = "#D4A33A";
  const symbol = SUIT_SYMBOLS[suit];

  return (
    <div className="w-full h-full rounded-[3px] border border-black/15 bg-[#FCFBF6] flex flex-col items-center justify-center relative overflow-hidden">
      <svg viewBox="0 0 36 44" className="w-[88%] h-[88%]" aria-hidden="true">
        {/* Subtle inner court border */}
        <rect
          x="1.5"
          y="1.5"
          width="33"
          height="41"
          rx="2"
          fill="none"
          stroke={accent}
          strokeOpacity="0.28"
          strokeWidth="1"
        />
        {/* Crown / Helmet */}
        {rank === "K" && (
          <path
            d="M9 14 L12 7 L18 11 L24 7 L27 14 Z"
            fill={gold}
            stroke="#5A4311"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        )}
        {rank === "Q" && (
          <path
            d="M10.5 14 L14 8.5 L18 12 L22 8.5 L25.5 14 Z"
            fill={gold}
            stroke="#5A4311"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        )}
        {rank === "J" && (
          <path
            d="M10 14.5 C10 8.5, 26 8.5, 26 14.5 Z"
            fill={accent}
            stroke="#16181A"
            strokeWidth="0.8"
          />
        )}
        {/* Bust silhouette */}
        <circle cx="18" cy="18.5" r="4.6" fill="#F2DEC6" stroke={accent} strokeWidth="0.8" />
        {/* Eyes (1 for one-eyed J♠/J♥, 2 for others) */}
        {isOneEyedJack(rank, suit) ? (
          <circle cx="19.6" cy="18" r="0.9" fill="#16181A" />
        ) : (
          <>
            <circle cx="16.4" cy="18" r="0.8" fill="#16181A" />
            <circle cx="19.6" cy="18" r="0.8" fill="#16181A" />
          </>
        )}
        {/* Tunic / Robe */}
        <path
          d="M8.5 34 C9 25.5, 27 25.5, 27.5 34 Z"
          fill={accent}
          stroke="#16181A"
          strokeOpacity="0.4"
          strokeWidth="0.7"
        />
        <path d="M13 26.2 L18 31.5 L23 26.2" fill="none" stroke={gold} strokeWidth="1.5" />
        <text
          x="18"
          y="39.5"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          fill={isRed ? "#CF2323" : "#16181A"}
        >
          {symbol}
        </text>
      </svg>
    </div>
  );
}

interface BoardCardFaceProps {
  cardCode: string;
  boardStyle?: BoardStyle;
}

/** Crisp landscape/square playing-card face tailored for the 10x10 tabletop grid */
export function BoardCardFace({ cardCode, boardStyle }: BoardCardFaceProps) {
  const isDark = boardStyle?.isDarkTile ?? false;
  const tileBg = boardStyle?.tileBg ?? "#FFFFFF";
  const cornerBg = boardStyle?.cornerBg ?? "#FCFBF7";
  const cornerStar = boardStyle?.cornerStar ?? "#C9A23F";

  if (cardCode === "free") {
    return (
      <div
        className="w-full h-full flex items-center justify-center rounded-[inherit]"
        style={{ backgroundColor: cornerBg }}
      >
        <svg viewBox="0 0 24 24" className="w-[46%] h-[46%]" aria-hidden="true">
          <path
            d="M12 2.4l2.76 5.6 6.18.9-4.47 4.35 1.05 6.15L12 16.5l-5.52 2.9 1.05-6.15L3.06 8.9l6.18-.9L12 2.4z"
            fill={cornerStar}
          />
        </svg>
      </div>
    );
  }

  const rank = cardCode.slice(0, -1);
  const suit = cardCode.slice(-1) as Suit;
  const color = isDark
    ? suit === "H" || suit === "D"
      ? "#F06464"
      : "#E6ECEF"
    : SUIT_HEX[suit] || "#16181A";
  const symbol = SUIT_SYMBOLS[suit] || "";
  const isCourt = rank === "K" || rank === "Q" || rank === "J";

  return (
    <div
      className="w-full h-full relative flex items-center justify-center rounded-[inherit] overflow-hidden select-none"
      style={{ color, backgroundColor: tileBg }}
    >
      {/* Top-left crisp index */}
      <div className="absolute top-[1.5px] left-[2px] sm:top-[2px] sm:left-[3px] z-10 flex flex-col items-center leading-[0.88] font-bold">
        <span className="text-[7px] sm:text-[9px] md:text-[10px] tracking-tighter">
          {rank}
        </span>
        <span className="text-[6px] sm:text-[8px] md:text-[8.5px] hidden sm:inline">
          {symbol}
        </span>
      </div>

      {/* Center artwork */}
      {isCourt ? (
        <div className="absolute right-[2px] bottom-[2px] w-[58%] h-[68%] sm:static sm:w-[58%] sm:h-[82%] flex items-center justify-center">
          <CourtEmblem rank={rank} suit={suit} />
        </div>
      ) : (
        <>
          {/* Compact mobile glyph */}
          <span className="sm:hidden text-[11px] leading-none font-normal translate-y-[3px]">
            {symbol}
          </span>
          {/* Classic pip grid on tablet/desktop */}
          <div className="hidden sm:block relative w-[52%] h-[80%] pointer-events-none">
            {(PIP_LAYOUTS[rank] || [[50, 50]]).map(([x, y, flip], idx) => (
              <span
                key={idx}
                className={`absolute -translate-x-1/2 -translate-y-1/2 leading-none ${
                  rank === "A" ? "text-[18px] md:text-[22px]" : "text-[8px] md:text-[9.5px]"
                }`}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: `translate(-50%, -50%)${flip ? " rotate(180deg)" : ""}`,
                }}
              >
                {symbol}
              </span>
            ))}
          </div>
        </>
      )}

      {/* Bottom-right index on larger cells */}
      <div className="hidden md:flex absolute bottom-[2px] right-[3px] flex-col items-center leading-[0.88] font-bold rotate-180 opacity-85">
        <span className="text-[9px] tracking-tighter">{rank}</span>
        <span className="text-[7.5px]">{symbol}</span>
      </div>
    </div>
  );
}

interface HandCardFaceProps {
  rank: string;
  suit: Suit;
}

/** Tactile portrait playing card for the player's hand */
export function HandCardFace({ rank, suit }: HandCardFaceProps) {
  const color = SUIT_HEX[suit];
  const symbol = SUIT_SYMBOLS[suit];
  const isCourt = rank === "K" || rank === "Q" || rank === "J";
  const twoEyed = isTwoEyedJack(rank, suit);
  const oneEyed = isOneEyedJack(rank, suit);

  return (
    <div
      className="w-full h-full flex flex-col justify-between p-[3px] sm:p-1 bg-white rounded-[inherit] relative overflow-hidden select-none"
      style={{ color }}
    >
      {/* Top-left rank & suit */}
      <div className="flex flex-col items-start leading-[0.9] font-extrabold pl-[1px]">
        <span className="text-[11px] sm:text-[13px] tracking-tight">{rank}</span>
        <span className="text-[9px] sm:text-[11px]">{symbol}</span>
      </div>

      {/* Center pip or court art */}
      <div className="flex-1 w-full flex items-center justify-center my-0.5 min-h-0">
        {isCourt ? (
          <div className="w-[78%] h-[88%]">
            <CourtEmblem rank={rank} suit={suit} />
          </div>
        ) : (
          <span className="text-xl sm:text-2xl leading-none font-normal">{symbol}</span>
        )}
      </div>

      {/* Jack helper badge — subtle & clear */}
      {twoEyed && (
        <span className="absolute bottom-1 left-1 right-1 text-center rounded-[4px] bg-[#14965A] text-white text-[7px] sm:text-[8px] font-bold tracking-wide py-[1.5px] uppercase leading-none">
          Wild
        </span>
      )}
      {oneEyed && (
        <span className="absolute bottom-1 left-1 right-1 text-center rounded-[4px] bg-[#D63838] text-white text-[7px] sm:text-[8px] font-bold tracking-wide py-[1.5px] uppercase leading-none">
          Remove
        </span>
      )}

      {/* Bottom-right flipped rank & suit (non-Jacks) */}
      {!twoEyed && !oneEyed && (
        <div className="flex flex-col items-start leading-[0.9] font-extrabold pr-[1px] rotate-180">
          <span className="text-[11px] sm:text-[13px] tracking-tight">{rank}</span>
          <span className="text-[9px] sm:text-[11px]">{symbol}</span>
        </div>
      )}
    </div>
  );
}

/** Refined diamond-lattice card back matching the equipped deck theme */
export function CardBack({ themeId, className = "" }: { themeId?: string; className?: string }) {
  const theme = getCardBackTheme(themeId);
  return (
    <div
      className={`rounded-md border p-[2px] bg-white shadow-sm flex items-center justify-center ${className}`}
    >
      <div
        className={`w-full h-full rounded-[4px] border flex items-center justify-center relative overflow-hidden ${theme.bgClass} ${theme.borderClass}`}
        style={{
          backgroundImage: `repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.08) 4px, rgba(255,255,255,0.08) 5px), repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(255,255,255,0.08) 4px, rgba(255,255,255,0.08) 5px)`,
        }}
      >
        <span
          className="text-[8px] font-bold tracking-widest opacity-90"
          style={{ color: theme.accentHex }}
        >
          SX
        </span>
      </div>
    </div>
  );
}
