import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { MatchHistoryEntry } from "@/types/game";
import { computeLevelState } from "@/utils/progression";
import { getTodayUtcKey } from "@/utils/daily-rewards";

export interface StoredUser {
  id: string;
  username: string;
  email: string;
  passwordHash?: string;
  googleSub?: string;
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
  adStartedAt?: number | null;
  lastAdClaimedAt?: number | null;
  lastAdDate?: string | null;
  adClaimsToday?: number;
  lastMatchRecordedAt?: number | null;
  taskPracticeCount: number;
  taskSequencesCount: number;
  taskRefillCount: number;
  claimedTaskIds: number[];
  claimedMailIds: number[];
  completedLevels: number[];
  createdAt: string;
}

export type PublicUser = Omit<
  StoredUser,
  "passwordHash" | "email" | "googleSub" | "adStartedAt" | "lastMatchRecordedAt"
>;

export interface LeaderboardEntry {
  rank: number;
  username: string;
  avatarId: string;
  gamesWon: number;
  gamesPlayed: number;
  sequencesMade: number;
  coins: number;
  isHouse?: boolean;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "users.json");

const globalForDb = globalThis as unknown as { __sxUsers?: StoredUser[] };

function loadUsers(): StoredUser[] {
  if (globalForDb.__sxUsers) return globalForDb.__sxUsers;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw) as StoredUser[];
      if (Array.isArray(parsed)) {
        globalForDb.__sxUsers = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to empty array if file unreadable
  }
  globalForDb.__sxUsers = [];
  return globalForDb.__sxUsers;
}

function saveUsers(users: StoredUser[]) {
  globalForDb.__sxUsers = users;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(users, null, 2), "utf8");
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error("Failed to persist user database", err);
  }
}

export function calcLevel(xp: number): number {
  return computeLevelState(xp).level;
}

export function toPublicUser(user: StoredUser): PublicUser {
  const {
    passwordHash: _pw,
    email: _em,
    googleSub: _gs,
    adStartedAt: _as,
    lastMatchRecordedAt: _lm,
    ...safe
  } = user;
  void _pw;
  void _em;
  void _gs;
  void _as;
  void _lm;
  const today = getTodayUtcKey();
  const tasksFresh = safe.lastTaskResetDate === today;
  return {
    ...safe,
    dailyRewardBlocked: false,
    lastTaskResetDate: today,
    taskPracticeCount: tasksFresh ? safe.taskPracticeCount : 0,
    taskSequencesCount: tasksFresh ? safe.taskSequencesCount : 0,
    taskRefillCount: tasksFresh ? safe.taskRefillCount : 0,
    claimedTaskIds: tasksFresh ? safe.claimedTaskIds : [],
    activeBoardStyle: safe.activeBoardStyle || "classic",
    unlockedBoardStyles: Array.isArray(safe.unlockedBoardStyles)
      ? safe.unlockedBoardStyles
      : ["classic"],
  };
}

export function findUserById(id: string): StoredUser | undefined {
  return loadUsers().find((u) => u.id === id);
}

export function findUserByIdentifier(identifier: string): StoredUser | undefined {
  const norm = identifier.trim().toLowerCase();
  return loadUsers().find(
    (u) => u.username.toLowerCase() === norm || u.email.toLowerCase() === norm
  );
}

export function createUser(input: {
  username: string;
  email: string;
  passwordHash: string;
  avatarId: string;
}): { user?: StoredUser; error?: string } {
  const users = loadUsers();
  const cleanUsername = input.username.trim();
  const cleanEmail = input.email.trim().toLowerCase();

  if (users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
    return { error: "That username is already taken." };
  }
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return { error: "An account with that email already exists." };
  }

  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    username: cleanUsername,
    email: cleanEmail,
    passwordHash: input.passwordHash,
    avatarId: input.avatarId || "spades",
    coins: 1000,
    level: 1,
    xp: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    sequencesMade: 0,
    winnings: 0,
    winStreak: 0,
    welcomeBonusClaimed: false,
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
    taskPracticeCount: 0,
    taskSequencesCount: 0,
    taskRefillCount: 0,
    claimedTaskIds: [],
    claimedMailIds: [],
    completedLevels: [],
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  saveUsers(users);
  return { user: newUser };
}

export function updateUser(
  userId: string,
  mutator: (user: StoredUser) => void
): StoredUser | null {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  mutator(users[idx]);
  if (!Array.isArray(users[idx].completedLevels)) {
    users[idx].completedLevels = [];
  }
  if (!Array.isArray(users[idx].unlockedBoardStyles)) {
    users[idx].unlockedBoardStyles = ["classic"];
  }
  if (!users[idx].activeBoardStyle) {
    users[idx].activeBoardStyle = "classic";
  }
  users[idx].level = calcLevel(users[idx].xp);
  saveUsers(users);
  return users[idx];
}

export function findOrCreateGoogleUser(input: {
  googleSub: string;
  email: string;
  name?: string;
}): StoredUser {
  const users = loadUsers();
  const normEmail = input.email.trim().toLowerCase();

  let existing = users.find(
    (u) => u.googleSub === input.googleSub || u.email.toLowerCase() === normEmail
  );
  if (existing) {
    if (!existing.googleSub) {
      existing.googleSub = input.googleSub;
      saveUsers(users);
    }
    return existing;
  }

  // Generate clean unique display name from Google profile name or email prefix
  const rawBase = (input.name || normEmail.split("@")[0] || "Player")
    .replace(/[^a-zA-Z0-9_ ]/g, "")
    .trim()
    .slice(0, 14);
  const baseName = rawBase.length >= 3 ? rawBase : "Player";
  let candidate = baseName;
  let suffix = 2;
  while (users.some((u) => u.username.toLowerCase() === candidate.toLowerCase())) {
    candidate = `${baseName.slice(0, 14)}_${suffix}`;
    suffix++;
  }

  const avatars = ["spades", "hearts", "diamonds", "clubs"];
  const pickedAvatar = avatars[crypto.randomInt(0, avatars.length)];

  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    username: candidate,
    email: normEmail,
    googleSub: input.googleSub,
    avatarId: pickedAvatar,
    coins: 1000,
    level: 1,
    xp: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    sequencesMade: 0,
    winnings: 0,
    winStreak: 0,
    welcomeBonusClaimed: false,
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
    adStartedAt: null,
    lastAdClaimedAt: null,
    lastAdDate: null,
    adClaimsToday: 0,
    lastMatchRecordedAt: null,
    taskPracticeCount: 0,
    taskSequencesCount: 0,
    taskRefillCount: 0,
    claimedTaskIds: [],
    claimedMailIds: [],
    completedLevels: [],
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  saveUsers(users);
  existing = newUser;
  return existing;
}

/** 100% dynamic leaderboard powered exclusively by real registered accounts. */
export function getLeaderboard(): LeaderboardEntry[] {
  const users = loadUsers().map((u) => ({
    username: u.username,
    avatarId: u.avatarId,
    gamesWon: u.gamesWon,
    gamesPlayed: u.gamesPlayed,
    sequencesMade: u.sequencesMade,
    coins: u.coins,
  }));

  users.sort((a, b) => {
    if (b.gamesWon !== a.gamesWon) return b.gamesWon - a.gamesWon;
    if (b.sequencesMade !== a.sequencesMade) return b.sequencesMade - a.sequencesMade;
    return b.coins - a.coins;
  });

  return users.slice(0, 25).map((item, idx) => ({ ...item, rank: idx + 1 }));
}
