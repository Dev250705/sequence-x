import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { MatchHistoryEntry } from "@/types/game";
import { computeLevelState } from "@/utils/progression";
import { getTodayUtcKey } from "@/utils/daily-rewards";
import { getMongoDb } from "./mongo";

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

function loadLocalUsers(): StoredUser[] {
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

function saveLocalUsers(users: StoredUser[]) {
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

function normalizeUserDoc(doc: StoredUser): StoredUser {
  if (!Array.isArray(doc.completedLevels)) doc.completedLevels = [];
  if (!Array.isArray(doc.unlockedBoardStyles)) doc.unlockedBoardStyles = ["classic"];
  if (!Array.isArray(doc.unlockedBoardThemes)) doc.unlockedBoardThemes = ["emerald"];
  if (!Array.isArray(doc.unlockedCardBacks)) doc.unlockedCardBacks = ["blue"];
  if (!Array.isArray(doc.matchHistory)) doc.matchHistory = [];
  if (!Array.isArray(doc.claimedTaskIds)) doc.claimedTaskIds = [];
  if (!Array.isArray(doc.claimedMailIds)) doc.claimedMailIds = [];
  if (!doc.activeBoardStyle) doc.activeBoardStyle = "classic";
  if (!doc.activeBoardTheme) doc.activeBoardTheme = "emerald";
  if (!doc.activeCardBack) doc.activeCardBack = "blue";
  return doc;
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

function buildNewUser(input: {
  username: string;
  email: string;
  googleSub?: string;
  avatarId: string;
}): StoredUser {
  return {
    id: crypto.randomUUID(),
    username: input.username,
    email: input.email,
    googleSub: input.googleSub,
    avatarId: input.avatarId,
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
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  const cleanId = String(id || "");
  if (!cleanId) return null;

  const db = await getMongoDb();
  if (db) {
    const doc = await db
      .collection<StoredUser>("users")
      .findOne({ id: cleanId }, { projection: { _id: 0 } });
    return doc ? normalizeUserDoc(doc) : null;
  }

  return loadLocalUsers().find((u) => u.id === cleanId) || null;
}

export async function findOrCreateGoogleUser(input: {
  googleSub: string;
  email: string;
  name?: string;
}): Promise<StoredUser> {
  const normSub = String(input.googleSub).trim();
  const normEmail = String(input.email).trim().toLowerCase();
  const rawBase = (input.name || normEmail.split("@")[0] || "Player")
    .replace(/[^a-zA-Z0-9_ ]/g, "")
    .trim()
    .slice(0, 14);
  const baseName = rawBase.length >= 3 ? rawBase : "Player";
  const avatars = ["spades", "hearts", "diamonds", "clubs"];
  const pickedAvatar = avatars[crypto.randomInt(0, avatars.length)];

  const db = await getMongoDb();
  if (db) {
    const col = db.collection<StoredUser>("users");
    const existing = await col.findOne(
      { $or: [{ googleSub: normSub }, { email: normEmail }] },
      { projection: { _id: 0 } }
    );
    if (existing) {
      if (!existing.googleSub) {
        await col.updateOne({ id: existing.id }, { $set: { googleSub: normSub } });
        existing.googleSub = normSub;
      }
      return normalizeUserDoc(existing);
    }

    let candidate = baseName;
    let suffix = 2;
    while (
      await col.findOne(
        { username: candidate },
        { collation: { locale: "en", strength: 2 }, projection: { _id: 1 } }
      )
    ) {
      candidate = `${baseName.slice(0, 14)}_${suffix}`;
      suffix++;
    }

    const newUser = buildNewUser({
      username: candidate,
      email: normEmail,
      googleSub: normSub,
      avatarId: pickedAvatar,
    });
    await col.insertOne({ ...newUser });
    return newUser;
  }

  // Local file fallback when MONGODB_URI is not set
  const users = loadLocalUsers();
  const existing = users.find(
    (u) => u.googleSub === normSub || u.email.toLowerCase() === normEmail
  );
  if (existing) {
    if (!existing.googleSub) {
      existing.googleSub = normSub;
      saveLocalUsers(users);
    }
    return existing;
  }

  let candidate = baseName;
  let suffix = 2;
  while (users.some((u) => u.username.toLowerCase() === candidate.toLowerCase())) {
    candidate = `${baseName.slice(0, 14)}_${suffix}`;
    suffix++;
  }
  const newUser = buildNewUser({
    username: candidate,
    email: normEmail,
    googleSub: normSub,
    avatarId: pickedAvatar,
  });
  users.push(newUser);
  saveLocalUsers(users);
  return newUser;
}

export async function updateUser(
  userId: string,
  mutator: (user: StoredUser) => void
): Promise<StoredUser | null> {
  const cleanId = String(userId || "");
  if (!cleanId) return null;

  const db = await getMongoDb();
  if (db) {
    const col = db.collection<StoredUser>("users");
    const doc = await col.findOne({ id: cleanId }, { projection: { _id: 0 } });
    if (!doc) return null;
    const next = normalizeUserDoc({ ...doc });
    mutator(next);
    next.level = calcLevel(next.xp);
    await col.replaceOne({ id: cleanId }, next);
    return next;
  }

  const users = loadLocalUsers();
  const idx = users.findIndex((u) => u.id === cleanId);
  if (idx === -1) return null;
  mutator(users[idx]);
  normalizeUserDoc(users[idx]);
  users[idx].level = calcLevel(users[idx].xp);
  saveLocalUsers(users);
  return users[idx];
}

/** 100% dynamic leaderboard powered exclusively by real registered accounts. */
export async function getLeaderboard(): Promise<LeaderboardEntry[]> {
  const db = await getMongoDb();
  let list: StoredUser[];

  if (db) {
    list = await db
      .collection<StoredUser>("users")
      .find({}, { projection: { _id: 0, passwordHash: 0, email: 0, googleSub: 0 } })
      .sort({ gamesWon: -1, sequencesMade: -1, coins: -1 })
      .limit(25)
      .toArray();
  } else {
    list = [...loadLocalUsers()].sort((a, b) => {
      if (b.gamesWon !== a.gamesWon) return b.gamesWon - a.gamesWon;
      if (b.sequencesMade !== a.sequencesMade) return b.sequencesMade - a.sequencesMade;
      return b.coins - a.coins;
    });
  }

  return list.slice(0, 25).map((u, idx) => ({
    rank: idx + 1,
    username: u.username,
    avatarId: u.avatarId,
    gamesWon: u.gamesWon,
    gamesPlayed: u.gamesPlayed,
    sequencesMade: u.sequencesMade,
    coins: u.coins,
  }));
}
