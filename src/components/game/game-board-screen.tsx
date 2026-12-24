"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useGame } from "@/store/game-store";
import { useNavigation } from "@/store/navigation-store";
import { useUser } from "@/store/user-store";
import { useToast } from "@/components/ui/toast";
import {
  Volume2,
  VolumeX,
  Palette,
  Settings,
  HelpCircle,
  MessageSquare,
  Lightbulb,
  Shuffle,
  Sparkles,
  History,
  X,
  LogOut,
  RotateCcw,
  Users,
  Trophy,
  Clock,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  findSequences,
  formatCardLabel,
  isOneEyedJack,
  isTwoEyedJack,
} from "@/utils/sequence-utils";
import { ChipColor, Suit } from "@/types/game";
import { audioEngine } from "@/utils/audio-engine";
import { CHIP_META, getBoardStyle } from "@/utils/themes";
import { CHALLENGE_LEVELS } from "@/utils/progression";
import { BrandMark } from "./brand-mark";
import { PokerChip } from "./poker-chip";
import { BoardCardFace, HandCardFace, CardBack } from "./playing-card";
import { TableThemePicker } from "@/components/ui/table-theme-picker";
import { HowToPlayModal } from "@/components/ui/how-to-play-modal";

export default function GameBoardScreen() {
  const { navigateTo } = useNavigation();
  const { showToast } = useToast();
  const { profile, deductCoins } = useUser();
  const {
    board,
    players,
    currentPlayerIndex,
    drawDeckCount,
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
    selectCard,
    playChip,
    playJokerChip,
    handleRemoveChip,
    swapHandCard,
    sendReaction,
  } = useGame();

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showHighlights, setShowHighlights] = useState(true);
  const [showPassOverlay, setShowPassOverlay] = useState(false);
  const historyLogs = profile?.matchHistory || [];
  const [showChatPanel, setShowChatPanel] = useState(false);
  const [activeReactionBanner, setActiveReactionBanner] = useState<{
    sender: string;
    message?: string;
    emoji?: string;
  } | null>(null);
  const [floatingEmojis, setFloatingEmojis] = useState<{ id: string; emoji: string; x: number }[]>(
    []
  );
  const [sequenceBanner, setSequenceBanner] = useState<{
    playerName: string;
    color: ChipColor;
  } | null>(null);

  const [jokerCount, setJokerCount] = useState(10);
  const [hintCount, setHintCount] = useState(10);
  const [swapCount, setSwapCount] = useState(10);
  const [jokerActive, setJokerActive] = useState(false);
  const [highlightedCells, setHighlightedCells] = useState<string[]>([]);

  const [musicEnabled, setMusicEnabled] = useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("musicEnabled") !== "false";
  });
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("soundEnabled") !== "false";
  });
  const [vibrationEnabled, setVibrationEnabled] = useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("vibrationEnabled") !== "false";
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("musicEnabled", String(musicEnabled));
      localStorage.setItem("soundEnabled", String(soundEnabled));
      localStorage.setItem("vibrationEnabled", String(vibrationEnabled));
    }
    audioEngine.updateVolumeSettings();
  }, [musicEnabled, soundEnabled, vibrationEnabled]);

  const activeBoardStyle = useMemo(
    () => getBoardStyle(profile?.activeBoardStyle),
    [profile?.activeBoardStyle]
  );

  const isQuickMatch =
    typeof window !== "undefined" &&
    sessionStorage.getItem("sequence_x_match_origin") === "quick";
  const isLocalPassAndPlay = gameMode === "multiplayer" && !roomCode && !localPlayerName;
  const myName = localPlayerName || profile?.username || "Guest";
  const activePlayer = players[currentPlayerIndex];
  const isMyTurn = isLocalPassAndPlay
    ? activePlayer?.type === "human"
    : activePlayer?.type === "human" && activePlayer?.name === myName;

  const myPlayer = useMemo(() => {
    if (isLocalPassAndPlay) return activePlayer || players[0];
    return players.find((p) => p.name === myName) || players[0];
  }, [isLocalPassAndPlay, activePlayer, players, myName]);

  const sequences = useMemo(() => findSequences(board), [board]);
  const sequenceCountsByColor = useMemo(() => {
    const counts: Record<ChipColor, number> = { blue: 0, green: 0, red: 0 };
    for (const seq of sequences) counts[seq.color]++;
    return counts;
  }, [sequences]);

  const winningKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const [r, c] of winningCoordinates) set.add(`${r}-${c}`);
    return set;
  }, [winningCoordinates]);

  const uniqueTeamColors = useMemo(() => {
    const list: ChipColor[] = [];
    for (const p of players) {
      if (!list.includes(p.chipColor)) list.push(p.chipColor);
    }
    return list;
  }, [players]);

  const winTarget =
    linesToWinOption === "1"
      ? 1
      : linesToWinOption === "2"
        ? 2
        : players.length === 3
          ? 1
          : 2;

  // Pass-the-phone overlay on local multiplayer turn switch
  const prevTurnRef = useRef(currentPlayerIndex);
  useEffect(() => {
    if (!isLocalPassAndPlay || status !== "playing") return;
    if (prevTurnRef.current !== currentPlayerIndex) {
      prevTurnRef.current = currentPlayerIndex;
      const timer = setTimeout(() => setShowPassOverlay(true), 0);
      return () => clearTimeout(timer);
    }
  }, [currentPlayerIndex, isLocalPassAndPlay, status]);

  // Sequence celebration toast/banner driven by explicit event from game store
  const lastSeqIdRef = useRef(0);
  useEffect(() => {
    if (!lastSequenceEvent || lastSequenceEvent.id === lastSeqIdRef.current) return;
    lastSeqIdRef.current = lastSequenceEvent.id;
    const tShow = setTimeout(
      () =>
        setSequenceBanner({
          playerName: lastSequenceEvent.playerName,
          color: lastSequenceEvent.color,
        }),
      0
    );
    const tHide = setTimeout(() => setSequenceBanner(null), 2100);
    return () => {
      clearTimeout(tShow);
      clearTimeout(tHide);
    };
  }, [lastSequenceEvent]);

  // Notify player when discard pile is reshuffled back into the draw deck
  const lastReshuffleIdRef = useRef(0);
  useEffect(() => {
    if (!lastReshuffleEvent || lastReshuffleEvent.id === lastReshuffleIdRef.current) return;
    lastReshuffleIdRef.current = lastReshuffleEvent.id;
    showToast(
      `Deck empty — reshuffled ${lastReshuffleEvent.count} played card${lastReshuffleEvent.count === 1 ? "" : "s"} back into the pile.`,
      "info"
    );
  }, [lastReshuffleEvent, showToast]);

  // Reaction floating emojis & bubble
  const lastReactionRef = useRef(0);
  useEffect(() => {
    if (!latestReaction || latestReaction.timestamp <= lastReactionRef.current) return;
    lastReactionRef.current = latestReaction.timestamp;

    const tBanner = setTimeout(() => {
      setActiveReactionBanner({
        sender: latestReaction.sender,
        message: latestReaction.message,
        emoji: latestReaction.emoji,
      });
      if (latestReaction.emoji) {
        const id = `${latestReaction.timestamp}-${Math.random().toString(36).slice(2, 6)}`;
        const x = 18 + Math.random() * 64;
        setFloatingEmojis((prev) => [...prev, { id, emoji: latestReaction.emoji!, x }]);
        setTimeout(() => {
          setFloatingEmojis((prev) => prev.filter((item) => item.id !== id));
        }, 2100);
      }
    }, 0);

    const tClear = setTimeout(() => setActiveReactionBanner(null), 3500);
    return () => {
      clearTimeout(tBanner);
      clearTimeout(tClear);
    };
  }, [latestReaction]);

  const selectedCard =
    selectedCardIndex !== null && myPlayer ? myPlayer.cards[selectedCardIndex] || null : null;

  const isSelectedTwoEyed = selectedCard
    ? isTwoEyedJack(selectedCard.rank, selectedCard.suit)
    : false;
  const isSelectedOneEyed = selectedCard
    ? isOneEyedJack(selectedCard.rank, selectedCard.suit)
    : false;

  // Compute valid targets once per render for clean focus-by-dimming
  const targetSets = useMemo(() => {
    const placeKeys = new Set<string>();
    const removeKeys = new Set<string>();
    if (!isMyTurn || !activePlayer) return { placeKeys, removeKeys };

    if (jokerActive) {
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          const cell = board[r]?.[c];
          if (cell && !cell.isCorner && cell.chip === null) {
            placeKeys.add(`${r}-${c}`);
          }
        }
      }
      return { placeKeys, removeKeys };
    }

    if (!selectedCard) return { placeKeys, removeKeys };

    const code = `${selectedCard.rank}${selectedCard.suit}`;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const cell = board[r]?.[c];
        if (!cell || cell.isCorner) continue;

        if (isSelectedTwoEyed && cell.chip === null) {
          placeKeys.add(`${r}-${c}`);
        } else if (isSelectedOneEyed) {
          if (
            cell.chip !== null &&
            cell.chip !== activePlayer.chipColor &&
            !winningKeySet.has(`${r}-${c}`)
          ) {
            removeKeys.add(`${r}-${c}`);
          }
        } else if (cell.card === code && cell.chip === null) {
          placeKeys.add(`${r}-${c}`);
        }
      }
    }
    return { placeKeys, removeKeys };
  }, [
    isMyTurn,
    activePlayer,
    board,
    jokerActive,
    selectedCard,
    isSelectedTwoEyed,
    isSelectedOneEyed,
    winningKeySet,
  ]);

  const hasActiveSelection =
    showHighlights &&
    isMyTurn &&
    (jokerActive || (selectedCard !== null && (targetSets.placeKeys.size > 0 || targetSets.removeKeys.size > 0)));

  const handPrompt = useMemo(() => {
    if (status !== "playing") return "Match finished.";
    if (!isMyTurn) {
      return activePlayer?.type === "ai"
        ? `You can pick a card when it is your turn.`
        : `Waiting for ${activePlayer?.name || "opponent"}…`;
    }
    if (jokerActive) return "Tap any open board space to place your Joker chip.";
    if (!selectedCard) return "Select a card in your hand to highlight its spaces.";
    if (isSelectedTwoEyed) return "Wild card — place your chip on any open space.";
    if (isSelectedOneEyed) {
      return targetSets.removeKeys.size > 0
        ? "Tap a highlighted opponent chip to remove it."
        : "No removable opponent chips on the board.";
    }
    return `Place it on a highlighted ${formatCardLabel(selectedCard.rank, selectedCard.suit)}.`;
  }, [
    status,
    isMyTurn,
    activePlayer,
    jokerActive,
    selectedCard,
    isSelectedTwoEyed,
    isSelectedOneEyed,
    targetSets.removeKeys.size,
  ]);

  const handleCellClick = (r: number, c: number) => {
    if (!isMyTurn) return;

    if (jokerActive) {
      if (jokerCount <= 0) {
        showToast("No Joker boosters left.", "error");
        setJokerActive(false);
        return;
      }
      if (playJokerChip(r, c)) {
        setJokerCount((prev) => prev - 1);
        setJokerActive(false);
      } else {
        showToast("Choose an empty space for your Joker chip.", "error");
      }
      return;
    }

    if (selectedCardIndex === null || !selectedCard) {
      showToast("Pick a card from your hand first.", "info");
      return;
    }

    if (isSelectedOneEyed) {
      const result = handleRemoveChip(r, c);
      if (!result.ok && result.reason) {
        showToast(result.reason, "error");
      }
    } else {
      const ok = playChip(r, c);
      if (!ok) {
        showToast("That space doesn't match your selected card.", "error");
      }
    }
  };

  const handleJokerClick = () => {
    if (!isMyTurn) {
      showToast("Wait for your turn to use boosters.", "info");
      return;
    }
    if (jokerCount <= 0) {
      showToast("No Joker boosters remaining.", "error");
      return;
    }
    audioEngine.playClick();
    setJokerActive((prev) => !prev);
    setHighlightedCells([]);
  };

  const handleHintClick = () => {
    if (!isMyTurn || !activePlayer) {
      showToast("Wait for your turn to use boosters.", "info");
      return;
    }
    if (hintCount <= 0) {
      showToast("No Hint boosters remaining.", "error");
      return;
    }
    const myCodes = new Set(activePlayer.cards.map((c) => `${c.rank}${c.suit}`));
    const coords: string[] = [];
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const cell = board[r][c];
        if (!cell.isCorner && cell.chip === null && myCodes.has(cell.card)) {
          coords.push(`${r}-${c}`);
        }
      }
    }
    if (coords.length === 0) {
      showToast("No matching open spaces for your hand.", "info");
      return;
    }
    audioEngine.playClick();
    setJokerActive(false);
    setHighlightedCells(coords);
    setHintCount((prev) => prev - 1);
    setTimeout(() => setHighlightedCells([]), 3200);
  };

  const handleSwapClick = () => {
    if (!isMyTurn) {
      showToast("Wait for your turn to swap a card.", "info");
      return;
    }
    if (swapCount <= 0) {
      showToast("No card swaps remaining.", "error");
      return;
    }
    if (selectedCardIndex === null) {
      showToast("Select a card in your hand first.", "info");
      return;
    }
    if (swapHandCard(selectedCardIndex)) {
      setSwapCount((prev) => prev - 1);
      showToast("Card swapped for a fresh draw.", "success");
    }
  };

  const openHistoryModal = () => {
    audioEngine.playClick();
    setShowHistoryModal(true);
  };

  // Keyboard shortcuts: 1-7 selects hand cards, Escape clears selection / closes modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        setShowSettings(false);
        setShowTutorial(false);
        setShowThemePicker(false);
        setShowHistoryModal(false);
        setShowChatPanel(false);
        setShowLeaveModal(false);
        setJokerActive(false);
        selectCard(null);
        return;
      }
      if (!isMyTurn || !myPlayer) return;
      const num = Number(e.key);
      if (num >= 1 && num <= myPlayer.cards.length) {
        const idx = num - 1;
        audioEngine.playClick();
        setJokerActive(false);
        selectCard(selectedCardIndex === idx ? null : idx);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMyTurn, myPlayer, selectedCardIndex, selectCard]);

  const handlePlayAgain = () => {
    const opponents = players.slice(1).map((p) => ({ name: p.name, type: p.type }));
    if (betAmount > 0) {
      if ((profile?.coins ?? 0) < betAmount) {
        showToast("Not enough coins for that wager.", "error");
        navigateTo("home");
        return;
      }
      if (!deductCoins(betAmount)) {
        showToast("Unable to start match.", "error");
        return;
      }
    }
    audioEngine.playClick();
    setJokerCount(10);
    setHintCount(10);
    setSwapCount(10);
    setJokerActive(false);
    setHighlightedCells([]);
    setShowPassOverlay(false);
    initGame(difficulty, betAmount, opponents, undefined, false, undefined, {
      playerColor: players[0]?.chipColor || "blue",
      turnTimerSeconds,
      boardMode,
      linesToWin: linesToWinOption,
    });
  };

  const winnerPlayer = players.find((p) => p.id === winnerId);
  const didIWin = winnerPlayer && winnerPlayer.name === myName;

  if (!board || board.length === 0) {
    return (
      <div className="min-h-screen felt-canvas flex flex-col items-center justify-center gap-4 p-6 text-center">
        <BrandMark size="lg" />
        <p className="text-sm text-[var(--ink-on-felt-muted)]">No active match right now.</p>
        <button
          onClick={() => navigateTo("home")}
          className="px-5 py-2.5 rounded-full bg-[#E5BE5C] hover:bg-[#ECCD78] text-[#13211B] font-semibold text-sm cursor-pointer transition-colors"
        >
          Back to lobby
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh felt-canvas text-[var(--ink-on-felt)] flex flex-col select-none relative overflow-x-hidden pb-[env(safe-area-inset-bottom)]">
      {/* Calm, uncluttered header bar modeled after play-sequence.com */}
      <header className="w-full border-b border-white/10 bg-[var(--table-bar)]/70 backdrop-blur-md sticky top-0 z-30 shrink-0">
        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-2">
          {/* Left: Brand + quiet nav links */}
          <div className="flex items-center gap-4 min-w-0 shrink-0">
            <button
              onClick={() => {
                audioEngine.playClick();
                setShowLeaveModal(true);
              }}
              className="cursor-pointer shrink-0 hover:opacity-90 transition-opacity"
              aria-label="Return to lobby"
            >
              <BrandMark size="md" compactOnMobile />
            </button>

            <nav className="hidden md:flex items-center gap-4 text-xs font-medium text-white/65">
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setShowTutorial(true);
                }}
                className="hover:text-white transition-colors cursor-pointer"
              >
                How to play
              </button>
              <button
                onClick={openHistoryModal}
                className="hover:text-white transition-colors cursor-pointer"
              >
                History
              </button>
            </nav>
          </div>

          {/* Center: Turn status pill */}
          <div className="flex items-center gap-2 min-w-0 shrink">
            <div
              className={`inline-flex items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-5 py-1.5 text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap max-w-[180px] sm:max-w-none ${
                status === "ended"
                  ? "bg-white/12 text-white border border-white/20"
                  : isMyTurn
                    ? "bg-[#E5BE5C] text-[#13211B] shadow-[0_0_20px_rgba(229,190,92,0.42)]"
                    : "bg-black/30 text-white/85 border border-white/12"
              }`}
            >
              <span className="truncate">
                {status === "ended"
                  ? "Game over"
                  : isMyTurn
                    ? isLocalPassAndPlay
                      ? `${activePlayer?.name}'s turn`
                      : "Your turn"
                    : `${activePlayer?.name || "Opponent"}'s turn`}
              </span>
              {status === "playing" && turnTimerSeconds > 0 && (
                <span
                  className={`inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold pl-2 border-l ${
                    isMyTurn
                      ? "border-[#13211B]/25 text-[#13211B]"
                      : "border-white/20 text-white"
                  } ${timeLeft <= 10 ? "!text-[#DC2626] animate-pulse" : ""}`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {timeLeft}s
                </span>
              )}
            </div>
          </div>

          {/* Right: quiet icon controls + primary New game pill */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => {
                setSoundEnabled((prev) => !prev);
                audioEngine.playClick();
              }}
              aria-label={soundEnabled ? "Mute sound" : "Unmute sound"}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                audioEngine.playClick();
                setShowThemePicker(true);
              }}
              aria-label="Change table colour"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                audioEngine.playClick();
                setShowSettings(true);
              }}
              aria-label="Settings"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                audioEngine.playClick();
                setShowLeaveModal(true);
              }}
              className="hidden sm:inline-flex items-center rounded-full bg-[#E5BE5C] hover:bg-[#ECCD78] text-[#13211B] text-xs font-semibold px-3.5 py-1.5 cursor-pointer transition-colors"
            >
              New game
            </button>
          </div>
        </div>
      </header>

      {/* Main two-column tabletop */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-2 sm:px-5 py-2.5 sm:py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_380px] gap-3 sm:gap-4 lg:gap-6 items-start">
        {/* Left: 10x10 Board inside styled bezel */}
        <section className="w-full flex flex-col items-center">
          <div
            className="w-full max-w-[760px] lg:max-w-[min(820px,calc(100dvh-104px)*1.16)] rounded-xl sm:rounded-2xl p-1 sm:p-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.42)] transition-colors duration-300"
            style={{
              backgroundColor: activeBoardStyle.bezelBg,
              boxShadow: `0 18px 50px rgba(0,0,0,0.42), inset 0 0 0 1px ${activeBoardStyle.bezelRing}`,
            }}
          >
            <div className="grid grid-cols-10 gap-[2px] sm:gap-[4px]">
              {board.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const key = `${rIdx}-${cIdx}`;
                  const isPlaceTarget = targetSets.placeKeys.has(key);
                  const isRemoveTarget = targetSets.removeKeys.has(key);
                  const isHint = highlightedCells.includes(key);
                  const isLastMove =
                    lastMoveCoord !== null &&
                    lastMoveCoord[0] === rIdx &&
                    lastMoveCoord[1] === cIdx;
                  const isLockedSeq = winningKeySet.has(key);

                  const showLastMove = !hasActiveSelection && isLastMove;

                  // Focus-by-dimming when a card is selected
                  const shouldDim =
                    hasActiveSelection &&
                    !isPlaceTarget &&
                    !isRemoveTarget &&
                    !isHint;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleCellClick(rIdx, cIdx)}
                      aria-label={
                        cell.isCorner
                          ? "Free corner space"
                          : `${formatCardLabel(cell.card.slice(0, -1), cell.card.slice(-1))}${
                              cell.chip ? `, ${cell.chip} chip` : ""
                            }`
                      }
                      style={
                        !isPlaceTarget && !isRemoveTarget && !showLastMove && !isHint
                          ? { borderColor: activeBoardStyle.tileBorder }
                          : undefined
                      }
                      className={`relative aspect-[1/1.08] sm:aspect-[1.18/1] rounded-[4px] sm:rounded-[6px] transition-all duration-150 ${
                        isPlaceTarget
                          ? "sx-target-place cursor-pointer scale-[1.03]"
                          : isRemoveTarget
                            ? "sx-target-remove cursor-pointer scale-[1.03]"
                            : showLastMove
                              ? "sx-last-move"
                              : isHint
                                ? "sx-target-hint cursor-pointer"
                                : "border"
                      } ${
                        shouldDim
                          ? "opacity-35 saturate-[0.55]"
                          : "opacity-100"
                      } ${isMyTurn && (isPlaceTarget || isRemoveTarget) ? "hover:scale-[1.06]" : ""}`}
                    >
                      <BoardCardFace cardCode={cell.card} boardStyle={activeBoardStyle} />

                      {/* Subtle gold sheen on locked sequence cell */}
                      {isLockedSeq && (
                        <span
                          className="absolute inset-0 rounded-[inherit] ring-2 ring-[#E5BE5C]/90 bg-[#E5BE5C]/12 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}

                      {/* Placed vector poker chip */}
                      {cell.chip && (
                        <span className="absolute inset-0 flex items-center justify-center pointer-events-none animate-chip-drop">
                          <PokerChip
                            color={cell.chip}
                            className="w-[74%] h-[74%] sm:w-[70%] sm:h-[70%]"
                          />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Mobile inline quick controls beneath board */}
          <div className="w-full max-w-[760px] flex lg:hidden items-center justify-between mt-2 px-1 text-[11px] text-white/65">
            <span className="inline-flex items-center gap-2">
              {discardPile.length > 0 && (
                <span
                  className="inline-flex items-center gap-1"
                  title="Discard pile — reshuffled into draw pile when empty"
                >
                  <span
                    className="w-5 h-7 rounded-[4px] bg-white text-[9px] font-bold flex items-center justify-center shadow-sm border border-black/15"
                    style={{
                      color:
                        discardPile[0].suit === "H" || discardPile[0].suit === "D"
                          ? "#CF2323"
                          : "#16181A",
                    }}
                  >
                    {discardPile[0].rank}
                    {({ S: "♠", H: "♥", D: "♦", C: "♣" } as Record<Suit, string>)[discardPile[0].suit]}
                  </span>
                  <span className="font-mono tabular-nums text-[10px] text-white/55">
                    {discardPile.length}
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <CardBack themeId={profile?.activeCardBack} className="w-5 h-7" />
                <span className="font-mono tabular-nums">{drawDeckCount} left</span>
              </span>
            </span>
            <span className="capitalize">
              {boardMode} · {turnTimerSeconds > 0 ? `${turnTimerSeconds}s` : "no timer"}
            </span>
          </div>
        </section>

        {/* Right: Clean Sidebar HUD */}
        <aside className="w-full max-w-[760px] lg:max-w-none mx-auto flex flex-col gap-3">
          {/* 1. Team Banner Card */}
          <div className="rounded-2xl bg-[var(--felt-surface)] border border-white/10 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <PokerChip
                color={myPlayer?.chipColor || "blue"}
                className="w-9 h-9 shrink-0"
                title={`Team ${CHIP_META[myPlayer?.chipColor || "blue"].label}`}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white leading-tight">
                  Team {CHIP_META[myPlayer?.chipColor || "blue"].label}
                </p>
                <p className="text-xs text-white/65 truncate mt-0.5">
                  Playing as {myPlayer?.name || myName}
                  {roomCode ? ` · Room ${roomCode}` : ""}
                </p>
              </div>
            </div>

            {betAmount > 0 && (
              <span className="shrink-0 rounded-full bg-black/25 border border-white/12 px-2.5 py-1 text-xs font-mono font-semibold text-[#E5BE5C] tabular-nums">
                {betAmount.toLocaleString()} coins
              </span>
            )}
          </div>

          {/* 2. Players & Sequence Progress Card */}
          <div className="rounded-2xl bg-[var(--felt-surface)] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Players</h2>
              <div className="flex items-center gap-2">
                {status === "playing" && turnTimerSeconds > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-mono font-bold tabular-nums border ${
                      timeLeft <= 10
                        ? "bg-red-500/20 border-red-400/50 text-red-300 animate-pulse"
                        : "bg-black/25 border-white/15 text-[#E5BE5C]"
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    {timeLeft}s
                  </span>
                )}
                <span className="text-xs text-white/60 capitalize">
                  {boardMode} · {turnTimerSeconds > 0 ? `${turnTimerSeconds}s` : "45s"}
                </span>
              </div>
            </div>

            {/* Sequence score slots per team */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-2.5 border-b border-white/10 text-xs">
              {uniqueTeamColors.map((color) => {
                const count = sequenceCountsByColor[color];
                const meta = CHIP_META[color];
                return (
                  <div key={color} className="flex items-center gap-2">
                    <span className="font-medium text-white/80">{meta.label}</span>
                    <span className="inline-flex items-center gap-1">
                      {Array.from({ length: winTarget }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-3.5 h-2 rounded-full transition-colors ${
                            i < count ? "" : "bg-white/15"
                          }`}
                          style={i < count ? { backgroundColor: meta.hex } : undefined}
                        />
                      ))}
                    </span>
                    <span className="font-mono tabular-nums text-white/60">
                      {count} of {winTarget}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Player rows */}
            <div className="space-y-2">
              {players.map((p, idx) => {
                const isTurn = status === "playing" && currentPlayerIndex === idx;
                const isSelf = p.name === myName;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 border transition-colors ${
                      isTurn
                        ? "border-[#E5BE5C]/65 bg-[#E5BE5C]/[0.11]"
                        : "border-white/8 bg-black/15"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PokerChip color={p.chipColor} className="w-6 h-6 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate leading-tight">
                          {p.name}
                          {isSelf && !isLocalPassAndPlay && (
                            <span className="text-white/55 font-normal"> (you)</span>
                          )}
                        </p>
                        <p className="text-[11px] text-white/55 leading-tight mt-0.5 capitalize flex items-center gap-1.5">
                          <span>
                            {p.type === "ai"
                              ? isQuickMatch
                                ? "Player"
                                : `Computer · ${difficulty}`
                              : "Player"}
                          </span>
                          {p.lastPlayedCard && (
                            <span className="inline-flex items-center rounded bg-white/10 px-1.5 py-[1px] font-mono text-[10px] text-white/90 uppercase">
                              Last:{" "}
                              <span
                                className={
                                  p.lastPlayedCard.endsWith("H") || p.lastPlayedCard.endsWith("D")
                                    ? "text-[#FF8A8A] ml-0.5"
                                    : "text-white ml-0.5"
                                }
                              >
                                {p.lastPlayedCard.slice(0, -1)}
                                {({ S: "♠", H: "♥", D: "♦", C: "♣" } as Record<string, string>)[
                                  p.lastPlayedCard.slice(-1)
                                ] || ""}
                              </span>
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {turnTimerSeconds > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5"
                          title={`${p.timeoutDots} timeouts remaining`}
                        >
                          {Array.from({ length: 5 }).map((_, dotIdx) => (
                            <span
                              key={dotIdx}
                              className={`w-1.5 h-1.5 rounded-full ${
                                dotIdx < p.timeoutDots ? "bg-[#E5BE5C]" : "bg-white/15"
                              }`}
                            />
                          ))}
                        </span>
                      )}
                      {isTurn && (
                        <span className="text-[11px] font-semibold text-[#E5BE5C]">
                          {p.type === "ai" ? "Thinking…" : "Playing"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Your Hand Card */}
          <div className="rounded-2xl bg-[var(--felt-surface)] border border-white/10 p-3 sm:p-4 space-y-2.5 sm:space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                {isLocalPassAndPlay ? `${activePlayer?.name}'s hand` : "Your hand"}
              </h2>
              <span className="hidden lg:inline-flex items-center gap-2 text-xs text-white/65 font-mono tabular-nums">
                {discardPile.length > 0 && (
                  <span
                    className="inline-flex items-center gap-1"
                    title={`Discard pile (${discardPile.length}) — reshuffled back when draw pile empties`}
                  >
                    <span
                      className="w-5 h-7 rounded-[4px] bg-white text-[9px] font-bold flex items-center justify-center shadow-sm border border-black/15"
                      style={{
                        color:
                          discardPile[0].suit === "H" || discardPile[0].suit === "D"
                            ? "#CF2323"
                            : "#16181A",
                      }}
                    >
                      {discardPile[0].rank}
                      {({ S: "♠", H: "♥", D: "♦", C: "♣" } as Record<Suit, string>)[discardPile[0].suit]}
                    </span>
                    <span className="text-[11px] text-white/55">{discardPile.length}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CardBack themeId={profile?.activeCardBack} className="w-4 h-6" />
                  {drawDeckCount} left
                </span>
              </span>
            </div>

            <p className="text-xs text-white/70 leading-relaxed min-h-[1.25rem]">
              {handPrompt}
            </p>

            {/* Fanned / neatly overlapped playing cards staying cleanly inside card on phone & laptop */}
            <div className="flex items-end justify-center pt-3 pb-2 min-h-[96px] sm:min-h-[118px] px-1 overflow-visible">
              {myPlayer?.cards.map((card, index) => {
                const isSelected = selectedCardIndex === index;
                const total = myPlayer.cards.length;
                const offset = index - (total - 1) / 2;
                const rotateDeg = total > 4 ? offset * 2.4 : offset * 1.6;
                const arcY = Math.abs(offset) * 1.6;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => {
                      audioEngine.playClick();
                      setJokerActive(false);
                      selectCard(isSelected ? null : index);
                    }}
                    style={{
                      transform: isSelected
                        ? `translateY(-10px) rotate(0deg) scale(1.07)`
                        : `translateY(${arcY}px) rotate(${rotateDeg}deg)`,
                      zIndex: isSelected ? 30 : index + 1,
                    }}
                    className={`w-[clamp(40px,11.8vw,54px)] lg:w-[46px] xl:w-[48px] aspect-[5/7] -mx-[3px] lg:-mx-[3.5px] first:ml-0 last:mr-0 rounded-[6px] sm:rounded-[7px] transition-all duration-150 shrink-0 relative ${
                      isSelected
                        ? "ring-2 ring-[#E5BE5C] shadow-[0_10px_22px_rgba(0,0,0,0.45),0_0_16px_rgba(229,190,92,0.35)]"
                        : isMyTurn
                          ? "ring-1 ring-black/15 shadow-[0_4px_12px_rgba(0,0,0,0.3)] hover:-translate-y-2 hover:z-20 cursor-pointer"
                          : "ring-1 ring-black/10 opacity-75 cursor-not-allowed"
                    }`}
                  >
                    <HandCardFace rank={card.rank} suit={card.suit} />
                  </button>
                );
              })}
            </div>

            {/* Subtle inline booster row */}
            <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <button
                  onClick={handleJokerClick}
                  className={`inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                    jokerActive
                      ? "bg-[#E5BE5C] text-[#13211B] border-[#E5BE5C]"
                      : "bg-black/20 text-white/80 border-white/12 hover:bg-white/10"
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Joker</span>
                  <span className="font-mono tabular-nums opacity-75">{jokerCount}</span>
                </button>
                <button
                  onClick={handleHintClick}
                  className="inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-1 text-[11px] font-medium border bg-black/20 text-white/80 border-white/12 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Lightbulb className="w-3 h-3" />
                  <span>Hint</span>
                  <span className="font-mono tabular-nums opacity-75">{hintCount}</span>
                </button>
                <button
                  onClick={handleSwapClick}
                  className="inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-1 text-[11px] font-medium border bg-black/20 text-white/80 border-white/12 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Swap</span>
                  <span className="font-mono tabular-nums opacity-75">{swapCount}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    setShowHighlights((v) => !v);
                  }}
                  aria-label={showHighlights ? "Hide board highlights" : "Show board highlights"}
                  title={showHighlights ? "Hide highlights" : "Show highlights"}
                  className={`w-7 h-7 rounded-full flex items-center justify-center border cursor-pointer transition-colors ${
                    showHighlights
                      ? "bg-black/20 border-white/12 text-white/85 hover:bg-white/10"
                      : "bg-[#E5BE5C]/20 border-[#E5BE5C]/50 text-[#E5BE5C]"
                  }`}
                >
                  {showHighlights ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    setShowChatPanel((prev) => !prev);
                  }}
                  aria-label="Quick chat and reactions"
                  className="w-7 h-7 rounded-full flex items-center justify-center bg-black/20 border border-white/12 text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* Active reaction pill (toast-like, unobtrusive) */}
      {activeReactionBanner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] px-4 py-1.5 text-xs font-semibold shadow-lg flex items-center gap-2 animate-modal-in">
          {activeReactionBanner.emoji && <span className="text-sm">{activeReactionBanner.emoji}</span>}
          <span className="text-[#56635E]">{activeReactionBanner.sender}:</span>
          {activeReactionBanner.message && <span>{activeReactionBanner.message}</span>}
        </div>
      )}

      {/* Sequence completed subtle banner */}
      {sequenceBanner && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none animate-modal-in">
          <div className="flex items-center gap-3 rounded-full bg-[#F7F6F1] text-[#16231E] border-2 border-[#E5BE5C] px-5 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.42)]">
            <PokerChip color={sequenceBanner.color} className="w-6 h-6" />
            <span className="text-sm font-bold tracking-tight">
              Sequence! {sequenceBanner.playerName} lined up 5 chips.
            </span>
          </div>
        </div>
      )}

      {/* Floating emojis */}
      {floatingEmojis.map((item) => (
        <div
          key={item.id}
          className="fixed bottom-20 text-3xl pointer-events-none animate-float-up z-50"
          style={{ left: `${item.x}%` }}
        >
          {item.emoji}
        </div>
      ))}

      {/* Quick chat / reactions popover */}
      {showChatPanel && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 p-4 animate-fade-in"
          onClick={() => setShowChatPanel(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-4 space-y-3 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Quick reactions</h3>
              <button
                onClick={() => setShowChatPanel(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {["Nice move!", "Your turn", "Good game!", "Close one", "Oops!", "Well played"].map(
                (msg) => (
                  <button
                    key={msg}
                    onClick={() => {
                      sendReaction(msg);
                      setShowChatPanel(false);
                    }}
                    className="rounded-xl bg-white border border-[#E1E2DC] hover:border-[#123D30] px-2.5 py-2 text-xs font-medium text-[#16231E] cursor-pointer transition-colors"
                  >
                    {msg}
                  </button>
                )
              )}
            </div>
            <div className="flex items-center justify-between bg-white border border-[#E1E2DC] rounded-xl px-2 py-1.5">
              {["👏", "🔥", "😄", "🎯", "🤝", "😮"].map((em) => (
                <button
                  key={em}
                  onClick={() => {
                    sendReaction(undefined, em);
                    setShowChatPanel(false);
                  }}
                  className="text-xl hover:scale-125 transition-transform cursor-pointer p-1"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Leave game confirmation (cream paper modal) */}
      {showLeaveModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
          onClick={() => setShowLeaveModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-5 space-y-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-lg font-bold tracking-tight">Leave this game?</h2>
              <p className="text-xs text-[#56635E] mt-1 leading-relaxed">
                Your current board progress will be lost if you return to the lobby.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setShowLeaveModal(false)}
                className="px-4 py-2 rounded-full border border-[#DCDDD5] bg-white hover:bg-[#EEEDE6] text-[#16231E] text-xs font-semibold cursor-pointer transition-colors"
              >
                Keep playing
              </button>
              <button
                onClick={() => {
                  setShowLeaveModal(false);
                  try {
                    sessionStorage.removeItem("sequence_x_tournament_active");
                    sessionStorage.removeItem("sequence_x_match_origin");
                  } catch {
                    // Ignore storage error
                  }
                  navigateTo("home");
                }}
                className="px-4 py-2 rounded-full bg-[#D63838] hover:bg-[#BC2C2C] text-white text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-5 space-y-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-tight">Game settings</h2>
              <button
                onClick={() => setShowSettings(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {[
                { label: "Move highlights", value: showHighlights, toggle: () => setShowHighlights((v) => !v) },
                { label: "Sound effects", value: soundEnabled, toggle: () => setSoundEnabled((v) => !v) },
                { label: "Ambient music", value: musicEnabled, toggle: () => setMusicEnabled((v) => !v) },
                { label: "Vibration", value: vibrationEnabled, toggle: () => setVibrationEnabled((v) => !v) },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl bg-white border border-[#E1E2DC] px-3.5 py-2.5"
                >
                  <span className="text-sm font-medium">{item.label}</span>
                  <button
                    onClick={item.toggle}
                    role="switch"
                    aria-checked={item.value}
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                      item.value ? "bg-[#123D30]" : "bg-[#C8CBC4]"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        item.value ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => {
                  setShowSettings(false);
                  setShowTutorial(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-[#DCDDD5] hover:border-[#123D30] py-2 text-xs font-semibold cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Rules
              </button>
              <button
                onClick={() => {
                  setShowSettings(false);
                  openHistoryModal();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-[#DCDDD5] hover:border-[#123D30] py-2 text-xs font-semibold cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                History
              </button>
            </div>

            <button
              onClick={() => {
                setShowSettings(false);
                setShowLeaveModal(true);
              }}
              className="w-full py-2.5 rounded-full border border-[#D63838]/30 text-[#D63838] hover:bg-[#D63838]/8 text-xs font-semibold cursor-pointer transition-colors"
            >
              Quit to lobby
            </button>
          </div>
        </div>
      )}

      {/* Win / Defeat Modal */}
      {status === "ended" && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in">
          <div className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-6 text-center space-y-4 animate-modal-in">
            <div
              className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
                didIWin || isLocalPassAndPlay
                  ? "bg-[#E5BE5C]/25 text-[#8A650F]"
                  : "bg-[#123D30]/10 text-[#123D30]"
              }`}
            >
              <Trophy className="w-6 h-6" />
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight">
                {isLocalPassAndPlay
                  ? `${winnerPlayer?.name || "Player"} wins`
                  : didIWin
                    ? activeChallengeLevel
                      ? `Level ${activeChallengeLevel} cleared!`
                      : "You won!"
                    : "Good game"}
              </h2>
              <p className="text-xs text-[#56635E] mt-1 leading-relaxed">
                {isLocalPassAndPlay
                  ? "Completed the required sequences first."
                  : didIWin
                    ? betAmount > 0
                      ? `Earned ${Math.floor(betAmount * 1.8).toLocaleString()} coins.`
                      : "You lined up your winning sequences first."
                    : `${winnerPlayer?.name || "Your opponent"} completed the winning sequence.`}
              </p>
            </div>

            {/* XP & Level-Up Reward Summary */}
            {!isLocalPassAndPlay && lastMatchReward && (
              <div className="rounded-xl bg-white border border-[#E1E2DC] px-3.5 py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="font-sans text-[#56635E]">XP earned</span>
                  <span className="font-bold text-[#123D30]">+{lastMatchReward.xpGained} XP</span>
                </div>
                {lastMatchReward.bonusCoins > 0 && (
                  <div className="flex items-center justify-between font-mono tabular-nums">
                    <span className="font-sans text-[#56635E]">Stage bonus</span>
                    <span className="font-bold text-[#14965A]">
                      +{lastMatchReward.bonusCoins.toLocaleString()} coins
                    </span>
                  </div>
                )}
                {lastMatchReward.leveledUp && (
                  <div className="pt-1 border-t border-[#E1E2DC] text-[#7A5B14] font-semibold">
                    Level up! Lvl {lastMatchReward.newLevel} (+{lastMatchReward.levelBonusCoins.toLocaleString()} coins)
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {didIWin && activeChallengeLevel && activeChallengeLevel < CHALLENGE_LEVELS.length && (
                <button
                  onClick={() => {
                    const nextStage = CHALLENGE_LEVELS.find(
                      (l) => l.level === activeChallengeLevel + 1
                    );
                    if (!nextStage) return;
                    audioEngine.playClick();
                    setJokerCount(10);
                    setHintCount(10);
                    setSwapCount(10);
                    setJokerActive(false);
                    setHighlightedCells([]);
                    initGame(
                      nextStage.difficulty,
                      0,
                      [{ name: nextStage.opponentName, type: "ai" }],
                      undefined,
                      false,
                      undefined,
                      {
                        playerColor: "blue",
                        boardMode: nextStage.boardMode,
                        linesToWin: nextStage.linesToWin,
                        turnTimerSeconds: nextStage.timerSeconds,
                        challengeLevel: nextStage.level,
                      }
                    );
                  }}
                  className="w-full py-2.5 rounded-full bg-[#E5BE5C] hover:bg-[#ECCD78] text-[#13211B] text-sm font-semibold cursor-pointer transition-colors"
                >
                  Next level ({activeChallengeLevel + 1})
                </button>
              )}
              <button
                onClick={handlePlayAgain}
                className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Play again
              </button>
              <button
                onClick={() => {
                  try {
                    sessionStorage.removeItem("sequence_x_tournament_active");
                    sessionStorage.removeItem("sequence_x_match_origin");
                  } catch {
                    // Ignore storage error
                  }
                  navigateTo("home");
                }}
                className="w-full py-2.5 rounded-full border border-[#DCDDD5] bg-white hover:bg-[#EEEDE6] text-[#16231E] text-sm font-semibold cursor-pointer transition-colors"
              >
                Back to lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pass-the-phone privacy curtain */}
      {showPassOverlay && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--table-felt-deep)]/95 backdrop-blur-md p-4 animate-fade-in">
          <div className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-6 text-center space-y-4 animate-modal-in">
            <div className="w-12 h-12 rounded-full mx-auto bg-[#123D30]/10 text-[#123D30] flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#56635E]">Next turn</p>
              <h2 className="text-xl font-bold tracking-tight mt-0.5">
                Pass to {activePlayer?.name}
              </h2>
              <p className="text-xs text-[#56635E] mt-1">
                Hand the device over before revealing the next hand.
              </p>
            </div>
            <button
              onClick={() => setShowPassOverlay(false)}
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Show my hand
            </button>
          </div>
        </div>
      )}

      {/* Match history modal */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
          onClick={() => setShowHistoryModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-5 max-h-[80vh] flex flex-col animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E1E2DC] shrink-0">
              <h2 className="text-lg font-bold tracking-tight">Match history</h2>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto paper-scroll py-3 space-y-2">
              {historyLogs.length === 0 ? (
                <p className="text-center text-xs text-[#56635E] py-10">
                  No matches recorded yet. Finish a game to see it here.
                </p>
              ) : (
                historyLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl bg-white border border-[#E1E2DC] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#16231E] truncate">
                        vs {log.opponent}
                      </p>
                      <p className="text-[11px] text-[#56635E] mt-0.5 tabular-nums">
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
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <HowToPlayModal open={showTutorial} onClose={() => setShowTutorial(false)} />
      <TableThemePicker open={showThemePicker} onClose={() => setShowThemePicker(false)} />
    </div>
  );
}
