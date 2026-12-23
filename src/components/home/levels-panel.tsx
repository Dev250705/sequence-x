"use client";

import { Check, Lock, Play, X } from "lucide-react";
import { useUser } from "@/store/user-store";
import { useGame } from "@/store/game-store";
import { useNavigation } from "@/store/navigation-store";
import { audioEngine } from "@/utils/audio-engine";
import {
  CHALLENGE_LEVELS,
  computeLevelState,
  getRankForLevel,
  ChallengeLevel,
} from "@/utils/progression";

interface LevelsPanelProps {
  onClose?: () => void;
}

export function LevelsPanel({ onClose }: LevelsPanelProps) {
  const { profile, isGuest } = useUser();
  const { initGame } = useGame();
  const { navigateTo } = useNavigation();

  const completed = profile?.completedLevels || [];
  const levelState = computeLevelState(profile?.xp ?? 0);
  const rank = getRankForLevel(levelState.level);

  const handlePlayLevel = (stage: ChallengeLevel) => {
    audioEngine.playClick();
    try {
      sessionStorage.removeItem("sequence_x_match_origin");
      sessionStorage.removeItem("sequence_x_tournament_active");
    } catch {
      // Ignore storage error
    }
    initGame(
      stage.difficulty,
      0,
      [{ name: stage.opponentName, type: "ai" }],
      undefined,
      false,
      undefined,
      {
        playerColor: "blue",
        boardMode: stage.boardMode,
        linesToWin: stage.linesToWin,
        turnTimerSeconds: stage.timerSeconds,
        challengeLevel: stage.level,
      }
    );
    navigateTo("game-board");
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 sm:p-6 space-y-4 animate-modal-in">
      {/* Player Level & XP header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#E1E2DC]">
        <div className="flex items-start justify-between gap-3 flex-1 min-w-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">Levels</h1>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: rank.badgeBg, color: rank.badgeInk }}
              >
                {rank.name} · Lvl {levelState.level}
              </span>
            </div>
            <p className="text-xs text-[#56635E] mt-0.5">
              {isGuest
                ? "Guest mode — sign in to save unlocked levels and XP."
                : `${completed.length} of ${CHALLENGE_LEVELS.length} stages cleared`}
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close levels"
              className="sm:hidden w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex-1 sm:w-44 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#56635E]">
              <span>XP</span>
              <span>
                {levelState.currentXp} / {levelState.nextXp}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#E3E4DD] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#123D30] transition-all duration-300"
                style={{ width: `${levelState.progressPct}%` }}
              />
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close levels"
              className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 10 Progressive Challenge Levels */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[390px] overflow-y-auto paper-scroll pr-0.5">
        {CHALLENGE_LEVELS.map((stage) => {
          const isDone = completed.includes(stage.level);
          const isUnlocked = stage.level === 1 || completed.includes(stage.level - 1);
          return (
            <div
              key={stage.level}
              className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                isDone
                  ? "bg-white border-[#14965A]/35"
                  : isUnlocked
                    ? "bg-white border-[#123D30]/40"
                    : "bg-[#EEEDE6]/70 border-[#DCDDD5] opacity-70"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold font-mono flex items-center justify-center shrink-0 ${
                      isDone
                        ? "bg-[#14965A] text-white"
                        : isUnlocked
                          ? "bg-[#123D30] text-[#E5BE5C]"
                          : "bg-[#D5D7D0] text-[#6B7671]"
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : stage.level}
                  </span>
                  <h2 className="text-sm font-semibold truncate">{stage.title}</h2>
                </div>
                <p className="text-[11px] text-[#56635E] mt-1">{stage.subtitle}</p>
                <p className="text-[10px] font-mono tabular-nums text-[#7A5B14] mt-1">
                  +{stage.rewardCoins.toLocaleString()} coins · +{stage.rewardXp} XP
                </p>
              </div>

              {isUnlocked ? (
                <button
                  onClick={() => handlePlayLevel(stage)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    isDone
                      ? "bg-[#EEEDE6] hover:bg-[#E1E0D7] text-[#16231E]"
                      : "bg-[#123D30] hover:bg-[#194F3E] text-white"
                  }`}
                >
                  <Play className="w-3 h-3 fill-current" />
                  {isDone ? "Replay" : "Play"}
                </button>
              ) : (
                <Lock className="w-4 h-4 text-[#8E9A95] shrink-0 mr-1" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
