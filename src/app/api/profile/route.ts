import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/server/auth";
import { findUserById, toPublicUser, updateUser } from "@/lib/server/db";
import type { MatchHistoryEntry } from "@/types/game";
import { BOARD_STYLES, CARD_BACK_THEMES, TABLE_THEMES } from "@/utils/themes";
import { CHALLENGE_LEVELS, computeLevelState } from "@/utils/progression";
import {
  DAILY_CALENDAR_REWARDS,
  DAILY_DAY7_FALLBACK_COINS,
  evaluateDailyRewardStatus,
  getDailyTasksForDate,
  getTodayUtcKey,
} from "@/utils/daily-rewards";

export const dynamic = "force-dynamic";

const USERNAME_RE = /^[a-zA-Z0-9_ ]{3,18}$/;
const SPIN_REWARDS = [100, 1000, 250, 500, 750, 5000, 1500, 2500];
const SPONSOR_AD_REWARD = 500;
const SPONSOR_AD_MIN_MS = 14000; // 14s server grace for 15s ad
const SPONSOR_AD_COOLDOWN_MS = 30000;
const SPONSOR_AD_MAX_PER_DAY = 10;
const MATCH_COOLDOWN_MS = 10000;
const TOURNAMENT_PRIZE_COINS = 10000;
const MAIL_REWARDS: Record<number, number> = { 1: 500, 2: 0 };

type ProfileAction =
  | { action: "update_username"; username: string }
  | { action: "claim_welcome" }
  | { action: "start_ad" }
  | { action: "claim_ad" }
  | { action: "claim_tournament_win" }
  | { action: "deduct_coins"; amount: number }
  | { action: "select_card_back"; id: string }
  | { action: "select_board_theme"; id: string }
  | { action: "select_board_style"; id: string }
  | { action: "unlock_card_back"; id: string }
  | { action: "unlock_board_theme"; id: string }
  | { action: "unlock_board_style"; id: string }
  | {
      action: "record_match";
      won: boolean;
      coinsWon: number;
      sequencesCount: number;
      xpGained: number;
      challengeLevel?: number | null;
      isSingleplayer: boolean;
      entry: MatchHistoryEntry;
    }
  | { action: "claim_spin" }
  | { action: "claim_daily" }
  | { action: "claim_task"; taskId: number }
  | { action: "claim_mail"; mailId: number };

export async function PATCH(request: NextRequest) {
  const userId = getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const existing = await findUserById(userId);
  if (!existing) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as ProfileAction;
    let errorMsg: string | null = null;
    let errorStatus = 400;
    let spinRewardResult: number | undefined;
    let spinIndexResult: number | undefined;
    let dailyRewardCoins: number | undefined;
    let dailyUnlockedBoard: string | undefined;

    const updated = await updateUser(userId, (u) => {
      // Automatically reset daily task progress & claims every new IST day
      const currentIstDay = getTodayUtcKey();
      if (u.lastTaskResetDate !== currentIstDay) {
        u.lastTaskResetDate = currentIstDay;
        u.taskPracticeCount = 0;
        u.taskSequencesCount = 0;
        u.taskRefillCount = 0;
        u.claimedTaskIds = [];
      }

      switch (body.action) {
        case "update_username": {
          const clean = (body.username || "").trim();
          if (!USERNAME_RE.test(clean)) {
            errorMsg = "Username must be 3–18 letters, numbers, spaces, or underscores.";
            return;
          }
          u.username = clean;
          break;
        }
        case "claim_welcome": {
          if (u.welcomeBonusClaimed) return;
          u.welcomeBonusClaimed = true;
          u.coins += 1500;
          break;
        }
        case "start_ad": {
          const now = Date.now();
          const today = getTodayUtcKey(now);
          const todayCount = u.lastAdDate === today ? u.adClaimsToday || 0 : 0;
          if (todayCount >= SPONSOR_AD_MAX_PER_DAY) {
            errorMsg = "Daily sponsor ad limit reached. Come back tomorrow!";
            errorStatus = 429;
            return;
          }
          if (u.lastAdClaimedAt && now - u.lastAdClaimedAt < SPONSOR_AD_COOLDOWN_MS) {
            const waitSec = Math.ceil((SPONSOR_AD_COOLDOWN_MS - (now - u.lastAdClaimedAt)) / 1000);
            errorMsg = `Please wait ${waitSec}s before watching another ad.`;
            errorStatus = 429;
            return;
          }
          u.adStartedAt = now;
          break;
        }
        case "claim_ad": {
          const now = Date.now();
          const today = getTodayUtcKey(now);
          const todayCount = u.lastAdDate === today ? u.adClaimsToday || 0 : 0;
          if (todayCount >= SPONSOR_AD_MAX_PER_DAY) {
            errorMsg = "Daily sponsor ad limit reached.";
            errorStatus = 429;
            return;
          }
          if (!u.adStartedAt || now - u.adStartedAt < SPONSOR_AD_MIN_MS) {
            errorMsg = "Please finish the full 15-second ad before claiming.";
            return;
          }
          u.adStartedAt = null;
          u.lastAdClaimedAt = now;
          u.lastAdDate = today;
          u.adClaimsToday = todayCount + 1;
          u.coins += SPONSOR_AD_REWARD;
          u.taskRefillCount = Math.max(u.taskRefillCount, 1);
          break;
        }
        case "claim_tournament_win": {
          const now = Date.now();
          if (u.lastMatchRecordedAt && now - u.lastMatchRecordedAt < 5000) {
            errorMsg = "Prize already processed.";
            errorStatus = 429;
            return;
          }
          u.lastMatchRecordedAt = now;
          u.coins += TOURNAMENT_PRIZE_COINS;
          if (!u.unlockedCardBacks.includes("gold")) {
            u.unlockedCardBacks.push("gold");
          }
          u.activeCardBack = "gold";
          break;
        }
        case "deduct_coins": {
          const amt = Math.floor(Number(body.amount) || 0);
          if (amt < 0 || amt > u.coins || amt > 50000) {
            errorMsg = "Insufficient coins.";
            return;
          }
          u.coins -= amt;
          break;
        }
        case "select_card_back": {
          if (u.unlockedCardBacks.includes(body.id)) {
            u.activeCardBack = body.id;
          }
          break;
        }
        case "select_board_theme": {
          if (u.unlockedBoardThemes.includes(body.id)) {
            u.activeBoardTheme = body.id;
          }
          break;
        }
        case "select_board_style": {
          if (!Array.isArray(u.unlockedBoardStyles)) u.unlockedBoardStyles = ["classic"];
          if (u.unlockedBoardStyles.includes(body.id)) {
            u.activeBoardStyle = body.id;
          }
          break;
        }
        case "unlock_board_style": {
          const style = BOARD_STYLES.find((s) => s.id === body.id);
          if (!style) {
            errorMsg = "Board style not found.";
            return;
          }
          if (!Array.isArray(u.unlockedBoardStyles)) u.unlockedBoardStyles = ["classic"];
          if (u.unlockedBoardStyles.includes(style.id)) {
            u.activeBoardStyle = style.id;
            return;
          }
          if (u.coins < style.cost) {
            errorMsg = "Insufficient coins.";
            return;
          }
          u.coins -= style.cost;
          u.unlockedBoardStyles.push(style.id);
          u.activeBoardStyle = style.id;
          break;
        }
        case "unlock_card_back": {
          const theme = CARD_BACK_THEMES.find((t) => t.id === body.id);
          if (!theme) {
            errorMsg = "Theme not found.";
            return;
          }
          if (u.unlockedCardBacks.includes(theme.id)) {
            u.activeCardBack = theme.id;
            return;
          }
          if (u.coins < theme.cost) {
            errorMsg = "Insufficient coins.";
            return;
          }
          u.coins -= theme.cost;
          u.unlockedCardBacks.push(theme.id);
          u.activeCardBack = theme.id;
          break;
        }
        case "unlock_board_theme": {
          const theme = TABLE_THEMES.find((t) => t.id === body.id);
          if (!theme) {
            errorMsg = "Theme not found.";
            return;
          }
          if (u.unlockedBoardThemes.includes(theme.id)) {
            u.activeBoardTheme = theme.id;
            return;
          }
          if (u.coins < theme.cost) {
            errorMsg = "Insufficient coins.";
            return;
          }
          u.coins -= theme.cost;
          u.unlockedBoardThemes.push(theme.id);
          u.activeBoardTheme = theme.id;
          break;
        }
        case "record_match": {
          const now = Date.now();
          if (u.lastMatchRecordedAt && now - u.lastMatchRecordedAt < MATCH_COOLDOWN_MS) {
            errorMsg = "Match already recorded.";
            errorStatus = 429;
            return;
          }
          u.lastMatchRecordedAt = now;

          // Strict server-side caps so tampered payloads cannot inflate coins/XP/stats
          const coinsWon = body.won
            ? Math.max(0, Math.min(18000, Math.floor(body.coinsWon || 0)))
            : 0;
          const seqs = Math.max(0, Math.min(3, Math.floor(body.sequencesCount || 0)));
          const xpGained = Math.max(0, Math.min(350, Math.floor(body.xpGained || 0)));

          if (!Array.isArray(u.completedLevels)) u.completedLevels = [];
          const prevLevel = computeLevelState(u.xp).level;

          u.gamesPlayed += 1;
          if (body.won) {
            u.gamesWon += 1;
            u.winStreak += 1;
          } else {
            u.winStreak = 0;
          }
          u.sequencesMade += seqs;
          u.winnings += coinsWon;
          u.coins += coinsWon;
          u.xp = (u.xp || 0) + xpGained;

          if (body.won && body.challengeLevel) {
            const stage = CHALLENGE_LEVELS.find((l) => l.level === body.challengeLevel);
            if (stage && !u.completedLevels.includes(stage.level)) {
              u.completedLevels.push(stage.level);
              u.coins += stage.rewardCoins;
              u.xp += stage.rewardXp;
            }
          }

          const nextLevel = computeLevelState(u.xp).level;
          for (let lv = prevLevel + 1; lv <= nextLevel; lv++) {
            u.coins += lv * 500;
          }

          if (body.isSingleplayer) u.taskPracticeCount += 1;
          u.taskSequencesCount += seqs;
          if (body.entry) {
            u.matchHistory = [body.entry, ...u.matchHistory].slice(0, 30);
          }
          break;
        }
        case "claim_spin": {
          const today = getTodayUtcKey();
          if (u.lastSpinDate === today) {
            errorMsg = "You already spun the wheel today.";
            return;
          }
          // Server rolls the spin outcome so clients cannot pick the jackpot
          const winnerIdx = crypto.randomInt(0, SPIN_REWARDS.length);
          const reward = SPIN_REWARDS[winnerIdx];
          u.lastSpinDate = today;
          u.coins += reward;
          spinRewardResult = reward;
          spinIndexResult = winnerIdx;
          break;
        }
        case "claim_daily": {
          const dailyStatus = evaluateDailyRewardStatus({
            lastDailyClaimDate: u.lastDailyClaimDate,
            dailyStreakDay: u.dailyStreakDay,
            createdAt: u.createdAt,
          });
          if (dailyStatus.alreadyClaimedToday) {
            errorMsg = "Today's bonus is already claimed.";
            return;
          }
          const claimDay = dailyStatus.streakDay;
          if (claimDay === 7) {
            if (!Array.isArray(u.unlockedBoardStyles)) u.unlockedBoardStyles = ["classic"];
            const nextLockedStyle = BOARD_STYLES.find(
              (s) => s.cost > 0 && !u.unlockedBoardStyles.includes(s.id)
            );
            if (nextLockedStyle) {
              u.unlockedBoardStyles.push(nextLockedStyle.id);
              u.activeBoardStyle = nextLockedStyle.id;
              dailyUnlockedBoard = nextLockedStyle.name;
              dailyRewardCoins = 0;
            } else {
              u.coins += DAILY_DAY7_FALLBACK_COINS;
              dailyRewardCoins = DAILY_DAY7_FALLBACK_COINS;
            }
          } else {
            const reward = DAILY_CALENDAR_REWARDS[Math.max(0, Math.min(5, claimDay - 1))];
            u.coins += reward;
            dailyRewardCoins = reward;
          }
          u.dailyRewardBlocked = false;
          u.lastDailyClaimDate = getTodayUtcKey();
          u.dailyStreakDay = claimDay >= 7 ? 1 : claimDay + 1;
          break;
        }
        case "claim_task": {
          const todayTasks = getDailyTasksForDate();
          const meta = todayTasks.find((t) => t.id === body.taskId);
          if (!meta || u.claimedTaskIds.includes(body.taskId)) return;
          const progress =
            body.taskId === 1
              ? u.taskPracticeCount
              : body.taskId === 2
                ? u.taskSequencesCount
                : u.taskRefillCount;
          if (progress < meta.target) {
            errorMsg = "Task not completed yet.";
            return;
          }
          u.claimedTaskIds.push(body.taskId);
          u.coins += meta.reward;
          break;
        }
        case "claim_mail": {
          if (u.claimedMailIds.includes(body.mailId)) return;
          const reward = MAIL_REWARDS[body.mailId] ?? 0;
          u.claimedMailIds.push(body.mailId);
          if (reward > 0) u.coins += reward;
          break;
        }
        default: {
          errorMsg = "Unknown action.";
          return;
        }
      }
    });

    if (errorMsg) {
      return NextResponse.json({ error: errorMsg }, { status: errorStatus });
    }
    if (!updated) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    return NextResponse.json({
      user: toPublicUser(updated),
      ...(spinRewardResult !== undefined
        ? { reward: spinRewardResult, winnerIndex: spinIndexResult }
        : {}),
      ...(dailyRewardCoins !== undefined
        ? { rewardCoins: dailyRewardCoins, unlockedBoardName: dailyUnlockedBoard }
        : {}),
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
