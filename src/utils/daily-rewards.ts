export const DAILY_CALENDAR_REWARDS = [100, 200, 500, 1000, 1500, 2000, 0] as const;
export const DAILY_DAY7_FALLBACK_COINS = 2500;

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000; // UTC+5:30 (Asia/Kolkata)

export interface DailyRewardStatus {
  canClaim: boolean;
  alreadyClaimedToday: boolean;
  streakReset: boolean;
  streakDay: number; // 1..7 (next day to claim; when alreadyClaimedToday, it's tomorrow's day)
  reason?: string;
  expiresInMs: number | null;
  resetsInMs: number;
}

/** Returns YYYY-MM-DD in IST (UTC+5:30) so daily rewards reset at midnight IST. */
export function getTodayUtcKey(now = Date.now()): string {
  return new Date(now + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function getDayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / ONE_DAY_MS);
}

export function getUtcDayEndMs(now = Date.now()): number {
  const istNow = new Date(now + IST_OFFSET_MS);
  const nextIstMidnightAsUtc = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate() + 1
  );
  return nextIstMidnightAsUtc - IST_OFFSET_MS;
}

export function formatHoursRemaining(ms: number | null): string {
  if (ms === null || ms <= 0) return "0m";
  const totalMinutes = Math.ceil(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

/**
 * 7-day consecutive login reward ladder (IST midnight boundary):
 * - D1: 100, D2: 200, D3: 500, D4: 1,000, D5: 1,500, D6: 2,000, D7: Bonus Board Style (or 2,500 coins).
 * - Claiming on consecutive days keeps ticks on prior claimed days and advances to the next day.
 * - Missing a day (gap >= 2 IST days) resets the streak back to Day 1 cleanly.
 */
export function evaluateDailyRewardStatus(input: {
  lastDailyClaimDate?: string | null;
  dailyStreakDay?: number;
  dailyRewardBlocked?: boolean;
  createdAt?: string | null;
  now?: number;
}): DailyRewardStatus {
  const now = input.now ?? Date.now();
  const today = getTodayUtcKey(now);
  const savedDay = Math.max(1, Math.min(7, input.dailyStreakDay || 1));
  const expiresInMs = Math.max(0, getUtcDayEndMs(now) - now);

  if (!input.lastDailyClaimDate) {
    return {
      canClaim: true,
      alreadyClaimedToday: false,
      streakReset: false,
      streakDay: 1,
      expiresInMs,
      resetsInMs: expiresInMs,
    };
  }

  const diffDays = getDayNumber(today) - getDayNumber(input.lastDailyClaimDate);

  if (diffDays <= 0) {
    return {
      canClaim: false,
      alreadyClaimedToday: true,
      streakReset: false,
      streakDay: savedDay,
      reason: "Today's bonus is already claimed.",
      expiresInMs: null,
      resetsInMs: expiresInMs,
    };
  }

  if (diffDays === 1) {
    return {
      canClaim: true,
      alreadyClaimedToday: false,
      streakReset: false,
      streakDay: savedDay,
      expiresInMs,
      resetsInMs: expiresInMs,
    };
  }

  // Gap of 1+ full day -> restart streak fresh from Day 1
  return {
    canClaim: true,
    alreadyClaimedToday: false,
    streakReset: true,
    streakDay: 1,
    reason: "Missed a day — streak restarted from Day 1.",
    expiresInMs,
    resetsInMs: expiresInMs,
  };
}

export interface DailyTaskDefinition {
  id: 1 | 2 | 3;
  title: string;
  target: number;
  reward: number;
}

const TASK_1_POOL: Omit<DailyTaskDefinition, "id">[] = [
  { title: "Play 1 match today", target: 1, reward: 500 },
  { title: "Play 2 matches today", target: 2, reward: 900 },
  { title: "Play 3 matches today", target: 3, reward: 1300 },
];

const TASK_2_POOL: Omit<DailyTaskDefinition, "id">[] = [
  { title: "Complete 2 sequences", target: 2, reward: 1500 },
  { title: "Complete 3 sequences", target: 3, reward: 2200 },
  { title: "Complete 1 sequence", target: 1, reward: 900 },
];

const TASK_3_POOL: Omit<DailyTaskDefinition, "id">[] = [
  { title: "Watch 1 sponsor ad", target: 1, reward: 1000 },
  { title: "Visit sponsor & claim coins", target: 1, reward: 1200 },
  { title: "Claim 1 store ad reward", target: 1, reward: 1000 },
];

/**
 * Returns today's rotating daily tasks deterministically from the IST date key.
 * Both server (/api/profile) and client UI share this exact list.
 */
export function getDailyTasksForDate(dateKey = getTodayUtcKey()): DailyTaskDefinition[] {
  const dayNum = getDayNumber(dateKey);
  const t1 = TASK_1_POOL[((dayNum % TASK_1_POOL.length) + TASK_1_POOL.length) % TASK_1_POOL.length];
  const t2 = TASK_2_POOL[(((dayNum + 1) % TASK_2_POOL.length) + TASK_2_POOL.length) % TASK_2_POOL.length];
  const t3 = TASK_3_POOL[(((dayNum + 2) % TASK_3_POOL.length) + TASK_3_POOL.length) % TASK_3_POOL.length];
  return [
    { id: 1, ...t1 },
    { id: 2, ...t2 },
    { id: 3, ...t3 },
  ];
}

