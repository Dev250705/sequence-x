"use client";

import { useState } from "react";
import { Check, Lock, X } from "lucide-react";
import { useUser } from "@/store/user-store";
import { useToast } from "@/components/ui/toast";
import { BOARD_STYLES, TABLE_THEMES } from "@/utils/themes";
import { audioEngine } from "@/utils/audio-engine";

interface TableThemePickerProps {
  open: boolean;
  onClose: () => void;
}

export function TableThemePicker({ open, onClose }: TableThemePickerProps) {
  const {
    profile,
    selectBoardTheme,
    unlockBoardTheme,
    selectBoardStyle,
    unlockBoardStyle,
  } = useUser();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"style" | "felt">("style");

  if (!open) return null;

  const activeThemeId = profile?.activeBoardTheme || "emerald";
  const unlockedThemeIds = profile?.unlockedBoardThemes || ["emerald"];
  const activeStyleId = profile?.activeBoardStyle || "classic";
  const unlockedStyleIds = profile?.unlockedBoardStyles || ["classic"];
  const coins = profile?.coins ?? 0;

  const handlePickTheme = (id: string, cost: number, name: string) => {
    const isUnlocked = cost === 0 || unlockedThemeIds.includes(id);
    if (isUnlocked) {
      audioEngine.playClick();
      selectBoardTheme(id);
      showToast(`Table switched to ${name}`, "success");
      return;
    }
    if (unlockBoardTheme(id, cost)) {
      audioEngine.playCoin();
      showToast(`Unlocked ${name}`, "success");
    } else {
      audioEngine.playError();
      showToast(`Need ${cost.toLocaleString()} coins to unlock ${name}`, "error");
    }
  };

  const handlePickStyle = (id: string, cost: number, name: string) => {
    const isUnlocked = cost === 0 || unlockedStyleIds.includes(id);
    if (isUnlocked) {
      audioEngine.playClick();
      selectBoardStyle(id);
      showToast(`Board style set to ${name}`, "success");
      return;
    }
    if (unlockBoardStyle(id, cost)) {
      audioEngine.playCoin();
      showToast(`Unlocked ${name} board style`, "success");
    } else {
      audioEngine.playError();
      showToast(`Need ${cost.toLocaleString()} coins to unlock ${name}`, "error");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="table-theme-title"
        className="w-full max-w-sm rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 animate-modal-in space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 id="table-theme-title" className="text-lg font-bold tracking-tight">
              Board &amp; table
            </h2>
            <p className="text-xs text-[#56635E] mt-0.5 font-mono tabular-nums">
              Balance: {coins.toLocaleString()} coins
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close board customizer"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 2-tab switch */}
        <div className="grid grid-cols-2 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
          {[
            { id: "style" as const, label: "Board style" },
            { id: "felt" as const, label: "Table colour" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => {
                audioEngine.playClick();
                setTab(item.id);
              }}
              className={`py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                tab === item.id
                  ? "bg-[#123D30] text-white"
                  : "bg-white text-[#4A5751] hover:bg-[#EEEDE6]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "style" ? (
          <div className="space-y-2 max-h-[300px] overflow-y-auto paper-scroll pr-0.5">
            {BOARD_STYLES.map((style) => {
              const isActive = activeStyleId === style.id;
              const isUnlocked = style.cost === 0 || unlockedStyleIds.includes(style.id);
              return (
                <button
                  key={style.id}
                  onClick={() => handlePickStyle(style.id, style.cost, style.name)}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 border text-left transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#123D30] bg-[#123D30]/[0.06]"
                      : "border-[#E1E2DC] bg-white hover:border-[#BFC4BC]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    {/* Live mini board preview */}
                    <span
                      className="w-10 h-8 rounded-[5px] p-[2px] grid grid-cols-2 gap-[1.5px] shrink-0"
                      style={{
                        backgroundColor: style.bezelBg === "var(--table-bezel)" ? "#0C2920" : style.bezelBg,
                        boxShadow: `inset 0 0 0 1px ${style.bezelRing}`,
                      }}
                    >
                      <span
                        className="rounded-[2px] flex items-center justify-center text-[6px]"
                        style={{ backgroundColor: style.cornerBg, color: style.cornerStar }}
                      >
                        ★
                      </span>
                      <span
                        className="rounded-[2px]"
                        style={{ backgroundColor: style.tileBg }}
                      />
                      <span
                        className="rounded-[2px]"
                        style={{ backgroundColor: style.tileBg }}
                      />
                      <span
                        className="rounded-[2px] flex items-center justify-center text-[6px] font-bold"
                        style={{
                          backgroundColor: style.tileBg,
                          color: style.isDarkTile ? "#F06464" : "#CF2323",
                        }}
                      >
                        ♥
                      </span>
                    </span>

                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight truncate">
                        {style.name}
                      </span>
                      <span className="block text-[11px] text-[#56635E] truncate">
                        {style.description}
                      </span>
                    </span>
                  </span>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#123D30] shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      Active
                    </span>
                  ) : isUnlocked ? (
                    <span className="text-xs font-medium text-[#56635E] shrink-0">Use</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A5B14] font-mono shrink-0">
                      <Lock className="w-3 h-3" />
                      {style.cost.toLocaleString()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto paper-scroll pr-0.5">
            {TABLE_THEMES.map((theme) => {
              const isActive = activeThemeId === theme.id;
              const isUnlocked = theme.cost === 0 || unlockedThemeIds.includes(theme.id);
              return (
                <button
                  key={theme.id}
                  onClick={() => handlePickTheme(theme.id, theme.cost, theme.name)}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 border text-left transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#123D30] bg-[#123D30]/[0.06]"
                      : "border-[#E1E2DC] bg-white hover:border-[#BFC4BC]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="w-7 h-7 rounded-full border border-black/15 shrink-0 shadow-inner"
                      style={{ backgroundColor: theme.swatch }}
                    />
                    <span>
                      <span className="block text-sm font-semibold leading-tight">
                        {theme.name}
                      </span>
                      <span className="block text-xs text-[#56635E] font-mono">
                        {theme.swatch}
                      </span>
                    </span>
                  </span>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#123D30]">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      Active
                    </span>
                  ) : isUnlocked ? (
                    <span className="text-xs font-medium text-[#56635E]">Use</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A5B14] font-mono">
                      <Lock className="w-3 h-3" />
                      {theme.cost.toLocaleString()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
