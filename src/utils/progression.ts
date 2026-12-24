import { AIDifficulty, LinesToWinOption } from "@/types/game";

export interface RankTier {
  name: string;
  minLevel: number;
  badgeBg: string;
  badgeInk: string;
}

export const RANK_TIERS: RankTier[] = [
  { name: "Grandmaster", minLevel: 15, badgeBg: "#123D30", badgeInk: "#E5BE5C" },
  { name: "Platinum", minLevel: 10, badgeBg: "#DCE6EA", badgeInk: "#1F3B45" },
  { name: "Gold", minLevel: 6, badgeBg: "#F7E9C2", badgeInk: "#7A580F" },
  { name: "Silver", minLevel: 3, badgeBg: "#E6E8E6", badgeInk: "#3D4743" },
  { name: "Bronze", minLevel: 1, badgeBg: "#F0DFD1", badgeInk: "#6F4324" },
];

export function getRankForLevel(level: number): RankTier {
  return RANK_TIERS.find((t) => level >= t.minLevel) || RANK_TIERS[RANK_TIERS.length - 1];
}

/** XP required to advance from `level` to `level + 1`. */
export function xpForNextLevel(level: number): number {
  return Math.max(150, level * 150);
}

/** Compute level and current progress from total accumulated XP. */
export function computeLevelState(totalXp: number): {
  level: number;
  currentXp: number;
  nextXp: number;
  progressPct: number;
} {
  let xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (xp >= xpForNextLevel(level) && level < 50) {
    xp -= xpForNextLevel(level);
    level++;
  }
  const nextXp = xpForNextLevel(level);
  const progressPct = Math.min(100, Math.round((xp / nextXp) * 100));
  return { level, currentXp: xp, nextXp, progressPct };
}

const DIFFICULTY_XP_MULT: Record<AIDifficulty, number> = {
  easy: 1,
  medium: 1.2,
  hard: 1.5,
  expert: 1.8,
};

export function calculateMatchXp(input: {
  won: boolean;
  sequencesCount: number;
  difficulty: AIDifficulty;
  challengeBonusXp?: number;
}): number {
  const base = 40 + (input.won ? 80 : 0) + input.sequencesCount * 25;
  const scaled = Math.round(base * (DIFFICULTY_XP_MULT[input.difficulty] || 1));
  return scaled + (input.challengeBonusXp || 0);
}

export interface ChallengeLevel {
  level: number;
  title: string;
  subtitle: string;
  opponentName: string;
  difficulty: AIDifficulty;
  boardMode: "classic" | "shuffled";
  linesToWin: LinesToWinOption;
  timerSeconds: number;
  rewardCoins: number;
  rewardXp: number;
}

export const CHALLENGE_LEVELS: ChallengeLevel[] = [
  {
    level: 1,
    title: "Opening line",
    subtitle: "1 sequence · Easy · 60 s timer",
    opponentName: "Novice Bot",
    difficulty: "easy",
    boardMode: "classic",
    linesToWin: "1",
    timerSeconds: 60,
    rewardCoins: 400,
    rewardXp: 80,
  },
  {
    level: 2,
    title: "Two-eyed rhythm",
    subtitle: "1 sequence · Easy · 60 s timer",
    opponentName: "Rookie Bot",
    difficulty: "easy",
    boardMode: "classic",
    linesToWin: "1",
    timerSeconds: 60,
    rewardCoins: 600,
    rewardXp: 100,
  },
  {
    level: 3,
    title: "Double sequence",
    subtitle: "2 sequences · Easy · 60 s timer",
    opponentName: "Club Player",
    difficulty: "easy",
    boardMode: "classic",
    linesToWin: "2",
    timerSeconds: 60,
    rewardCoins: 800,
    rewardXp: 120,
  },
  {
    level: 4,
    title: "Tactical turn",
    subtitle: "1 sequence · Medium · 45 s timer",
    opponentName: "Tactician",
    difficulty: "medium",
    boardMode: "classic",
    linesToWin: "1",
    timerSeconds: 45,
    rewardCoins: 1000,
    rewardXp: 150,
  },
  {
    level: 5,
    title: "Shuffled felt",
    subtitle: "1 sequence · Medium · Shuffled · 45 s",
    opponentName: "Dealer Mira",
    difficulty: "medium",
    boardMode: "shuffled",
    linesToWin: "1",
    timerSeconds: 45,
    rewardCoins: 1250,
    rewardXp: 180,
  },
  {
    level: 6,
    title: "Classic duel",
    subtitle: "2 sequences · Medium · 45 s timer",
    opponentName: "Ada",
    difficulty: "medium",
    boardMode: "classic",
    linesToWin: "2",
    timerSeconds: 45,
    rewardCoins: 1500,
    rewardXp: 210,
  },
  {
    level: 7,
    title: "Pressure table",
    subtitle: "1 sequence · Hard · 30 s timer",
    opponentName: "Blocker Bot",
    difficulty: "hard",
    boardMode: "classic",
    linesToWin: "1",
    timerSeconds: 30,
    rewardCoins: 2000,
    rewardXp: 250,
  },
  {
    level: 8,
    title: "Wildcard clash",
    subtitle: "2 sequences · Hard · Shuffled board",
    opponentName: "Strategist",
    difficulty: "hard",
    boardMode: "shuffled",
    linesToWin: "2",
    timerSeconds: 45,
    rewardCoins: 2500,
    rewardXp: 300,
  },
  {
    level: 9,
    title: "Master circuit",
    subtitle: "2 sequences · Expert · 45 s timer",
    opponentName: "Master Kabir",
    difficulty: "expert",
    boardMode: "classic",
    linesToWin: "2",
    timerSeconds: 45,
    rewardCoins: 3500,
    rewardXp: 360,
  },
  {
    level: 10,
    title: "Grandmaster table",
    subtitle: "2 sequences · Expert · Shuffled · 30 s",
    opponentName: "Grandmaster",
    difficulty: "expert",
    boardMode: "shuffled",
    linesToWin: "2",
    timerSeconds: 30,
    rewardCoins: 6000,
    rewardXp: 500,
  },
];
