export type Suit = "S" | "H" | "D" | "C"; // Spades, Hearts, Diamonds, Clubs

export type ChipColor = "blue" | "green" | "red";

export interface Card {
  suit: Suit;
  rank: string; // "2"-"10", "J", "Q", "K", "A"
  id: string;
}

export interface Cell {
  card: string; // e.g. "2S", "AH", "free"
  chip: ChipColor | null;
  isCorner: boolean;
  winningSequenceId?: string;
}

export type PlayerType = "human" | "ai";

export interface Player {
  id: string;
  name: string;
  type: PlayerType;
  chipColor: ChipColor;
  cards: Card[];
  timeoutDots: number;
  lastPlayedCard?: string; // e.g. "QH", "10S"
}

export type GameStatus = "setup" | "playing" | "ended";

export type AIDifficulty = "easy" | "medium" | "hard" | "expert";

export type LinesToWinOption = "classic" | "1" | "2";

export interface ReactionMessage {
  sender: string;
  message?: string;
  emoji?: string;
  timestamp: number;
}

export interface MatchHistoryEntry {
  id: number;
  date: string;
  time: string;
  opponent: string;
  wager: number;
  result: "WON" | "LOST";
  coinsDiff: number;
  sequences: number;
}

export interface RoomPlayerSlot {
  name: string;
  type: PlayerType;
}

export interface RoomState {
  roomCode: string;
  playerCount: number;
  selectedBet: number;
  hostName: string;
  playersList: RoomPlayerSlot[];
  status: "lobby" | "playing" | "ended";
  board?: Cell[][];
  players?: Player[];
  currentPlayerIndex?: number;
  winnerId?: string | null;
  winningCoordinates?: [number, number][];
  lastMoveCoord?: [number, number] | null;
  drawDeck?: Card[];
  discardPile?: Card[];
  turnExpiresAt?: number;
  latestReaction?: ReactionMessage | null;
  version: number;
  assignedName?: string;
}

export interface InitGameOptions {
  difficulty: AIDifficulty;
  bet: number;
  customOpponents?: RoomPlayerSlot[];
  roomCode?: string;
  isGuest?: boolean;
  guestAssignedName?: string;
  playerColor?: ChipColor;
  turnTimerSeconds?: number; // 0 = off
  boardMode?: "classic" | "shuffled";
  linesToWin?: LinesToWinOption;
  handSize?: number;
  challengeLevel?: number | null;
}
