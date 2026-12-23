"use client";

import { useState } from "react";
import { useUser } from "@/store/user-store";
import { useNavigation } from "@/store/navigation-store";
import { useToast } from "@/components/ui/toast";
import { ArrowLeft, Plus, X, Pencil, ShieldCheck, UserX, LogOut } from "lucide-react";
import { audioEngine } from "@/utils/audio-engine";
import { computeLevelState, getRankForLevel } from "@/utils/progression";
import { BrandMark } from "./brand-mark";

export default function ProfileScreen() {
  const { profile, isGuest, updateUsername, logout } = useUser();
  const { goBack, navigateTo } = useNavigation();
  const { showToast } = useToast();

  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState("");

  const username = profile?.username || "Guest";
  const coins = profile?.coins ?? 0;
  const levelState = computeLevelState(profile?.xp ?? 0);
  const rank = getRankForLevel(levelState.level);
  const historyLogs = profile?.matchHistory || [];

  const stats = [
    { label: "Games played", value: (profile?.gamesPlayed ?? 0).toString() },
    { label: "Games won", value: (profile?.gamesWon ?? 0).toString() },
    { label: "Sequences", value: (profile?.sequencesMade ?? 0).toString() },
    { label: "Win streak", value: (profile?.winStreak ?? 0).toString() },
  ];

  const handleOpenStore = () => {
    audioEngine.playClick();
    sessionStorage.setItem("home_active_tab", "store");
    navigateTo("home");
  };

  const handleSignOut = async () => {
    audioEngine.playClick();
    await logout();
    navigateTo("guest-login");
  };

  return (
    <div className="min-h-dvh felt-canvas flex flex-col items-center p-3 sm:p-6 select-none pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-lg flex items-center justify-between gap-2 mb-5 sm:mb-6">
        <button
          onClick={() => {
            audioEngine.playClick();
            goBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/25 hover:bg-black/35 border border-white/12 px-3 py-1.5 text-xs font-medium text-white cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <BrandMark size="sm" compactOnMobile />
        <button
          onClick={handleOpenStore}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/25 border border-white/12 pl-3 pr-1 py-1 text-xs font-mono font-semibold text-[#E5BE5C] tabular-nums cursor-pointer"
        >
          {coins.toLocaleString()}
          <span className="w-5 h-5 rounded-full bg-[#E5BE5C] text-[#13211B] flex items-center justify-center">
            <Plus className="w-3 h-3 stroke-[2.75]" />
          </span>
        </button>
      </div>

      <div className="w-full max-w-lg rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 sm:p-6 space-y-5 animate-modal-in">
        {/* Identity header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#123D30] text-[#E5BE5C] flex items-center justify-center text-xl font-bold shrink-0">
              {username.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight truncate leading-tight">{username}</h1>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ backgroundColor: rank.badgeBg, color: rank.badgeInk }}
                >
                  {rank.name} · Lvl {levelState.level}
                </span>
                <span className="text-xs text-[#56635E] font-mono tabular-nums">
                  {coins.toLocaleString()} coins
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              audioEngine.playClick();
              setEditName(username);
              setShowEditModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCDDD5] bg-white hover:border-[#123D30] px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors shrink-0"
          >
            <Pencil className="w-3 h-3" />
            Edit name
          </button>
        </div>

        {/* Account vs Guest status strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 border text-xs ${
            isGuest
              ? "bg-[#E5BE5C]/14 border-[#D4A842]/40 text-[#5C440C]"
              : "bg-[#14965A]/10 border-[#14965A]/25 text-[#0E5D38]"
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {isGuest ? (
              <>
                <UserX className="w-4 h-4 shrink-0" />
                Guest session — progress resets on refresh
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Account saved securely on server
              </>
            )}
          </span>
          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-1 font-semibold underline cursor-pointer shrink-0"
          >
            {isGuest ? (
              "Sign in"
            ) : (
              <>
                <LogOut className="w-3 h-3" />
                Sign out
              </>
            )}
          </button>
        </div>

        {/* XP Progress bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#56635E]">
            <span>Level {levelState.level} progress</span>
            <span className="font-mono tabular-nums">
              {levelState.currentXp} / {levelState.nextXp} XP
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#E3E4DD] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#123D30] transition-all duration-300"
              style={{ width: `${levelState.progressPct}%` }}
            />
          </div>
        </div>

        {/* 4-metric grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl bg-white border border-[#E1E2DC] p-3">
              <p className="text-[11px] font-medium text-[#56635E]">{s.label}</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">{s.value}</p>
            </div>
          ))}
        </div>

        {/* Recent Matches */}
        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold text-[#56635E]">Recent matches</h2>
          {historyLogs.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#E1E2DC] p-6 text-center text-xs text-[#56635E]">
              No matches played yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-[260px] overflow-y-auto paper-scroll pr-0.5">
              {historyLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl bg-white border border-[#E1E2DC] px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">vs {log.opponent}</p>
                    <p className="text-[11px] text-[#56635E] tabular-nums mt-0.5">
                      {log.date} · {log.time} · {log.sequences} seq
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-xs font-semibold ${
                        log.result === "WON" ? "text-[#14965A]" : "text-[#D63838]"
                      }`}
                    >
                      {log.result === "WON" ? "Won" : "Lost"}
                    </span>
                    {log.wager > 0 && (
                      <p className="text-[11px] font-mono tabular-nums text-[#56635E]">
                        {log.coinsDiff >= 0 ? `+${log.coinsDiff}` : log.coinsDiff}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Name Modal */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
          onClick={() => setShowEditModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-5 space-y-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-tight">Edit display name</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              maxLength={18}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Display name"
              className="w-full rounded-xl bg-white border border-[#DCDDD5] focus:border-[#123D30] px-3.5 py-2.5 text-sm font-medium outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 rounded-full border border-[#DCDDD5] bg-white text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const res = await updateUsername(editName);
                  if (!res.ok) {
                    showToast(res.error || "Invalid name.", "error");
                    return;
                  }
                  audioEngine.playClick();
                  setShowEditModal(false);
                  showToast("Display name updated.", "success");
                }}
                className="px-5 py-2 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
