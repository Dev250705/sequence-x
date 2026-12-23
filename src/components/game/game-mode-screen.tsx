"use client";

import { ArrowLeft, Cpu, Globe, Lock, Trophy } from "lucide-react";
import { useNavigation } from "@/store/navigation-store";
import { audioEngine } from "@/utils/audio-engine";
import { BrandMark } from "./brand-mark";

type GameMode = "ai" | "random" | "private" | "tournament";

const MODES: { id: GameMode; title: string; subtitle: string; icon: typeof Cpu }[] = [
  { id: "ai", title: "Play the computer", subtitle: "Solo match against Ada", icon: Cpu },
  { id: "random", title: "Find an opponent", subtitle: "Quick online matchmaking", icon: Globe },
  { id: "private", title: "Private room", subtitle: "Share a 6-digit code with friends", icon: Lock },
  { id: "tournament", title: "Championship cup", subtitle: "Three-round knockout bracket", icon: Trophy },
];

export default function GameModeScreen() {
  const { navigateTo, goBack } = useNavigation();

  const handleSelect = (mode: GameMode) => {
    audioEngine.playClick();
    if (mode === "ai") navigateTo("ai-difficulty");
    else if (mode === "random") navigateTo("matchmaking");
    else if (mode === "private") navigateTo("pass-and-play-setup");
    else navigateTo("tournament");
  };

  return (
    <div className="min-h-dvh felt-canvas flex flex-col items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-5">
        <BrandMark size="md" />
      </div>

      <div className="w-full max-w-md rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-6 space-y-4 animate-modal-in">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              audioEngine.playClick();
              goBack();
            }}
            aria-label="Back"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-[#DCDDD5] hover:border-[#123D30] text-[#16231E] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-lg font-bold tracking-tight">Choose a mode</h1>
        </div>

        <div className="space-y-2.5">
          {MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                onClick={() => handleSelect(mode.id)}
                className="w-full flex items-center gap-3.5 rounded-xl bg-white border border-[#E1E2DC] hover:border-[#123D30] p-3.5 text-left transition-colors cursor-pointer"
              >
                <span className="w-9 h-9 rounded-lg bg-[#EEEDE6] text-[#123D30] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{mode.title}</span>
                  <span className="block text-xs text-[#56635E]">{mode.subtitle}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
