"use client";

import { X } from "lucide-react";

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export function HowToPlayModal({ open, onClose }: HowToPlayModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-to-play-title"
        className="w-full max-w-md rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-6 max-h-[84vh] flex flex-col animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-[#E1E2DC] shrink-0">
          <div>
            <h2 id="how-to-play-title" className="text-lg font-bold tracking-tight">How to play</h2>
            <p className="text-xs text-[#56635E] mt-0.5">
              Single 52-card deck Sequence rules
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close rules"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto paper-scroll py-4 space-y-4 text-sm leading-relaxed text-[#2D3B35]">
          <section>
            <h3 className="font-semibold text-[#16231E] mb-1">Objective</h3>
            <p className="text-[13px] text-[#4E5C56]">
              Line up <strong>5 chips</strong> of your color in a straight row horizontally,
              vertically, or diagonally. Two-player games and teams need{" "}
              <strong>2 sequences</strong> to win; three-player games need{" "}
              <strong>1 sequence</strong>.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-[#16231E] mb-1">Cards and board spaces</h3>
            <p className="text-[13px] text-[#4E5C56]">
              The game uses a single standard 52-card deck. For 2 players, each player is dealt
              7 cards and the remaining 38 stay in the draw pile. Played cards go into the discard
              pile, and whenever the draw pile runs out, those discarded cards are reshuffled back
              in and reused. Select a card in your hand to dim non-matching spaces and highlight
              its two open spots.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-[#16231E] mb-1.5">Special Jacks</h3>
            <div className="space-y-2 text-[13px]">
              <div className="flex items-start gap-2.5 rounded-xl bg-white border border-[#E1E2DC] p-3">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#14965A] mt-1.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#16231E]">
                    Two-eyed Jacks (J♦, J♣) — Wild
                  </p>
                  <p className="text-[#4E5C56] text-xs mt-0.5">
                    Place your chip on any empty, non-corner space on the board.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-white border border-[#E1E2DC] p-3">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#D63838] mt-1.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#16231E]">
                    One-eyed Jacks (J♠, J♥) — Remove
                  </p>
                  <p className="text-[#4E5C56] text-xs mt-0.5">
                    Remove any opponent chip that is not already locked inside a completed
                    sequence.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h3 className="font-semibold text-[#16231E] mb-1">Corner spaces</h3>
            <p className="text-[13px] text-[#4E5C56]">
              The four gold-star corners are wild free spaces for every player. You only need
              four of your own chips in line with a corner to finish a sequence.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-[#16231E] mb-1">Optional boosters</h3>
            <p className="text-[13px] text-[#4E5C56]">
              Use <strong>Joker</strong> to place on any empty spot, <strong>Hint</strong> to
              outline all playable spaces for your hand, or <strong>Swap</strong> to trade a
              selected card for a fresh draw.
            </p>
          </section>
        </div>

        <div className="pt-3 border-t border-[#E1E2DC] flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
