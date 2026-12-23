"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Trophy, Check, Play, X } from "lucide-react";
import { useNavigation } from "@/store/navigation-store";
import { useGame } from "@/store/game-store";
import { useUser } from "@/store/user-store";
import { useToast } from "@/components/ui/toast";
import { audioEngine } from "@/utils/audio-engine";
import { BrandMark } from "./brand-mark";

const ENTRY_COST = 1000;

export default function TournamentScreen() {
  const { goBack, navigateTo } = useNavigation();
  const { initGame } = useGame();
  const { profile, deductCoins, claimTournamentWin } = useUser();
  const { showToast } = useToast();

  const [round, setRound] = useState<number>(1);
  const [showWinModal, setShowWinModal] = useState(false);
  const [showLoseModal, setShowLoseModal] = useState(false);

  const userCoins = profile?.coins ?? 0;

  useEffect(() => {
    const timer = setTimeout(() => {
      const savedRound = sessionStorage.getItem("sequence_x_tournament_round");
      const currentRound = savedRound ? Number(savedRound) : 1;
      const lastResult = sessionStorage.getItem("sequence_x_tournament_last_match");

      if (lastResult === "won") {
        sessionStorage.removeItem("sequence_x_tournament_last_match");
        audioEngine.playCoin();
        if (currentRound === 3) {
          setRound(4);
          sessionStorage.setItem("sequence_x_tournament_round", "4");
          void claimTournamentWin();
          setShowWinModal(true);
        } else {
          const next = currentRound + 1;
          setRound(next);
          sessionStorage.setItem("sequence_x_tournament_round", String(next));
          showToast("Round won! Next stage unlocked.", "success");
        }
      } else if (lastResult === "lost") {
        sessionStorage.removeItem("sequence_x_tournament_last_match");
        audioEngine.playError();
        setRound(0);
        sessionStorage.setItem("sequence_x_tournament_round", "0");
        setShowLoseModal(true);
      } else {
        setRound(currentRound);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [claimTournamentWin, showToast]);

  const handleStartRound = () => {
    if (round === 1) {
      if (userCoins < ENTRY_COST) {
        audioEngine.playError();
        showToast("Need 1,000 coins to enter the cup.", "error");
        return;
      }
      if (!deductCoins(ENTRY_COST)) {
        showToast("Unable to pay entry fee.", "error");
        return;
      }
    }

    audioEngine.playClick();
    sessionStorage.setItem("sequence_x_tournament_active", "true");
    const difficulty = round === 1 ? "medium" : round === 2 ? "hard" : "expert";
    const name = round === 1 ? "Quarter-Final Bot" : round === 2 ? "Semi-Final Bot" : "Finalist Bot";
    initGame(difficulty, round === 1 ? ENTRY_COST : 0, [{ name, type: "ai" }]);
    navigateTo("game-board");
  };

  const handleRestart = () => {
    audioEngine.playClick();
    sessionStorage.setItem("sequence_x_tournament_round", "1");
    setRound(1);
    setShowLoseModal(false);
    setShowWinModal(false);
  };

  const stages = [
    { stage: 1, title: "Quarter-final", subtitle: "Medium bot" },
    { stage: 2, title: "Semi-final", subtitle: "Hard bot" },
    { stage: 3, title: "Grand final", subtitle: "Expert bot" },
  ];

  return (
    <div className="min-h-dvh felt-canvas flex flex-col items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-5">
        <BrandMark size="md" />
      </div>

      <div className="w-full max-w-sm rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-6 space-y-5 animate-modal-in">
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
            <h1 className="text-lg font-bold tracking-tight leading-tight">Championship cup</h1>
            <p className="text-xs text-[#56635E]">Entry: 1,000 · Prize: 10,000 + Brass Royale</p>
          </div>
        </div>

        <div className="space-y-2.5">
          {stages.map((s) => {
            const done = round > s.stage;
            const active = round === s.stage;
            return (
              <div
                key={s.stage}
                className={`rounded-xl border p-3.5 flex items-center justify-between ${
                  active
                    ? "bg-white border-[#123D30] ring-1 ring-[#123D30]/15"
                    : done
                      ? "bg-[#EEEDE6] border-[#DCDDD5]"
                      : "bg-white/65 border-[#E1E2DC] opacity-70"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold">{s.title}</p>
                  <p className="text-xs text-[#56635E]">{s.subtitle}</p>
                </div>
                {done ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14965A]">
                    <Check className="w-3.5 h-3.5" /> Won
                  </span>
                ) : active ? (
                  <span className="text-[11px] font-semibold rounded-full bg-[#E5BE5C] text-[#13211B] px-2.5 py-0.5">
                    Next
                  </span>
                ) : (
                  <span className="text-xs text-[#8E9A95]">Locked</span>
                )}
              </div>
            );
          })}
        </div>

        {round >= 1 && round <= 3 ? (
          <button
            onClick={handleStartRound}
            disabled={round === 1 && userCoins < ENTRY_COST}
            className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {round === 1 ? "Enter quarter-final" : round === 2 ? "Play semi-final" : "Play grand final"}
          </button>
        ) : (
          <button
            onClick={handleRestart}
            className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer"
          >
            Start new cup
          </button>
        )}
      </div>

      {showWinModal && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 animate-fade-in">
          <div className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-6 text-center space-y-4 animate-modal-in">
            <div className="w-12 h-12 rounded-full mx-auto bg-[#E5BE5C]/25 text-[#8A650F] flex items-center justify-center">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Champion!</h2>
              <p className="text-xs text-[#56635E] mt-1">
                You won all three rounds and unlocked 10,000 coins plus the Brass Royale card back.
              </p>
            </div>
            <button
              onClick={() => setShowWinModal(false)}
              className="w-full py-2.5 rounded-full bg-[#123D30] text-white text-sm font-semibold cursor-pointer"
            >
              Claim rewards
            </button>
          </div>
        </div>
      )}

      {showLoseModal && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 animate-fade-in">
          <div className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-6 text-center space-y-4 animate-modal-in">
            <div className="w-12 h-12 rounded-full mx-auto bg-[#D63838]/12 text-[#D63838] flex items-center justify-center">
              <X className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Knocked out</h2>
              <p className="text-xs text-[#56635E] mt-1">
                Your opponent advanced. Start a fresh cup whenever you are ready.
              </p>
            </div>
            <button
              onClick={handleRestart}
              className="w-full py-2.5 rounded-full bg-[#123D30] text-white text-sm font-semibold cursor-pointer"
            >
              Restart cup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
