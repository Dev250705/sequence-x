import { Cell, ChipColor } from "@/types/game";

/**
 * Authentic 10x10 Sequence board layout.
 * Verified: 4 free corners + 48 non-Jack playing cards, each appearing EXACTLY twice (100 cells total).
 * Jacks never appear on the board (Two-Eyed = wild, One-Eyed = remove).
 */
export const BOARD_CARDS: string[][] = [
  ["free", "2S",  "3S",  "4S",  "5S",  "6S",  "7S",  "8S",  "9S",  "free"],
  ["6C",   "5C",  "4C",  "3C",  "2C",  "AH",  "KH",  "QH",  "10H", "10S"],
  ["7C",   "AS",  "2D",  "3D",  "4D",  "5D",  "6D",  "7D",  "9H",  "QS"],
  ["8C",   "KS",  "6C",  "5C",  "4C",  "3C",  "2C",  "8D",  "8H",  "KS"],
  ["9C",   "QS",  "7C",  "6H",  "5H",  "4H",  "AH",  "9D",  "7H",  "AS"],
  ["10C",  "10S", "8C",  "7H",  "2H",  "3H",  "KH",  "10D", "6H",  "2D"],
  ["QC",   "9S",  "9C",  "8H",  "9H",  "10H", "QH",  "QD",  "5H",  "3D"],
  ["KC",   "8S",  "10C", "QC",  "KC",  "AC",  "AD",  "KD",  "4H",  "4D"],
  ["AC",   "7S",  "6S",  "5S",  "4S",  "3S",  "2S",  "2H",  "3H",  "5D"],
  ["free", "AD",  "KD",  "QD",  "10D", "9D",  "8D",  "7D",  "6D",  "free"],
];

export function createBoardGrid(mode: "classic" | "shuffled" = "classic"): Cell[][] {
  if (mode === "classic") {
    return BOARD_CARDS.map((row) =>
      row.map((card) => ({
        card,
        chip: null,
        isCorner: card === "free",
      }))
    );
  }

  // Shuffled board: keep corners free, shuffle the 96 card spaces
  const nonCorners = BOARD_CARDS.flat().filter((c) => c !== "free");
  for (let i = nonCorners.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [nonCorners[i], nonCorners[j]] = [nonCorners[j], nonCorners[i]];
  }

  let idx = 0;
  return BOARD_CARDS.map((row, r) =>
    row.map((_, c) => {
      const isCorner = (r === 0 || r === 9) && (c === 0 || c === 9);
      if (isCorner) {
        return { card: "free", chip: null, isCorner: true };
      }
      const card = nonCorners[idx++];
      return { card, chip: null, isCorner: false };
    })
  );
}

export interface Sequence {
  color: ChipColor;
  coords: [number, number][];
}

const SUIT_NAMES: Record<string, string> = {
  S: "Spades",
  H: "Hearts",
  D: "Diamonds",
  C: "Clubs",
};

const RANK_NAMES: Record<string, string> = {
  A: "Ace",
  K: "King",
  Q: "Queen",
  J: "Jack",
};

export function formatCardLabel(rank: string, suit: string): string {
  const rankName = RANK_NAMES[rank] || rank;
  const suitName = SUIT_NAMES[suit] || suit;
  return `${rankName} of ${suitName}`;
}

export function isTwoEyedJack(rank: string, suit: string): boolean {
  return rank === "J" && (suit === "D" || suit === "C");
  // Wait! In classic Sequence:
  // Two-Eyed Jacks = Jack of Diamonds (J♦) & Jack of Clubs (J♣) -> WILD!
  // One-Eyed Jacks = Jack of Spades (J♠) & Jack of Hearts (J♥) -> REMOVE!
  // We keep that exact rule consistent across engine, UI & instructions.
}

export function isOneEyedJack(rank: string, suit: string): boolean {
  return rank === "J" && (suit === "S" || suit === "H");
}

/**
 * Scans the 10x10 board grid for completed sequences of 5 connected chips of the same color.
 * Official rules:
 * - 4 corners are 'free' and count for every player/color.
 * - Two sequences of the same color may share at most 1 non-corner chip.
 */
export function findSequences(grid: Cell[][]): Sequence[] {
  if (!grid || grid.length !== 10) return [];

  const sequences: Sequence[] = [];
  const rows = 10;
  const cols = 10;

  const isMatch = (r: number, c: number, color: ChipColor) => {
    const cell = grid[r]?.[c];
    if (!cell) return false;
    return cell.isCorner || cell.chip === color;
  };

  const directions = [
    { dr: 0, dc: 1 },
    { dr: 1, dc: 0 },
    { dr: 1, dc: 1 },
    { dr: -1, dc: 1 },
  ];

  const colors: ChipColor[] = ["blue", "green", "red"];

  for (const color of colors) {
    const cellSequenceCounts = Array.from({ length: rows }, () => Array<number>(cols).fill(0));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (const { dr, dc } of directions) {
          const endR = r + dr * 4;
          const endC = c + dc * 4;
          if (endR < 0 || endR >= rows || endC < 0 || endC >= cols) continue;

          let matchCount = 0;
          const coords: [number, number][] = [];
          for (let i = 0; i < 5; i++) {
            const currR = r + dr * i;
            const currC = c + dc * i;
            if (isMatch(currR, currC, color)) {
              matchCount++;
              coords.push([currR, currC]);
            }
          }

          if (matchCount === 5) {
            let reusedNonCornerCount = 0;
            let alreadyDoubleReused = false;

            for (const [cr, cc] of coords) {
              if (grid[cr][cc].isCorner) continue;
              if (cellSequenceCounts[cr][cc] > 0) reusedNonCornerCount++;
              if (cellSequenceCounts[cr][cc] >= 2) alreadyDoubleReused = true;
            }

            if (reusedNonCornerCount <= 1 && !alreadyDoubleReused) {
              sequences.push({ color, coords });
              for (const [cr, cc] of coords) {
                if (!grid[cr][cc].isCorner) {
                  cellSequenceCounts[cr][cc]++;
                }
              }
            }
          }
        }
      }
    }
  }

  return sequences;
}
