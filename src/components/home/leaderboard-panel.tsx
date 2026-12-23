"use client";

import { useState, useEffect } from "react";
import { Loader2, Trophy, X } from "lucide-react";
import { useUser } from "@/store/user-store";

interface LeaderboardRow {
  rank: number;
  username: string;
  avatarId: string;
  gamesWon: number;
  gamesPlayed: number;
  sequencesMade: number;
  coins: number;
}

const SUIT_ICON: Record<string, { char: string; ink: string }> = {
  spades: { char: "♠", ink: "#16181A" },
  hearts: { char: "♥", ink: "#CF2323" },
  diamonds: { char: "♦", ink: "#CF2323" },
  clubs: { char: "♣", ink: "#16181A" },
};

interface LeaderboardPanelProps {
  onClose?: () => void;
}

export function LeaderboardPanel({ onClose }: LeaderboardPanelProps) {
  const { profile, isGuest } = useUser();
  const [entries, setEntries] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/leaderboard", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as { entries: LeaderboardRow[] };
          setEntries(data.entries || []);
        }
      } catch {
        // Ignore network errors
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="w-full max-w-lg rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 sm:p-6 space-y-4 animate-modal-in">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Leaderboard</h1>
          <p className="text-xs text-[#56635E] mt-0.5">
            {isGuest
              ? "Sign in with an account to appear on the rankings."
              : "Top SequenceX players ranked by wins and sequences."}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-8 h-8 rounded-xl bg-[#E5BE5C]/25 text-[#8A650F] flex items-center justify-center">
            <Trophy className="w-4 h-4" />
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#56635E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading rankings…
        </div>
      ) : entries.length === 0 ? (
        <div className="py-12 text-center rounded-xl bg-white border border-[#E1E2DC] px-4 space-y-1">
          <p className="text-sm font-semibold text-[#16231E]">No ranked players yet</p>
          <p className="text-xs text-[#56635E]">
            Create an account and win a match to claim the #1 spot.
          </p>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-[360px] overflow-y-auto paper-scroll pr-0.5">
          {entries.map((row) => {
            const isYou = !isGuest && profile?.username.toLowerCase() === row.username.toLowerCase();
            const suit = SUIT_ICON[row.avatarId] || SUIT_ICON.spades;
            return (
              <div
                key={`${row.rank}-${row.username}`}
                className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 border ${
                  isYou
                    ? "bg-[#123D30]/[0.06] border-[#123D30]/40"
                    : "bg-white border-[#E1E2DC]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 text-center text-xs font-mono font-bold tabular-nums shrink-0 ${
                      row.rank <= 3 ? "text-[#8A650F]" : "text-[#7D8A84]"
                    }`}
                  >
                    #{row.rank}
                  </span>
                  <span
                    className="w-7 h-7 rounded-full bg-[#F7F6F1] border border-[#E1E2DC] flex items-center justify-center text-sm shrink-0"
                    style={{ color: suit.ink }}
                  >
                    {suit.char}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate leading-tight">
                      {row.username}
                      {isYou && <span className="text-xs font-normal text-[#14965A]"> (you)</span>}
                    </p>
                    <p className="text-[11px] text-[#56635E] font-mono tabular-nums mt-0.5">
                      {row.sequencesMade} seq · {row.gamesPlayed} played
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-bold font-mono tabular-nums text-[#16231E]">
                    {row.gamesWon} wins
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[#56635E]">
                    {row.coins.toLocaleString()} coins
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
