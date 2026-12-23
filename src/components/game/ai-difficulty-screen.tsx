"use client";

import { useState } from "react";
import { ArrowLeft, Star, ShieldAlert, Award, Crown } from "lucide-react";
import { useNavigation } from "@/store/navigation-store";
import { useGame } from "@/store/game-store";
import { useUser } from "@/store/user-store";
import { useToast } from "@/components/ui/toast";
import { audioEngine } from "@/utils/audio-engine";
import { AIDifficulty } from "@/types/game";
import { BrandMark } from "./brand-mark";

const DIFFICULTIES: {
  id: AIDifficulty;
  title: string;
  description: string;
  icon: typeof Star;
}[] = [
  { id: "easy", title: "Easy", description: "Relaxed play for learning the board.", icon: Star },
  { id: "medium", title: "Medium", description: "Balanced offense and blocking.", icon: ShieldAlert },
  { id: "hard", title: "Hard", description: "Prioritizes threats and holds wild Jacks.", icon: Award },
  { id: "expert", title: "Expert", description: "Sharp strategic play on every turn.", icon: Crown },
];

const WAGERS = [0, 100, 500, 1000, 5000, 10000];

export default function AIDifficultyScreen() {
  const { goBack, navigateTo } = useNavigation();
  const { initGame } = useGame();
  const { profile, deductCoins } = useUser();
  const { showToast } = useToast();

  const [selectedDifficulty, setSelectedDifficulty] = useState<AIDifficulty>("medium");
  const [selectedBet, setSelectedBet] = useState<number>(0);

  const userCoins = profile?.coins ?? 0;

  const handleStart = () => {
    if (selectedBet > 0 && userCoins < selectedBet) {
      audioEngine.playError();
      showToast("Insufficient coins for that wager.", "error");
      return;
    }
    if (selectedBet > 0 && !deductCoins(selectedBet)) {
      audioEngine.playError();
      showToast("Unable to start match.", "error");
      return;
    }
    audioEngine.playClick();
    try {
      sessionStorage.removeItem("sequence_x_match_origin");
      sessionStorage.removeItem("sequence_x_tournament_active");
    } catch {
      // Ignore storage error
    }
    initGame(selectedDifficulty, selectedBet, [{ name: "Ada", type: "ai" }]);
    navigateTo("game-board");
  };

  return (
    <div className="min-h-dvh felt-canvas flex flex-col items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-5">
        <BrandMark size="md" />
      </div>

      <div className="w-full max-w-md rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-6 space-y-5 animate-modal-in">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              audioEngine.playClick();
              goBack();
            }}
            aria-label="Back"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-[#DCDDD5] hover:border-[#123D30] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight leading-tight">Play the computer</h1>
            <p className="text-xs text-[#56635E]">Balance: {userCoins.toLocaleString()} coins</p>
          </div>
        </div>

        <div className="space-y-2">
          {DIFFICULTIES.map((opt) => {
            const Icon = opt.icon;
            const active = selectedDifficulty === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => {
                  audioEngine.playClick();
                  setSelectedDifficulty(opt.id);
                }}
                className={`w-full flex items-center gap-3 rounded-xl p-3 border text-left transition-all cursor-pointer ${
                  active
                    ? "bg-white border-[#123D30] ring-1 ring-[#123D30]/15"
                    : "bg-white/75 border-[#E1E2DC] hover:bg-white"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? "bg-[#123D30] text-[#E5BE5C]" : "bg-[#EEEDE6] text-[#123D30]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{opt.title}</span>
                  <span className="block text-xs text-[#56635E]">{opt.description}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-[#56635E] block">Entry wager</span>
          <div className="grid grid-cols-3 gap-2">
            {WAGERS.map((amt) => (
              <button
                key={amt}
                onClick={() => {
                  audioEngine.playClick();
                  setSelectedBet(amt);
                }}
                className={`py-2 rounded-lg text-xs font-semibold font-mono tabular-nums border cursor-pointer transition-colors ${
                  selectedBet === amt
                    ? "bg-[#123D30] text-white border-[#123D30]"
                    : "bg-white text-[#16231E] border-[#DCDDD5] hover:border-[#123D30]"
                }`}
              >
                {amt === 0 ? "Free" : amt.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleStart}
          className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
        >
          Start game
        </button>
      </div>
    </div>
  );
}
