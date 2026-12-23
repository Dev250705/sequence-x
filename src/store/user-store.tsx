"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { MatchHistoryEntry } from "@/types/game";
import { BOARD_STYLES, applyTableThemeToDOM, getTableTheme } from "@/utils/themes";
import { CHALLENGE_LEVELS, computeLevelState } from "@/utils/progression";
import { DAILY_DAY7_FALLBACK_COINS, evaluateDailyRewardStatus, getTodayUtcKey } from "@/utils/daily-rewards";

export interface UserProfile {
  id: string;
  username: string;
  avatarId: string;
  coins: number;
  level: number;
  xp: number;
  gamesPlayed: number;
  gamesWon: number;
  sequencesMade: number;
  winnings: number;
  winStreak: number;
  welcomeBonusClaimed: boolean;
  activeCardBack: string;
  activeBoardTheme: string;
  activeBoardStyle: string;
  unlockedCardBacks: string[];
  unlockedBoardThemes: string[];
  unlockedBoardStyles: string[];
  matchHistory: MatchHistoryEntry[];
  lastSpinDate: string | null;
  lastDailyClaimDate: string | null;
  dailyStreakDay: number;
  dailyRewardBlocked?: boolean;
  lastTaskResetDate?: string | null;
  createdAt?: string;
  taskPracticeCount: number;
  taskSequencesCount: number;
  taskRefillCount: number;
  claimedTaskIds: number[];
  claimedMailIds: number[];
  completedLevels: number[];
}

export interface MatchRewardSummary {
  xpGained: number;
  bonusXp: number;
  bonusCoins: number;
  levelBonusCoins: number;
  prevLevel: number;
  newLevel: number;
  leveledUp: boolean;
  clearedLevel: number | null;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface DailyClaimResult {
  ok: boolean;
  error?: string;
  rewardCoins?: number;
  unlockedBoardName?: string;
}

interface SpinResult {
  ok: boolean;
  reward?: number;
  winnerIndex?: number;
  error?: string;
}

interface UserContextType {
  profile: UserProfile | null;
  isLoggedIn: boolean;
  isGuest: boolean;
  isLoading: boolean;
  loginAsGuest: (username: string, avatarId: string) => void;
  loginWithGoogle: (credential: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  claimWelcomeBonus: () => void;
  deductCoins: (amount: number) => boolean;
  startSponsorAd: () => Promise<AuthResult>;
  claimSponsorAd: () => Promise<AuthResult>;
  claimTournamentWin: () => Promise<AuthResult>;
  recordMatchResult: (
    won: boolean,
    coinsWon: number,
    sequencesCount: number,
    meta: {
      isSingleplayer: boolean;
      entry: MatchHistoryEntry;
      xpGained: number;
      challengeLevel?: number | null;
    }
  ) => MatchRewardSummary | null;
  updateUsername: (name: string) => Promise<AuthResult>;
  selectCardBack: (id: string) => void;
  selectBoardTheme: (id: string) => void;
  selectBoardStyle: (id: string) => void;
  unlockCardBack: (id: string, cost: number) => boolean;
  unlockBoardTheme: (id: string, cost: number) => boolean;
  unlockBoardStyle: (id: string, cost: number) => boolean;
  claimDailySpin: () => Promise<SpinResult>;
  claimDailyReward: (reward: number) => Promise<DailyClaimResult>;
  claimTask: (taskId: number, reward: number) => Promise<AuthResult>;
  claimMail: (mailId: number, reward: number) => Promise<AuthResult>;
}

const UserContext = createContext<UserContextType | null>(null);

export const calculateLevelFromCoins = (xp: number): number => {
  return computeLevelState(xp).level;
};

function createGuestProfile(username: string, avatarId: string): UserProfile {
  return {
    id: `guest-${Date.now()}`,
    username: username.trim() || "Guest",
    avatarId: avatarId || "spades",
    coins: 1000,
    level: 1,
    xp: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    sequencesMade: 0,
    winnings: 0,
    winStreak: 0,
    welcomeBonusClaimed: true,
    activeCardBack: "blue",
    activeBoardTheme: "emerald",
    activeBoardStyle: "classic",
    unlockedCardBacks: ["blue"],
    unlockedBoardThemes: ["emerald"],
    unlockedBoardStyles: ["classic"],
    matchHistory: [],
    lastSpinDate: null,
    lastDailyClaimDate: null,
    dailyStreakDay: 1,
    dailyRewardBlocked: false,
    lastTaskResetDate: getTodayUtcKey(),
    createdAt: new Date().toISOString(),
    taskPracticeCount: 0,
    taskSequencesCount: 0,
    taskRefillCount: 0,
    claimedTaskIds: [],
    claimedMailIds: [],
    completedLevels: [],
  };
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Restore ONLY authenticated server sessions (never guest data)
  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as { user: UserProfile | null };
          if (data.user) {
            setProfile(data.user);
            setIsGuest(false);
            applyTableThemeToDOM(getTableTheme(data.user.activeBoardTheme));
          } else {
            applyTableThemeToDOM(getTableTheme("emerald"));
          }
        }
      } catch {
        // Offline / server check fallback
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    applyTableThemeToDOM(getTableTheme(profile?.activeBoardTheme));
  }, [profile?.activeBoardTheme]);

  const syncServer = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{
      user?: UserProfile;
      reward?: number;
      winnerIndex?: number;
      rewardCoins?: number;
      unlockedBoardName?: string;
      error?: string;
    }> => {
      if (isGuest) return {};
      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          user?: UserProfile;
          reward?: number;
          winnerIndex?: number;
          rewardCoins?: number;
          unlockedBoardName?: string;
          error?: string;
        };
        if (res.ok && data.user) {
          setProfile(data.user);
          return {
            user: data.user,
            reward: data.reward,
            winnerIndex: data.winnerIndex,
            rewardCoins: data.rewardCoins,
            unlockedBoardName: data.unlockedBoardName,
          };
        }
        return { error: data.error || "Sync failed." };
      } catch {
        return { error: "Network error." };
      }
    },
    [isGuest]
  );

  // Guest login lives purely in-memory — nothing persisted across reloads
  const loginAsGuest = useCallback((username: string, avatarId: string) => {
    setProfile(createGuestProfile(username, avatarId));
    setIsGuest(true);
  }, []);

  const loginWithGoogle = useCallback(async (credential: string): Promise<AuthResult> => {
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || "Could not sign in with Google." };
      }
      setProfile(data.user);
      setIsGuest(false);
      return { ok: true };
    } catch {
      return { ok: false, error: "Unable to reach server." };
    }
  }, []);

  const logout = useCallback(async () => {
    if (!isGuest) {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    }
    setProfile(null);
    setIsGuest(false);
    applyTableThemeToDOM(getTableTheme("emerald"));
  }, [isGuest]);

  const claimWelcomeBonus = useCallback(() => {
    setProfile((prev) => {
      if (!prev || prev.welcomeBonusClaimed) return prev;
      const newCoins = prev.coins + 1500;
      return {
        ...prev,
        coins: newCoins,
        welcomeBonusClaimed: true,
      };
    });
    if (!isGuest) {
      void syncServer({ action: "claim_welcome" });
    }
  }, [isGuest, syncServer]);

  const deductCoins = useCallback(
    (amount: number): boolean => {
      if (amount <= 0) return true;
      if (!profile || profile.coins < amount) return false;
      const newCoins = profile.coins - amount;
      setProfile({
        ...profile,
        coins: newCoins,
      });
      if (!isGuest) {
        void syncServer({ action: "deduct_coins", amount });
      }
      return true;
    },
    [profile, isGuest, syncServer]
  );

  const startSponsorAd = useCallback(async (): Promise<AuthResult> => {
    if (isGuest) return { ok: true };
    const res = await syncServer({ action: "start_ad" });
    if (res.error) return { ok: false, error: res.error };
    return { ok: true };
  }, [isGuest, syncServer]);

  const claimSponsorAd = useCallback(async (): Promise<AuthResult> => {
    if (!profile) return { ok: false, error: "Sign in first." };
    if (isGuest) {
      const newCoins = profile.coins + 500;
      setProfile({
        ...profile,
        coins: newCoins,
        taskRefillCount: Math.max(profile.taskRefillCount, 1),
      });
      return { ok: true };
    }
    const res = await syncServer({ action: "claim_ad" });
    if (res.error) return { ok: false, error: res.error };
    return { ok: true };
  }, [profile, isGuest, syncServer]);

  const claimTournamentWin = useCallback(async (): Promise<AuthResult> => {
    if (!profile) return { ok: false, error: "Sign in first." };
    if (isGuest) {
      const newCoins = profile.coins + 10000;
      const backs = profile.unlockedCardBacks.includes("gold")
        ? profile.unlockedCardBacks
        : [...profile.unlockedCardBacks, "gold"];
      setProfile({
        ...profile,
        coins: newCoins,
        unlockedCardBacks: backs,
        activeCardBack: "gold",
      });
      return { ok: true };
    }
    const res = await syncServer({ action: "claim_tournament_win" });
    if (res.error) return { ok: false, error: res.error };
    return { ok: true };
  }, [profile, isGuest, syncServer]);

  const recordMatchResult = useCallback(
    (
      won: boolean,
      coinsWon: number,
      sequencesCount: number,
      meta: {
        isSingleplayer: boolean;
        entry: MatchHistoryEntry;
        xpGained: number;
        challengeLevel?: number | null;
      }
    ): MatchRewardSummary | null => {
      if (!profile) return null;

      const prevLevel = computeLevelState(profile.xp).level;
      const existingCompleted = Array.isArray(profile.completedLevels)
        ? profile.completedLevels
        : [];
      const stage =
        won && meta.challengeLevel
          ? CHALLENGE_LEVELS.find((l) => l.level === meta.challengeLevel)
          : undefined;
      const isFirstClear = !!stage && !existingCompleted.includes(stage.level);
      const bonusCoins = isFirstClear && stage ? stage.rewardCoins : 0;
      const bonusXp = isFirstClear && stage ? stage.rewardXp : 0;
      const totalXpGained = meta.xpGained + bonusXp;
      const nextXp = profile.xp + totalXpGained;
      const newLevel = computeLevelState(nextXp).level;
      let levelBonusCoins = 0;
      for (let lv = prevLevel + 1; lv <= newLevel; lv++) {
        levelBonusCoins += lv * 500;
      }

      const nextCompleted = isFirstClear && stage
        ? [...existingCompleted, stage.level]
        : existingCompleted;
      const newCoins = profile.coins + coinsWon + bonusCoins + levelBonusCoins;

      setProfile((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          coins: newCoins,
          xp: nextXp,
          level: newLevel,
          gamesPlayed: prev.gamesPlayed + 1,
          gamesWon: won ? prev.gamesWon + 1 : prev.gamesWon,
          sequencesMade: prev.sequencesMade + sequencesCount,
          winnings: prev.winnings + coinsWon,
          winStreak: won ? prev.winStreak + 1 : 0,
          taskPracticeCount: meta.isSingleplayer
            ? prev.taskPracticeCount + 1
            : prev.taskPracticeCount,
          taskSequencesCount: prev.taskSequencesCount + sequencesCount,
          matchHistory: [meta.entry, ...prev.matchHistory].slice(0, 30),
          completedLevels: nextCompleted,
        };
      });

      if (!isGuest) {
        void syncServer({
          action: "record_match",
          won,
          coinsWon,
          sequencesCount,
          xpGained: meta.xpGained,
          challengeLevel: meta.challengeLevel ?? null,
          isSingleplayer: meta.isSingleplayer,
          entry: meta.entry,
        });
      }

      return {
        xpGained: totalXpGained,
        bonusXp,
        bonusCoins,
        levelBonusCoins,
        prevLevel,
        newLevel,
        leveledUp: newLevel > prevLevel,
        clearedLevel: isFirstClear && stage ? stage.level : null,
      };
    },
    [profile, isGuest, syncServer]
  );

  const updateUsername = useCallback(
    async (name: string): Promise<AuthResult> => {
      const clean = name.trim();
      if (!clean) return { ok: false, error: "Name cannot be empty." };
      if (isGuest) {
        setProfile((prev) => (prev ? { ...prev, username: clean } : null));
        return { ok: true };
      }
      const res = await syncServer({ action: "update_username", username: clean });
      if (res.error) return { ok: false, error: res.error };
      return { ok: true };
    },
    [isGuest, syncServer]
  );

  const selectCardBack = useCallback(
    (id: string) => {
      setProfile((prev) => (prev ? { ...prev, activeCardBack: id } : null));
      if (!isGuest) {
        void syncServer({ action: "select_card_back", id });
      }
    },
    [isGuest, syncServer]
  );

  const selectBoardTheme = useCallback(
    (id: string) => {
      setProfile((prev) => (prev ? { ...prev, activeBoardTheme: id } : null));
      if (!isGuest) {
        void syncServer({ action: "select_board_theme", id });
      }
    },
    [isGuest, syncServer]
  );

  const selectBoardStyle = useCallback(
    (id: string) => {
      setProfile((prev) => (prev ? { ...prev, activeBoardStyle: id } : null));
      if (!isGuest) {
        void syncServer({ action: "select_board_style", id });
      }
    },
    [isGuest, syncServer]
  );

  const unlockCardBack = useCallback(
    (id: string, cost: number): boolean => {
      if (!profile) return false;
      if (profile.unlockedCardBacks.includes(id)) {
        selectCardBack(id);
        return true;
      }
      if (profile.coins < cost) return false;
      const newCoins = profile.coins - cost;
      setProfile({
        ...profile,
        coins: newCoins,
        unlockedCardBacks: [...profile.unlockedCardBacks, id],
        activeCardBack: id,
      });
      if (!isGuest) {
        void syncServer({ action: "unlock_card_back", id });
      }
      return true;
    },
    [profile, isGuest, selectCardBack, syncServer]
  );

  const unlockBoardTheme = useCallback(
    (id: string, cost: number): boolean => {
      if (!profile) return false;
      if (profile.unlockedBoardThemes.includes(id)) {
        selectBoardTheme(id);
        return true;
      }
      if (profile.coins < cost) return false;
      const newCoins = profile.coins - cost;
      setProfile({
        ...profile,
        coins: newCoins,
        unlockedBoardThemes: [...profile.unlockedBoardThemes, id],
        activeBoardTheme: id,
      });
      if (!isGuest) {
        void syncServer({ action: "unlock_board_theme", id });
      }
      return true;
    },
    [profile, isGuest, selectBoardTheme, syncServer]
  );

  const unlockBoardStyle = useCallback(
    (id: string, cost: number): boolean => {
      if (!profile) return false;
      const owned = Array.isArray(profile.unlockedBoardStyles)
        ? profile.unlockedBoardStyles
        : ["classic"];
      if (owned.includes(id)) {
        selectBoardStyle(id);
        return true;
      }
      if (profile.coins < cost) return false;
      const newCoins = profile.coins - cost;
      setProfile({
        ...profile,
        coins: newCoins,
        unlockedBoardStyles: [...owned, id],
        activeBoardStyle: id,
      });
      if (!isGuest) {
        void syncServer({ action: "unlock_board_style", id });
      }
      return true;
    },
    [profile, isGuest, selectBoardStyle, syncServer]
  );

  const claimDailySpin = useCallback(async (): Promise<SpinResult> => {
    if (!profile) return { ok: false, error: "Sign in first." };
    const today = getTodayUtcKey();
    if (profile.lastSpinDate === today) {
      return { ok: false, error: "You already spun today." };
    }
    if (isGuest) {
      const wheelValues = [100, 1000, 250, 500, 750, 5000, 1500, 2500];
      const winnerIdx = Math.floor(Math.random() * wheelValues.length);
      const reward = wheelValues[winnerIdx];
      const newCoins = profile.coins + reward;
      setProfile({
        ...profile,
        coins: newCoins,
        lastSpinDate: today,
      });
      return { ok: true, reward, winnerIndex: winnerIdx };
    }
    const res = await syncServer({ action: "claim_spin" });
    if (res.error) return { ok: false, error: res.error };
    return { ok: true, reward: res.reward, winnerIndex: res.winnerIndex };
  }, [profile, isGuest, syncServer]);

  const claimDailyReward = useCallback(
    async (reward: number): Promise<DailyClaimResult> => {
      if (!profile) return { ok: false, error: "Sign in first." };
      const dailyStatus = evaluateDailyRewardStatus({
        lastDailyClaimDate: profile.lastDailyClaimDate,
        dailyStreakDay: profile.dailyStreakDay,
        createdAt: profile.createdAt,
      });
      if (dailyStatus.alreadyClaimedToday) {
        return { ok: false, error: "Already claimed today." };
      }
      const today = getTodayUtcKey();
      const claimDay = dailyStatus.streakDay;
      if (isGuest) {
        if (claimDay === 7) {
          const ownedStyles = Array.isArray(profile.unlockedBoardStyles)
            ? profile.unlockedBoardStyles
            : ["classic"];
          const nextLocked = BOARD_STYLES.find(
            (s) => s.cost > 0 && !ownedStyles.includes(s.id)
          );
          if (nextLocked) {
            setProfile({
              ...profile,
              unlockedBoardStyles: [...ownedStyles, nextLocked.id],
              activeBoardStyle: nextLocked.id,
              lastDailyClaimDate: today,
              dailyStreakDay: 1,
            });
            return { ok: true, rewardCoins: 0, unlockedBoardName: nextLocked.name };
          }
          setProfile({
            ...profile,
            coins: profile.coins + DAILY_DAY7_FALLBACK_COINS,
            lastDailyClaimDate: today,
            dailyStreakDay: 1,
          });
          return { ok: true, rewardCoins: DAILY_DAY7_FALLBACK_COINS };
        }
        const newCoins = profile.coins + reward;
        setProfile({
          ...profile,
          coins: newCoins,
          lastDailyClaimDate: today,
          dailyStreakDay: claimDay + 1,
        });
        return { ok: true, rewardCoins: reward };
      }
      const res = await syncServer({ action: "claim_daily" });
      if (res.error) return { ok: false, error: res.error };
      return {
        ok: true,
        rewardCoins: res.rewardCoins ?? reward,
        unlockedBoardName: res.unlockedBoardName,
      };
    },
    [profile, isGuest, syncServer]
  );

  const claimTask = useCallback(
    async (taskId: number, reward: number): Promise<AuthResult> => {
      if (!profile) return { ok: false };
      if (profile.claimedTaskIds.includes(taskId)) return { ok: false };
      if (isGuest) {
        const newCoins = profile.coins + reward;
        setProfile({
          ...profile,
          coins: newCoins,
          claimedTaskIds: [...profile.claimedTaskIds, taskId],
        });
        return { ok: true };
      }
      const res = await syncServer({ action: "claim_task", taskId });
      if (res.error) return { ok: false, error: res.error };
      return { ok: true };
    },
    [profile, isGuest, syncServer]
  );

  const claimMail = useCallback(
    async (mailId: number, reward: number): Promise<AuthResult> => {
      if (!profile) return { ok: false };
      if (profile.claimedMailIds.includes(mailId)) return { ok: false };
      if (isGuest) {
        const newCoins = profile.coins + reward;
        setProfile({
          ...profile,
          coins: newCoins,
          claimedMailIds: [...profile.claimedMailIds, mailId],
        });
        return { ok: true };
      }
      const res = await syncServer({ action: "claim_mail", mailId });
      if (res.error) return { ok: false, error: res.error };
      return { ok: true };
    },
    [profile, isGuest, syncServer]
  );

  return (
    <UserContext.Provider
      value={{
        profile,
        isLoggedIn: !!profile,
        isGuest,
        isLoading,
        loginAsGuest,
        loginWithGoogle,
        logout,
        claimWelcomeBonus,
        deductCoins,
        startSponsorAd,
        claimSponsorAd,
        claimTournamentWin,
        recordMatchResult,
        updateUsername,
        selectCardBack,
        selectBoardTheme,
        selectBoardStyle,
        unlockCardBack,
        unlockBoardTheme,
        unlockBoardStyle,
        claimDailySpin,
        claimDailyReward,
        claimTask,
        claimMail,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
