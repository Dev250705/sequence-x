"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Loader2, Check } from "lucide-react";
import { useNavigation } from "@/store/navigation-store";
import { useGame } from "@/store/game-store";
import { useUser } from "@/store/user-store";
import { useToast } from "@/components/ui/toast";
import { audioEngine } from "@/utils/audio-engine";
import { BrandMark } from "./brand-mark";
import { PokerChip } from "./poker-chip";

const WAGERS = [0, 100, 500, 1000, 5000, 10000];

interface MatchedProfile {
  name: string;
  level: number;
  wins: number;
  suit: string;
  suitInk: string;
}

const OPPONENT_POOL: MatchedProfile[] = [
  { name: "Kabir_07", level: 5, wins: 34, suit: "♠", suitInk: "#16181A" },
  { name: "ZaraPlay", level: 3, wins: 19, suit: "♥", suitInk: "#CF2323" },
  { name: "RohanK", level: 7, wins: 52, suit: "♦", suitInk: "#CF2323" },
  { name: "Nisha.S", level: 4, wins: 27, suit: "♣", suitInk: "#16181A" },
  { name: "SandeepR", level: 6, wins: 41, suit: "♠", suitInk: "#16181A" },
  { name: "Aanya_M", level: 2, wins: 11, suit: "♥", suitInk: "#CF2323" },
  { name: "Ishaan99", level: 8, wins: 63, suit: "♦", suitInk: "#CF2323" },
  { name: "KiaraV", level: 4, wins: 24, suit: "♣", suitInk: "#16181A" },
  { name: "ArjunD", level: 6, wins: 48, suit: "♠", suitInk: "#16181A" },
  { name: "Pooja_B", level: 5, wins: 31, suit: "♥", suitInk: "#CF2323" },
  { name: "DevPatel", level: 3, wins: 16, suit: "♦", suitInk: "#CF2323" },
  { name: "MeeraJ", level: 7, wins: 56, suit: "♣", suitInk: "#16181A" },
];

export default function MatchmakingScreen() {
  const { goBack, navigateTo } = useNavigation();
  const { initGame } = useGame();
  const { profile, deductCoins } = useUser();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedBet, setSelectedBet] = useState<number>(500);
  const [elapsed, setElapsed] = useState(0);
  const [opp1, setOpp1] = useState<MatchedProfile | null>(null);
  const [opp2, setOpp2] = useState<MatchedProfile | null>(null);
  const [matchReady, setMatchReady] = useState(false);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    if (step !== 2 || matchReady) return;
    const interval = setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => clearInterval(interval);
  }, [step, matchReady]);

  const userCoins = profile?.coins ?? 0;

  const startQueue = () => {
    if (selectedBet > 0 && userCoins < selectedBet) {
      audioEngine.playError();
      showToast("Insufficient coins for that wager.", "error");
      return;
    }

    audioEngine.playClick();
    clearTimers();
    setElapsed(0);
    setOpp1(null);
    setOpp2(null);
    setMatchReady(false);
    setStep(2);

    const shuffled = [...OPPONENT_POOL].sort(() => Math.random() - 0.5);
    const chosen1 = shuffled[0];
    const chosen2 = shuffled[1];

    const t1 = 1200 + Math.floor(Math.random() * 1100);
    const t2 = t1 + 1300 + Math.floor(Math.random() * 1200);
    const tStart = t2 + 1100;

    timersRef.current.push(
      setTimeout(() => {
        setOpp1(chosen1);
        audioEngine.playClick();
      }, t1)
    );

    timersRef.current.push(
      setTimeout(() => {
        setOpp2(chosen2);
        setMatchReady(true);
        audioEngine.playCoin();
      }, t2)
    );

    timersRef.current.push(
      setTimeout(() => {
        if (selectedBet > 0 && !deductCoins(selectedBet)) {
          showToast("Insufficient coins.", "error");
          setStep(1);
          return;
        }
        try {
          sessionStorage.setItem("sequence_x_match_origin", "quick");
          sessionStorage.removeItem("sequence_x_tournament_active");
        } catch {
          // Ignore storage error
        }
        initGame("medium", selectedBet, [
          { name: chosen1.name, type: "ai" },
          { name: chosen2.name, type: "ai" },
        ]);
        navigateTo("game-board");
      }, tStart)
    );
  };

  const cancelQueue = () => {
    audioEngine.playClick();
    clearTimers();
    setMatchReady(false);
    setStep(1);
  };

  return (
    <div className="min-h-dvh felt-canvas flex flex-col items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-5">
        <BrandMark size="md" />
      </div>

      <div className="w-full max-w-sm rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-6 space-y-5 animate-modal-in">
        {step === 1 ? (
          <>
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
                <h1 className="text-lg font-bold tracking-tight leading-tight">Find an opponent</h1>
                <p className="text-xs text-[#56635E]">3-player quick table · 1 sequence wins</p>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#56635E] block">
                Entry wager (Balance: {userCoins.toLocaleString()})
              </span>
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
              onClick={startQueue}
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Find match
            </button>
          </>
        ) : (
          <>
            <div className="text-center space-y-2">
              <div
                className={`w-11 h-11 rounded-full mx-auto flex items-center justify-center ${
                  matchReady
                    ? "bg-[#14965A]/15 text-[#14965A]"
                    : "bg-[#123D30]/10 text-[#123D30]"
                }`}
              >
                {matchReady ? (
                  <Check className="w-5 h-5 stroke-[2.5]" />
                ) : (
                  <Loader2 className="w-5 h-5 animate-spin" />
                )}
              </div>
              <h1 className="text-lg font-bold tracking-tight">
                {matchReady ? "Match found!" : "Finding players"}
              </h1>
              <p className="text-xs text-[#56635E] font-mono tabular-nums">
                {matchReady
                  ? "Starting table…"
                  : `Searching ${Math.floor(elapsed / 60)}:${(elapsed % 60).toString().padStart(2, "0")}`}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl bg-white border border-[#123D30]/30 px-3 py-2.5">
                <span className="flex items-center gap-2.5 text-sm font-semibold">
                  <PokerChip color="blue" className="w-5 h-5" />
                  <span>
                    <span className="block leading-tight">{profile?.username || "Guest"}</span>
                    <span className="block text-[10px] text-[#56635E] font-normal">
                      Lvl {profile?.level || 1} · {profile?.gamesWon || 0} wins
                    </span>
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#14965A] inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Ready
                </span>
              </div>

              {[
                { opp: opp1, color: "green" as const },
                { opp: opp2, color: "red" as const },
              ].map((slot, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-xl bg-white border border-[#E1E2DC] px-3 py-2.5"
                >
                  <span className="flex items-center gap-2.5 text-sm">
                    <PokerChip
                      color={slot.color}
                      className={`w-5 h-5 ${slot.opp ? "" : "opacity-35"}`}
                    />
                    {slot.opp ? (
                      <span>
                        <span className="block font-medium leading-tight">{slot.opp.name}</span>
                        <span className="block text-[10px] text-[#56635E]">
                          Lvl {slot.opp.level} · {slot.opp.wins} wins
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#8E9A95]">Matching player…</span>
                    )}
                  </span>
                  {slot.opp ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14965A]">
                      <span style={{ color: slot.opp.suitInk }}>{slot.opp.suit}</span>
                      Joined
                    </span>
                  ) : (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8E9A95]" />
                  )}
                </div>
              ))}
            </div>

            {!matchReady && (
              <button
                onClick={cancelQueue}
                className="w-full py-2.5 rounded-full border border-[#DCDDD5] bg-white hover:bg-[#EEEDE6] text-xs font-semibold cursor-pointer"
              >
                Cancel search
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
