"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import {
  Card,
  Cell,
  ChipColor,
  Player,
  GameStatus,
  AIDifficulty,
  Suit,
  PlayerType,
  ReactionMessage,
  InitGameOptions,
  MatchHistoryEntry,
  RoomState,
  LinesToWinOption,
} from "@/types/game";
import {
  createBoardGrid,
  findSequences,
  isTwoEyedJack,
  isOneEyedJack,
} from "@/utils/sequence-utils";
import { useUser, MatchRewardSummary } from "./user-store";
import { audioEngine } from "@/utils/audio-engine";
import { calculateMatchXp } from "@/utils/progression";

interface GameContextType {
  board: Cell[][];
  players: Player[];
  currentPlayerIndex: number;
  drawDeckCount: number;
  discardPile: Card[];
  status: GameStatus;
  winnerId: string | null;
  difficulty: AIDifficulty;
  betAmount: number;
  gameMode: "singleplayer" | "multiplayer";
  boardMode: "classic" | "shuffled";
  linesToWinOption: LinesToWinOption;
  activeChallengeLevel: number | null;
  lastMatchReward: MatchRewardSummary | null;
  turnTimerSeconds: number;
  timeLeft: number;
  selectedCardIndex: number | null;
  winningCoordinates: [number, number][];
  lastMoveCoord: [number, number] | null;
  lastSequenceEvent: { id: number; playerName: string; color: ChipColor } | null;
  lastReshuffleEvent: { id: number; count: number } | null;
  localPlayerName: string | null;
  roomCode: string | null;
  latestReaction: ReactionMessage | null;
  initGame: (
    difficulty: AIDifficulty,
    bet: number,
    customOpponents?: { name: string; type: PlayerType }[],
    roomCode?: string,
    isGuest?: boolean,
    guestAssignedName?: string,
    extraOptions?: Pick<
      InitGameOptions,
      "playerColor" | "turnTimerSeconds" | "boardMode" | "linesToWin" | "handSize" | "challengeLevel"
    >
  ) => void;
  initMultiplayerGame: (p1Name: string, p2Name: string, bet: number) => void;
  selectCard: (index: number | null) => void;
  playChip: (row: number, col: number) => boolean;
  playJokerChip: (row: number, col: number) => boolean;
  handleRemoveChip: (row: number, col: number) => { ok: boolean; reason?: string };
  swapHandCard: (cardIndex: number) => boolean;
  endTurn: () => void;
  sendReaction: (message?: string, emoji?: string) => void;
}

const GameContext = createContext<GameContextType | null>(null);

const triggerHaptic = (pattern: number | number[]) => {
  if (typeof window !== "undefined" && typeof navigator !== "undefined" && navigator.vibrate) {
    if (localStorage.getItem("vibrationEnabled") !== "false") {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore haptics unsupported errors
      }
    }
  }
};

const DEFAULT_TIMER_SECONDS = 45;

/** Single standard 52-card deck. Discarded cards are reshuffled back when the draw pile empties. */
function createDeck(): Card[] {
  const suits: Suit[] = ["S", "H", "D", "C"];
  const ranks = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const deck: Card[] = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({
        suit,
        rank,
        id: `${rank}${suit}-${Math.random().toString(36).slice(2, 7)}`,
      });
    }
  }
  return deck;
}

function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Places the played/discarded card onto the discard pile and draws 1 replacement card.
 * When the draw deck runs out, prior discarded cards are reshuffled back into the draw deck
 * while keeping the just-played card on top of the fresh discard pile.
 */
function discardAndDraw(
  playedCard: Card,
  deck: Card[],
  discards: Card[]
): {
  replacement: Card | undefined;
  nextDeck: Card[];
  nextDiscards: Card[];
  reshuffledCount: number;
} {
  let nextDeck = [...deck];
  let nextDiscards = [...discards];
  let reshuffledCount = 0;

  if (nextDeck.length === 0) {
    if (nextDiscards.length > 0) {
      reshuffledCount = nextDiscards.length;
      nextDeck = shuffleDeck(nextDiscards);
      nextDiscards = [playedCard];
    } else {
      reshuffledCount = 1;
      nextDeck = [playedCard];
      nextDiscards = [];
    }
  } else {
    nextDiscards = [playedCard, ...nextDiscards];
  }

  const replacement = nextDeck.shift();
  return { replacement, nextDeck, nextDiscards, reshuffledCount };
}

function isCardDead(card: Card, currentBoard: Cell[][]): boolean {
  if (card.rank === "J") return false;
  const cardCode = `${card.rank}${card.suit}`;
  let matchesCount = 0;
  let coveredCount = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      if (currentBoard[r][c].card === cardCode) {
        matchesCount++;
        if (currentBoard[r][c].chip !== null) {
          coveredCount++;
        }
      }
    }
  }
  return matchesCount > 0 && coveredCount === matchesCount;
}

function autoSwapDeadCards(
  cards: Card[],
  currentBoard: Cell[][],
  deck: Card[],
  discards: Card[]
): {
  updatedCards: Card[];
  updatedDeck: Card[];
  updatedDiscards: Card[];
  swapped: boolean;
  reshuffledCount: number;
} {
  const updatedCards = [...cards];
  let updatedDeck = [...deck];
  let updatedDiscards = [...discards];
  let swappedAny = false;
  let reshuffledCount = 0;

  let guard = 0;
  while (guard < 20) {
    guard++;
    const deadIdx = updatedCards.findIndex((c) => isCardDead(c, currentBoard));
    if (deadIdx === -1) break;

    swappedAny = true;
    const [deadCard] = updatedCards.splice(deadIdx, 1);
    const drawn = discardAndDraw(deadCard, updatedDeck, updatedDiscards);
    updatedDeck = drawn.nextDeck;
    updatedDiscards = drawn.nextDiscards;
    if (drawn.reshuffledCount > 0) {
      reshuffledCount = drawn.reshuffledCount;
    }

    if (drawn.replacement) {
      updatedCards.push(drawn.replacement);
    }
  }

  return {
    updatedCards,
    updatedDeck,
    updatedDiscards,
    swapped: swappedAny,
    reshuffledCount,
  };
}

function evaluateBoardSpot(board: Cell[][], row: number, col: number, color: ChipColor): number {
  let score = 1;
  // Slightly prefer central spaces when opening
  const centerDist = Math.abs(row - 4.5) + Math.abs(col - 4.5);
  score += Math.max(0, 4.5 - centerDist) * 0.4;

  const directions = [
    { dr: 0, dc: 1 },
    { dr: 1, dc: 0 },
    { dr: 1, dc: 1 },
    { dr: -1, dc: 1 },
  ];

  for (const { dr, dc } of directions) {
    for (let i = -4; i <= 0; i++) {
      let matchMy = 0;
      let matchOpp = 0;
      let corners = 0;
      let validWindow = true;

      for (let j = 0; j < 5; j++) {
        const r = row + dr * (i + j);
        const c = col + dc * (i + j);
        if (r < 0 || r >= 10 || c < 0 || c >= 10) {
          validWindow = false;
          break;
        }
        const cell = board[r][c];
        if (cell.isCorner) corners++;
        else if (cell.chip === color) matchMy++;
        else if (cell.chip !== null && cell.chip !== color) matchOpp++;
      }

      if (!validWindow) continue;
      if (matchOpp === 0) {
        const total = matchMy + corners;
        if (total === 4) score += 120; // Immediate sequence!
        else if (total === 3) score += 18;
        else if (total === 2) score += 6;
        else score += 2;
      }
      if (matchMy === 0) {
        const oppTotal = matchOpp + corners;
        if (oppTotal === 4) score += 90; // Must block winning line!
        else if (oppTotal === 3) score += 20;
      }
    }
  }

  return score;
}

export function GameProvider({ children }: { children: React.ReactNode }) {
  const { profile, recordMatchResult } = useUser();
  const [board, setBoard] = useState<Cell[][]>([]);
  const hasRecorded = useRef(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [drawDeck, setDrawDeck] = useState<Card[]>([]);
  const [discardPile, setDiscardPile] = useState<Card[]>([]);
  const [status, setStatus] = useState<GameStatus>("setup");
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<AIDifficulty>("medium");
  const [betAmount, setBetAmount] = useState(0);
  const [gameMode, setGameMode] = useState<"singleplayer" | "multiplayer">("singleplayer");
  const [boardMode, setBoardMode] = useState<"classic" | "shuffled">("classic");
  const [linesToWinOption, setLinesToWinOption] = useState<LinesToWinOption>("classic");
  const [activeChallengeLevel, setActiveChallengeLevel] = useState<number | null>(null);
  const [lastMatchReward, setLastMatchReward] = useState<MatchRewardSummary | null>(null);
  const [turnTimerSeconds, setTurnTimerSeconds] = useState(DEFAULT_TIMER_SECONDS);
  const [timeLeft, setTimeLeft] = useState(DEFAULT_TIMER_SECONDS);
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);
  const [winningCoordinates, setWinningCoordinates] = useState<[number, number][]>([]);
  const [lastMoveCoord, setLastMoveCoord] = useState<[number, number] | null>(null);
  const [lastSequenceEvent, setLastSequenceEvent] = useState<{
    id: number;
    playerName: string;
    color: ChipColor;
  } | null>(null);
  const [lastReshuffleEvent, setLastReshuffleEvent] = useState<{
    id: number;
    count: number;
  } | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [localPlayerName, setLocalPlayerName] = useState<string | null>(null);
  const [latestReaction, setLatestReaction] = useState<ReactionMessage | null>(null);
  const lastRoomVersionRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);
  const roomStateRef = useRef({
    currentPlayerIndex,
    players,
    localPlayerName,
    profile,
    turnTimerSeconds,
  });
  useEffect(() => {
    roomStateRef.current = {
      currentPlayerIndex,
      players,
      localPlayerName,
      profile,
      turnTimerSeconds,
    };
  }, [currentPlayerIndex, players, localPlayerName, profile, turnTimerSeconds]);

  const syncStateToRoom = useCallback(
    async (
      nextBoard: Cell[][],
      nextPlayers: Player[],
      nextPlayerIdx: number,
      nextWinner: string | null,
      nextCoords: [number, number][],
      nextDeck: Card[],
      nextDiscards: Card[],
      nextLastMoveCoord?: [number, number] | null
    ) => {
      if (!roomCode) return;
      syncInFlightRef.current = true;
      try {
        const res = await fetch("/api/room", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "sync_move",
            roomCode,
            board: nextBoard,
            players: nextPlayers,
            currentPlayerIndex: nextPlayerIdx,
            winnerId: nextWinner,
            winningCoordinates: nextCoords,
            lastMoveCoord: nextLastMoveCoord ?? null,
            drawDeck: nextDeck,
            discardPile: nextDiscards,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as RoomState;
          if (typeof data.version === "number") {
            lastRoomVersionRef.current = Math.max(lastRoomVersionRef.current, data.version);
          }
        }
      } catch {
        // Silent network retry on next poll/move
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [roomCode]
  );

  const sendReaction = useCallback(
    (message?: string, emoji?: string) => {
      const senderName = localPlayerName || profile?.username || "Player";
      const reaction: ReactionMessage = { sender: senderName, message, emoji, timestamp: Date.now() };
      setLatestReaction(reaction);

      if (!roomCode) return;
      fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_reaction", roomCode, reaction }),
      }).catch(() => {});
    },
    [roomCode, localPlayerName, profile]
  );

  const initGame = useCallback(
    (
      aiDifficulty: AIDifficulty,
      bet: number,
      customOpponents?: { name: string; type: PlayerType }[],
      roomCodeVal?: string,
      isGuest?: boolean,
      guestAssignedName?: string,
      extraOptions?: Pick<
        InitGameOptions,
        "playerColor" | "turnTimerSeconds" | "boardMode" | "linesToWin" | "handSize" | "challengeLevel"
      >
    ) => {
      hasRecorded.current = false;
      const nextTimer =
        extraOptions?.turnTimerSeconds && extraOptions.turnTimerSeconds > 0
          ? extraOptions.turnTimerSeconds
          : DEFAULT_TIMER_SECONDS;
      const nextBoardMode = extraOptions?.boardMode ?? "classic";
      const nextLinesToWin: LinesToWinOption = extraOptions?.linesToWin ?? "classic";
      const preferredColor: ChipColor = extraOptions?.playerColor ?? "blue";

      setBetAmount(bet);
      setBoardMode(nextBoardMode);
      setLinesToWinOption(nextLinesToWin);
      setActiveChallengeLevel(extraOptions?.challengeLevel ?? null);
      setLastMatchReward(null);
      setTurnTimerSeconds(nextTimer);

      const rCode = roomCodeVal || null;
      lastRoomVersionRef.current = 0;
      syncInFlightRef.current = false;
      setRoomCode(rCode);
      setLocalPlayerName(guestAssignedName || null);
      setGameMode(rCode ? "multiplayer" : "singleplayer");

      if (rCode && isGuest) {
        setStatus("playing");
        setWinnerId(null);
        setDifficulty(aiDifficulty);
        setTimeLeft(nextTimer);
        setSelectedCardIndex(null);
        setWinningCoordinates([]);
        setLastMoveCoord(null);
        setLastSequenceEvent(null);
        setLastReshuffleEvent(null);
        return;
      }

      const newBoard = createBoardGrid(nextBoardMode);
      let freshDeck = shuffleDeck(createDeck());
      let discards: Card[] = [];

      const opponents =
        customOpponents && customOpponents.length > 0
          ? customOpponents
          : [{ name: "Ada", type: "ai" as PlayerType }];

      const totalPlayers = 1 + opponents.length;
      const defaultHandSize = totalPlayers === 2 ? 7 : totalPlayers === 3 ? 6 : 5;
      const handSize = extraOptions?.handSize ?? defaultHandSize;

      const playerHandCards: Card[][] = [];
      for (let i = 0; i < totalPlayers; i++) {
        let pCards = freshDeck.splice(0, handSize);
        const swap = autoSwapDeadCards(pCards, newBoard, freshDeck, discards);
        pCards = swap.updatedCards;
        freshDeck = swap.updatedDeck;
        discards = swap.updatedDiscards;
        playerHandCards.push(pCards);
      }

      const p1Name = profile?.username || "Guest";
      const otherColors = (["green", "blue", "red"] as ChipColor[]).filter(
        (c) => c !== preferredColor
      );

      const newPlayers: Player[] = [
        {
          id: "p1",
          name: p1Name,
          type: "human",
          chipColor: preferredColor,
          cards: playerHandCards[0],
          timeoutDots: 5,
        },
      ];

      opponents.forEach((opp, idx) => {
        let color: ChipColor = otherColors[0];
        if (totalPlayers === 3) {
          color = idx === 0 ? otherColors[0] : otherColors[1];
        } else if (totalPlayers === 4) {
          // 2v2 teams: P1 & P3 share color, P2 & P4 share color
          color = idx === 0 ? otherColors[0] : idx === 1 ? preferredColor : otherColors[0];
        }

        const displayName =
          opp.type === "ai" && opp.name === "Ada"
            ? "Ada"
            : opp.name;

        newPlayers.push({
          id: `p${idx + 2}`,
          name: displayName,
          type: opp.type,
          chipColor: color,
          cards: playerHandCards[idx + 1],
          timeoutDots: 5,
        });
      });

      setBoard(newBoard);
      setPlayers(newPlayers);
      setCurrentPlayerIndex(0);
      setDrawDeck(freshDeck);
      setDiscardPile(discards);
      setStatus("playing");
      setWinnerId(null);
      setDifficulty(aiDifficulty);
      setTimeLeft(nextTimer);
      setSelectedCardIndex(null);
      setWinningCoordinates([]);
      setLastMoveCoord(null);
      setLastSequenceEvent(null);
      setLastReshuffleEvent(null);

      if (rCode) {
        let hostToken: string | undefined;
        try {
          hostToken = sessionStorage.getItem(`sx_host_token_${rCode}`) || undefined;
        } catch {
          // Ignore storage error
        }
        setTimeout(() => {
          fetch("/api/room", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "start",
              roomCode: rCode,
              hostToken,
              board: newBoard,
              players: newPlayers,
              drawDeck: freshDeck,
              discardPile: discards,
            }),
          }).catch(() => {});
        }, 250);
      }
    },
    [profile]
  );

  const initMultiplayerGame = useCallback((p1Name: string, p2Name: string, bet: number) => {
    hasRecorded.current = false;
    setBetAmount(bet);
    setGameMode("multiplayer");
    setBoardMode("classic");
    setLinesToWinOption("classic");
    setActiveChallengeLevel(null);
    setLastMatchReward(null);
    setTurnTimerSeconds(DEFAULT_TIMER_SECONDS);
    setRoomCode(null);
    setLocalPlayerName(null);
    const newBoard = createBoardGrid("classic");
    let freshDeck = shuffleDeck(createDeck());
    let discards: Card[] = [];

    const swapP1 = autoSwapDeadCards(freshDeck.splice(0, 7), newBoard, freshDeck, discards);
    const p1Cards = swapP1.updatedCards;
    freshDeck = swapP1.updatedDeck;
    discards = swapP1.updatedDiscards;

    const swapP2 = autoSwapDeadCards(freshDeck.splice(0, 7), newBoard, freshDeck, discards);
    const p2Cards = swapP2.updatedCards;
    freshDeck = swapP2.updatedDeck;
    discards = swapP2.updatedDiscards;

    setBoard(newBoard);
    setPlayers([
      { id: "p1", name: p1Name.trim() || "Player 1", type: "human", chipColor: "blue", cards: p1Cards, timeoutDots: 5 },
      { id: "p2", name: p2Name.trim() || "Player 2", type: "human", chipColor: "green", cards: p2Cards, timeoutDots: 5 },
    ]);
    setCurrentPlayerIndex(0);
    setDrawDeck(freshDeck);
    setDiscardPile(discards);
    setStatus("playing");
    setWinnerId(null);
    setDifficulty("medium");
    setTimeLeft(DEFAULT_TIMER_SECONDS);
    setSelectedCardIndex(null);
    setWinningCoordinates([]);
    setLastMoveCoord(null);
    setLastSequenceEvent(null);
    setLastReshuffleEvent(null);
  }, []);

  const activePlayer = players[currentPlayerIndex];

  const commitTurnMove = useCallback(
    (
      newBoard: Cell[][],
      updatedActiveCards: Card[],
      nextDeck: Card[],
      nextDiscards: Card[],
      moveCoord: [number, number] | null,
      allowWinCheck: boolean,
      playedCardCode?: string
    ) => {
      if (!activePlayer) return;

      const prevSequences = findSequences(board).filter(
        (s) => s.color === activePlayer.chipColor
      );
      const allSequences = findSequences(newBoard);
      const mySequences = allSequences.filter((s) => s.color === activePlayer.chipColor);
      const allWinningCoords = allSequences.flatMap((s) => s.coords);

      if (allowWinCheck && mySequences.length > prevSequences.length) {
        audioEngine.playSequence();
        triggerHaptic([90, 45, 90]);
        setLastSequenceEvent({
          id: Date.now(),
          playerName: activePlayer.name,
          color: activePlayer.chipColor,
        });
      } else {
        audioEngine.playChip();
        triggerHaptic(40);
      }

      setWinningCoordinates(allWinningCoords);
      setLastMoveCoord(moveCoord);
      setBoard(newBoard);

      const nextIndex = (currentPlayerIndex + 1) % players.length;
      const swapCheck = autoSwapDeadCards(
        players[nextIndex].cards,
        newBoard,
        nextDeck,
        nextDiscards
      );

      const finalDeck = swapCheck.swapped ? swapCheck.updatedDeck : nextDeck;
      const finalDiscards = swapCheck.swapped ? swapCheck.updatedDiscards : nextDiscards;

      if (swapCheck.reshuffledCount > 0) {
        setLastReshuffleEvent({ id: Date.now(), count: swapCheck.reshuffledCount });
      }

      const updatedPlayersList = players.map((p, idx) => {
        if (idx === currentPlayerIndex) {
          return {
            ...p,
            cards: updatedActiveCards,
            lastPlayedCard: playedCardCode ?? p.lastPlayedCard,
          };
        }
        if (idx === nextIndex && swapCheck.swapped) return { ...p, cards: swapCheck.updatedCards };
        return p;
      });

      setDrawDeck(finalDeck);
      setDiscardPile(finalDiscards);
      setPlayers(updatedPlayersList);

      const winTarget =
        linesToWinOption === "1"
          ? 1
          : linesToWinOption === "2"
            ? 2
            : players.length === 3
              ? 1
              : 2;
      const isWinner = allowWinCheck && mySequences.length >= winTarget;
      const winner = isWinner ? activePlayer.id : null;

      if (isWinner) {
        setWinnerId(winner);
        setStatus("ended");
      } else {
        setCurrentPlayerIndex(nextIndex);
        setTimeLeft(turnTimerSeconds);
        setSelectedCardIndex(null);
      }

      syncStateToRoom(
        newBoard,
        updatedPlayersList,
        isWinner ? currentPlayerIndex : nextIndex,
        winner,
        allWinningCoords,
        finalDeck,
        finalDiscards,
        moveCoord
      );
    },
    [activePlayer, board, currentPlayerIndex, players, turnTimerSeconds, linesToWinOption, syncStateToRoom]
  );

  const endTurn = useCallback(() => {
    if (status !== "playing" || players.length === 0) return;
    const nextIndex = (currentPlayerIndex + 1) % players.length;
    const swapCheck = autoSwapDeadCards(players[nextIndex].cards, board, drawDeck, discardPile);
    if (swapCheck.swapped) {
      setDrawDeck(swapCheck.updatedDeck);
      setDiscardPile(swapCheck.updatedDiscards);
      if (swapCheck.reshuffledCount > 0) {
        setLastReshuffleEvent({ id: Date.now(), count: swapCheck.reshuffledCount });
      }
      setPlayers((prev) =>
        prev.map((p, idx) => (idx === nextIndex ? { ...p, cards: swapCheck.updatedCards } : p))
      );
    }
    setCurrentPlayerIndex(nextIndex);
    setTimeLeft(turnTimerSeconds);
    setSelectedCardIndex(null);
  }, [status, players, currentPlayerIndex, board, drawDeck, discardPile, turnTimerSeconds]);

  // Countdown tick (only when timer is enabled)
  useEffect(() => {
    if (status !== "playing" || turnTimerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [status, turnTimerSeconds, currentPlayerIndex]);

  // Handle timer expiry cleanly outside state updaters
  useEffect(() => {
    if (status !== "playing" || turnTimerSeconds <= 0 || timeLeft > 0 || players.length === 0) {
      return;
    }

    const myName = localPlayerName || profile?.username || "Guest";
    const isHost = !roomCode || players[0]?.name === myName;
    if (!isHost) return;

    const timer = setTimeout(() => {
      const updatedPlayers = players.map((p, idx) =>
        idx === currentPlayerIndex ? { ...p, timeoutDots: Math.max(0, p.timeoutDots - 1) } : p
      );
      const remainingDots = updatedPlayers[currentPlayerIndex].timeoutDots;
      const nextIndex = (currentPlayerIndex + 1) % players.length;
      const nextWinner = remainingDots === 0 ? players[nextIndex].id : null;

      setPlayers(updatedPlayers);
      if (nextWinner) {
        setWinnerId(nextWinner);
        setStatus("ended");
      } else {
        setCurrentPlayerIndex(nextIndex);
        setTimeLeft(turnTimerSeconds);
        setSelectedCardIndex(null);
      }

      syncStateToRoom(
        board,
        updatedPlayers,
        nextWinner ? currentPlayerIndex : nextIndex,
        nextWinner,
        winningCoordinates,
        drawDeck,
        discardPile
      );
    }, 0);

    return () => clearTimeout(timer);
  }, [
    status,
    turnTimerSeconds,
    timeLeft,
    players,
    currentPlayerIndex,
    localPlayerName,
    profile,
    roomCode,
    board,
    winningCoordinates,
    drawDeck,
    discardPile,
    syncStateToRoom,
  ]);

  const selectCard = useCallback(
    (index: number | null) => {
      if (status !== "playing" || activePlayer?.type !== "human") return;
      setSelectedCardIndex(index);
    },
    [status, activePlayer]
  );

  const playChip = useCallback(
    (row: number, col: number): boolean => {
      if (status !== "playing" || selectedCardIndex === null || !activePlayer) return false;
      const cell = board[row]?.[col];
      if (!cell || cell.isCorner || cell.chip !== null) return false;

      const card = activePlayer.cards[selectedCardIndex];
      if (!card) return false;

      if (isOneEyedJack(card.rank, card.suit)) return false;
      const valid = isTwoEyedJack(card.rank, card.suit) || cell.card === `${card.rank}${card.suit}`;

      if (!valid) {
        audioEngine.playError();
        triggerHaptic([100, 60, 100]);
        return false;
      }

      const newBoard = board.map((r, rIdx) =>
        r.map((c, cIdx) => (rIdx === row && cIdx === col ? { ...c, chip: activePlayer.chipColor } : c))
      );

      const updatedCards = [...activePlayer.cards];
      const [playedCard] = updatedCards.splice(selectedCardIndex, 1);
      const { replacement, nextDeck, nextDiscards, reshuffledCount } = discardAndDraw(
        playedCard,
        drawDeck,
        discardPile
      );
      if (replacement) updatedCards.push(replacement);
      if (reshuffledCount > 0) {
        setLastReshuffleEvent({ id: Date.now(), count: reshuffledCount });
      }

      commitTurnMove(
        newBoard,
        updatedCards,
        nextDeck,
        nextDiscards,
        [row, col],
        true,
        `${playedCard.rank}${playedCard.suit}`
      );
      return true;
    },
    [status, selectedCardIndex, activePlayer, board, discardPile, drawDeck, commitTurnMove]
  );

  const handleRemoveChip = useCallback(
    (row: number, col: number): { ok: boolean; reason?: string } => {
      if (status !== "playing" || selectedCardIndex === null || !activePlayer) {
        return { ok: false, reason: "Select a one-eyed Jack first." };
      }
      const card = activePlayer.cards[selectedCardIndex];
      if (!card || !isOneEyedJack(card.rank, card.suit)) {
        return { ok: false, reason: "Only one-eyed Jacks (J♠, J♥) can remove chips." };
      }

      const cell = board[row]?.[col];
      if (!cell || cell.isCorner || cell.chip === null || cell.chip === activePlayer.chipColor) {
        audioEngine.playError();
        return { ok: false, reason: "Tap an opponent chip to remove it." };
      }

      const sequences = findSequences(board);
      const locked = sequences.some((seq) =>
        seq.coords.some(([sr, sc]) => sr === row && sc === col)
      );
      if (locked) {
        audioEngine.playError();
        return { ok: false, reason: "Chips in a completed sequence cannot be removed." };
      }

      const newBoard = board.map((r, rIdx) =>
        r.map((c, cIdx) => (rIdx === row && cIdx === col ? { ...c, chip: null } : c))
      );

      const updatedCards = [...activePlayer.cards];
      const [playedCard] = updatedCards.splice(selectedCardIndex, 1);
      const { replacement, nextDeck, nextDiscards, reshuffledCount } = discardAndDraw(
        playedCard,
        drawDeck,
        discardPile
      );
      if (replacement) updatedCards.push(replacement);
      if (reshuffledCount > 0) {
        setLastReshuffleEvent({ id: Date.now(), count: reshuffledCount });
      }

      commitTurnMove(
        newBoard,
        updatedCards,
        nextDeck,
        nextDiscards,
        [row, col],
        false,
        `${playedCard.rank}${playedCard.suit}`
      );
      return { ok: true };
    },
    [status, selectedCardIndex, activePlayer, board, discardPile, drawDeck, commitTurnMove]
  );

  const playJokerChip = useCallback(
    (row: number, col: number): boolean => {
      if (status !== "playing" || !activePlayer) return false;
      const cell = board[row]?.[col];
      if (!cell || cell.isCorner || cell.chip !== null) {
        audioEngine.playError();
        return false;
      }

      const newBoard = board.map((r, rIdx) =>
        r.map((c, cIdx) => (rIdx === row && cIdx === col ? { ...c, chip: activePlayer.chipColor } : c))
      );

      commitTurnMove(newBoard, [...activePlayer.cards], drawDeck, discardPile, [row, col], true);
      return true;
    },
    [status, activePlayer, board, drawDeck, discardPile, commitTurnMove]
  );

  const swapHandCard = useCallback(
    (cardIndex: number): boolean => {
      if (status !== "playing" || !activePlayer) return false;
      if (cardIndex < 0 || cardIndex >= activePlayer.cards.length) return false;

      const updatedCards = [...activePlayer.cards];
      const [discarded] = updatedCards.splice(cardIndex, 1);
      const { replacement, nextDeck, nextDiscards, reshuffledCount } = discardAndDraw(
        discarded,
        drawDeck,
        discardPile
      );
      if (replacement) updatedCards.push(replacement);
      if (reshuffledCount > 0) {
        setLastReshuffleEvent({ id: Date.now(), count: reshuffledCount });
      }

      setDrawDeck(nextDeck);
      setDiscardPile(nextDiscards);

      const updatedPlayersList = players.map((p, idx) =>
        idx === currentPlayerIndex ? { ...p, cards: updatedCards } : p
      );
      setPlayers(updatedPlayersList);
      setSelectedCardIndex(null);
      audioEngine.playCoin();

      syncStateToRoom(board, updatedPlayersList, currentPlayerIndex, null, winningCoordinates, nextDeck, nextDiscards);
      return true;
    },
    [status, activePlayer, board, drawDeck, discardPile, currentPlayerIndex, players, winningCoordinates, syncStateToRoom]
  );

  const executeAITurn = useCallback(() => {
    if (!activePlayer || activePlayer.type !== "ai") return;

    interface AIMove {
      cardIndex: number;
      row: number;
      col: number;
      score: number;
      type: "place" | "remove";
    }

    const possibleMoves: AIMove[] = [];
    const opponent = players.find((p) => p.chipColor !== activePlayer.chipColor);
    const opponentColor: ChipColor =
      opponent?.chipColor || (activePlayer.chipColor === "green" ? "blue" : "green");
    const lockedSequences = findSequences(board);

    activePlayer.cards.forEach((card, cardIndex) => {
      const twoEyed = isTwoEyedJack(card.rank, card.suit);
      const oneEyed = isOneEyedJack(card.rank, card.suit);
      const cardCode = `${card.rank}${card.suit}`;

      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          const cell = board[r][c];
          if (cell.isCorner) continue;

          if (twoEyed && cell.chip === null) {
            let baseScore = evaluateBoardSpot(board, r, c, activePlayer.chipColor);
            if ((difficulty === "hard" || difficulty === "expert") && baseScore < 85) {
              baseScore -= 25;
            }
            possibleMoves.push({ cardIndex, row: r, col: c, score: baseScore, type: "place" });
          } else if (oneEyed) {
            if (cell.chip !== null && cell.chip !== activePlayer.chipColor) {
              const isLocked = lockedSequences.some((seq) =>
                seq.coords.some(([sr, sc]) => sr === r && sc === c)
              );
              if (!isLocked) {
                const oppThreat = evaluateBoardSpot(board, r, c, opponentColor);
                let baseScore = 10;
                if (difficulty === "hard" || difficulty === "expert") {
                  baseScore = oppThreat >= 85 ? 110 : oppThreat >= 20 ? 32 : 4;
                } else {
                  baseScore += oppThreat * 0.6;
                }
                possibleMoves.push({ cardIndex, row: r, col: c, score: baseScore, type: "remove" });
              }
            }
          } else if (cell.card === cardCode && cell.chip === null) {
            possibleMoves.push({
              cardIndex,
              row: r,
              col: c,
              score: evaluateBoardSpot(board, r, c, activePlayer.chipColor),
              type: "place",
            });
          }
        }
      }
    });

    if (possibleMoves.length === 0) {
      endTurn();
      return;
    }

    let selectedMove: AIMove;
    if (difficulty === "easy") {
      selectedMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
    } else {
      possibleMoves.sort((a, b) => b.score - a.score);
      if (difficulty === "medium" && Math.random() < 0.25) {
        const poolSize = Math.min(possibleMoves.length, 3);
        selectedMove = possibleMoves[Math.floor(Math.random() * poolSize)];
      } else {
        selectedMove = possibleMoves[0];
      }
    }

    const newBoard = board.map((r, rIdx) =>
      r.map((c, cIdx) => {
        if (rIdx !== selectedMove.row || cIdx !== selectedMove.col) return c;
        return { ...c, chip: selectedMove.type === "place" ? activePlayer.chipColor : null };
      })
    );

    const updatedCards = [...activePlayer.cards];
    const [playedCard] = updatedCards.splice(selectedMove.cardIndex, 1);
    const { replacement, nextDeck, nextDiscards, reshuffledCount } = discardAndDraw(
      playedCard,
      drawDeck,
      discardPile
    );
    if (replacement) updatedCards.push(replacement);
    if (reshuffledCount > 0) {
      setLastReshuffleEvent({ id: Date.now(), count: reshuffledCount });
    }

    commitTurnMove(
      newBoard,
      updatedCards,
      nextDeck,
      nextDiscards,
      [selectedMove.row, selectedMove.col],
      selectedMove.type === "place",
      `${playedCard.rank}${playedCard.suit}`
    );
  }, [activePlayer, players, board, difficulty, discardPile, drawDeck, endTurn, commitTurnMove]);

  // Trigger AI turn with natural human-like thinking pace (and occasional friendly chat in quick match)
  useEffect(() => {
    if (status !== "playing" || !activePlayer || activePlayer.type !== "ai") return;
    const myName = localPlayerName || profile?.username || "Guest";
    const isHost = !roomCode || players[0]?.name === myName;
    if (!isHost) return;

    const isQuickMatch =
      typeof window !== "undefined" &&
      sessionStorage.getItem("sequence_x_match_origin") === "quick";
    const delayMs = isQuickMatch
      ? 2400 + Math.floor(Math.random() * 1400)
      : 750 + Math.floor(Math.random() * 450);

    const aiTimeout = setTimeout(() => {
      if (isQuickMatch && Math.random() < 0.14) {
        const quips = ["Nice move!", "Hmm, good play.", "Watch this!", "Close one!"];
        const emojis = ["👍", "🔥", "😄", "🤔"];
        setLatestReaction({
          sender: activePlayer.name,
          message: quips[Math.floor(Math.random() * quips.length)],
          emoji: emojis[Math.floor(Math.random() * emojis.length)],
          timestamp: Date.now(),
        });
      }
      executeAITurn();
    }, delayMs);

    return () => clearTimeout(aiTimeout);
  }, [status, activePlayer, roomCode, players, localPlayerName, profile, executeAITurn]);

  // Poll online room state at high frequency without resetting interval on every turn
  useEffect(() => {
    if (!roomCode) return;
    let cancelled = false;
    let pollInFlight = false;

    const pollRoom = async () => {
      if (cancelled || pollInFlight || syncInFlightRef.current) return;
      pollInFlight = true;
      try {
        const { localPlayerName: lName, profile: prof, turnTimerSeconds: timerSec } =
          roomStateRef.current;
        const myName = lName || prof?.username || "Guest";

        const res = await fetch(`/api/room?roomCode=${roomCode}&t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled || syncInFlightRef.current) return;
        const data = (await res.json()) as RoomState;

        if (data.latestReaction && data.latestReaction.sender !== myName) {
          setLatestReaction((prev) =>
            !prev || prev.timestamp < data.latestReaction!.timestamp ? data.latestReaction! : prev
          );
        }

        const isNewerVersion =
          typeof data.version === "number" && data.version > lastRoomVersionRef.current;

        if (isNewerVersion && (data.status === "playing" || data.status === "ended")) {
          lastRoomVersionRef.current = data.version;
          if (data.board) setBoard(data.board);
          if (data.players) setPlayers(data.players);
          if (typeof data.currentPlayerIndex === "number") {
            setCurrentPlayerIndex(data.currentPlayerIndex);
          }
          if (data.winnerId !== undefined) setWinnerId(data.winnerId);
          setWinningCoordinates(data.winningCoordinates || []);
          if (data.lastMoveCoord !== undefined) setLastMoveCoord(data.lastMoveCoord);
          if (data.drawDeck) setDrawDeck(data.drawDeck);
          if (data.discardPile) setDiscardPile(data.discardPile);
          if (data.turnExpiresAt && timerSec > 0) {
            setTimeLeft(Math.max(0, Math.ceil((data.turnExpiresAt - Date.now()) / 1000)));
          }
          setStatus(data.status === "ended" ? "ended" : "playing");
        }
      } catch {
        // Silent polling retry
      } finally {
        pollInFlight = false;
      }
    };

    void pollRoom();
    const interval = setInterval(() => {
      void pollRoom();
    }, 450);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomCode]);

  // Record stats & history once on match end (server-saved for accounts, memory-only for guests)
  useEffect(() => {
    if (status !== "ended" || !winnerId || hasRecorded.current) return;
    hasRecorded.current = true;

    // Do not record XP/history/tournament flags for local same-device pass & play
    const isLocalPassAndPlayMatch = gameMode === "multiplayer" && !roomCode && !localPlayerName;
    if (isLocalPassAndPlayMatch) return;

    const myName = localPlayerName || profile?.username || "Guest";
    const myPlayer = players.find((p) => p.name === myName) || players[0];
    const myColor: ChipColor = myPlayer?.chipColor || "blue";
    const won = winnerId === myPlayer?.id;
    const sequencesCount = findSequences(board).filter((s) => s.color === myColor).length;
    const coinsWon = won && betAmount > 0 ? Math.floor(betAmount * 1.8) : 0;
    const opponent = players.find((p) => p.id !== myPlayer?.id);

    const newEntry: MatchHistoryEntry = {
      id: Date.now(),
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      opponent:
        activeChallengeLevel
          ? `Stage ${activeChallengeLevel} · ${opponent?.name || "Bot"}`
          : opponent?.type === "ai"
            ? `${opponent.name} (${difficulty})`
            : opponent?.name || "Opponent",
      wager: betAmount,
      result: won ? "WON" : "LOST",
      coinsDiff: won ? coinsWon - betAmount : -betAmount,
      sequences: sequencesCount,
    };

    const xpGained = calculateMatchXp({
      won,
      sequencesCount,
      difficulty,
    });

    const summary = recordMatchResult(won, coinsWon, sequencesCount, {
      isSingleplayer: gameMode === "singleplayer",
      entry: newEntry,
      xpGained,
      challengeLevel: activeChallengeLevel,
    });
    if (summary) {
      setTimeout(() => setLastMatchReward(summary), 0);
    }

    if (typeof window !== "undefined") {
      try {
        if (sessionStorage.getItem("sequence_x_tournament_active") === "true") {
          sessionStorage.setItem("sequence_x_tournament_last_match", won ? "won" : "lost");
          sessionStorage.removeItem("sequence_x_tournament_active");
        }
      } catch {
        // Ignore session storage errors
      }
    }
  }, [
    status,
    winnerId,
    board,
    betAmount,
    gameMode,
    roomCode,
    difficulty,
    players,
    localPlayerName,
    profile,
    activeChallengeLevel,
    recordMatchResult,
  ]);

  return (
    <GameContext.Provider
      value={{
        board,
        players,
        currentPlayerIndex,
        drawDeckCount: drawDeck.length,
        discardPile,
        status,
        winnerId,
        difficulty,
        betAmount,
        gameMode,
        boardMode,
        linesToWinOption,
        activeChallengeLevel,
        lastMatchReward,
        turnTimerSeconds,
        timeLeft,
        selectedCardIndex,
        winningCoordinates,
        lastMoveCoord,
        lastSequenceEvent,
        lastReshuffleEvent,
        localPlayerName,
        roomCode,
        latestReaction,
        initGame,
        initMultiplayerGame,
        selectCard,
        playChip,
        playJokerChip,
        handleRemoveChip,
        swapHandCard,
        endTurn,
        sendReaction,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error("useGame must be used within a GameProvider");
  }
  return context;
}
