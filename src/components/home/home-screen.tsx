"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { useUser } from "@/store/user-store";
import { useNavigation } from "@/store/navigation-store";
import { useGame } from "@/store/game-store";
import { useToast } from "@/components/ui/toast";
import {
  Cpu,
  Users,
  Globe,
  Trophy,
  Palette,
  Volume2,
  VolumeX,
  Settings,
  Plus,
  Mail,
  Check,
  Search,
  Gift,
  X,
  ExternalLink,
  Tv,
  Lock,
  LogOut,
  UserCheck,
} from "lucide-react";
import { audioEngine } from "@/utils/audio-engine";
import { AIDifficulty, ChipColor, LinesToWinOption } from "@/types/game";
import { BOARD_CARDS } from "@/utils/sequence-utils";
import { BOARD_STYLES, CARD_BACK_THEMES, CHIP_META, TABLE_THEMES, getBoardStyle } from "@/utils/themes";
import {
  DAILY_CALENDAR_REWARDS,
  evaluateDailyRewardStatus,
  formatHoursRemaining,
  getDailyTasksForDate,
  getTodayUtcKey,
} from "@/utils/daily-rewards";
import { BrandMark } from "@/components/game/brand-mark";
import { PokerChip } from "@/components/game/poker-chip";
import { BoardCardFace, CardBack } from "@/components/game/playing-card";
import { TableThemePicker } from "@/components/ui/table-theme-picker";
import { HowToPlayModal } from "@/components/ui/how-to-play-modal";
import { DailySpinWheel } from "./daily-spin-wheel";
import { LeaderboardPanel } from "./leaderboard-panel";
import { LevelsPanel } from "./levels-panel";
import resortBannerImg from "@/assets/royal-serenity-resort.jpg";

type HomeTab = "play" | "levels" | "leaderboard" | "friends" | "rewards" | "tasks" | "store";
type QuickMode = "computer" | "friends" | "random" | "tournament";

const QUICK_WAGERS = [0, 100, 500, 1000];
const TIMER_OPTIONS = [
  { label: "Off", value: 0 },
  { label: "30 s", value: 30 },
  { label: "45 s", value: 45 },
  { label: "1 min", value: 60 },
];
const DAILY_CALENDAR = DAILY_CALENDAR_REWARDS;
const SPONSOR_AD_SECONDS = 15;
const MAIL_ITEMS = [
  {
    id: 1,
    title: "Welcome gift",
    content: "Thanks for trying SequenceX. Here are 500 bonus coins to get started.",
    reward: 500,
    sender: "SequenceX Team",
    date: "Today",
  },
  {
    id: 2,
    title: "Weekend Championship",
    content: "Win all three tournament rounds to unlock the Brass Royale card back and 10,000 coins.",
    reward: 0,
    sender: "Tournament Desk",
    date: "Yesterday",
  },
];

export default function HomeScreen() {
  const {
    profile,
    isGuest,
    logout,
    claimWelcomeBonus,
    deductCoins,
    startSponsorAd,
    claimSponsorAd: claimSponsorAdServer,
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
  } = useUser();
  const { navigateTo } = useNavigation();
  const { initGame } = useGame();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<HomeTab>("play");
  const [selectedMode, setSelectedMode] = useState<QuickMode>("computer");
  const [difficulty, setDifficulty] = useState<AIDifficulty>("medium");
  const [playerColor, setPlayerColor] = useState<ChipColor>("blue");
  const [boardMode, setBoardMode] = useState<"classic" | "shuffled">("classic");
  const [linesToWin, setLinesToWin] = useState<LinesToWinOption>("classic");
  const [turnTimer, setTurnTimer] = useState<number>(0);
  const [wager, setWager] = useState<number>(0);

  const [showSettings, setShowSettings] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showMailbox, setShowMailbox] = useState(false);
  const [storeSubTab, setStoreSubTab] = useState<"themes" | "earn">("themes");

  // Personalized Sponsor Ad (Royal Serenity Resorts)
  const [showAdModal, setShowAdModal] = useState(false);
  const [adCountdown, setAdCountdown] = useState(SPONSOR_AD_SECONDS);

  const [musicEnabled, setMusicEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);

  const [realPlayers, setRealPlayers] = useState<{ name: string; gamesWon: number; coins: number }[]>([]);
  const [friendSearch, setFriendSearch] = useState("");

  const activeBoardStyleObj = useMemo(
    () => getBoardStyle(profile?.activeBoardStyle),
    [profile?.activeBoardStyle]
  );

  // Dynamically load registered players for Friends / Players directory (zero fake data)
  useEffect(() => {
    if (activeTab !== "friends") return;
    let active = true;
    fetch("/api/leaderboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { entries?: { username: string; gamesWon: number; coins: number }[] } | null) => {
        if (!active || !data?.entries) return;
        const me = (profile?.username || "").toLowerCase();
        setRealPlayers(
          data.entries
            .filter((e) => e.username.toLowerCase() !== me)
            .map((e) => ({ name: e.username, gamesWon: e.gamesWon, coins: e.coins }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeTab, profile?.username]);

  // Read audio preferences & navigation hint after mount
  useEffect(() => {
    const timer = setTimeout(() => {
      const pendingTab = sessionStorage.getItem("home_active_tab");
      if (
        pendingTab === "store" ||
        pendingTab === "friends" ||
        pendingTab === "rewards" ||
        pendingTab === "tasks" ||
        pendingTab === "leaderboard" ||
        pendingTab === "levels"
      ) {
        sessionStorage.removeItem("home_active_tab");
        setActiveTab(pendingTab);
      }

      setMusicEnabled(localStorage.getItem("musicEnabled") !== "false");
      setSoundEnabled(localStorage.getItem("soundEnabled") !== "false");
      setVibrationEnabled(localStorage.getItem("vibrationEnabled") !== "false");
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("musicEnabled", String(musicEnabled));
      localStorage.setItem("soundEnabled", String(soundEnabled));
      localStorage.setItem("vibrationEnabled", String(vibrationEnabled));
    }
    audioEngine.updateVolumeSettings();
  }, [musicEnabled, soundEnabled, vibrationEnabled]);

  useEffect(() => {
    if (!showAdModal || adCountdown <= 0) return;
    const timer = setTimeout(() => setAdCountdown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [showAdModal, adCountdown]);

  const adRewardReady = showAdModal && adCountdown <= 0;

  // Escape closes modals or returns secondary panels to Play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showTutorial) {
        setShowTutorial(false);
      } else if (showThemePicker) {
        setShowThemePicker(false);
      } else if (showMailbox) {
        setShowMailbox(false);
      } else if (showSettings) {
        setShowSettings(false);
      } else if (showAdModal) {
        if (adRewardReady) {
          void claimSponsorAdServer().then((res) => {
            if (res.ok) {
              audioEngine.playCoin();
              showToast("Claimed 500 coins from sponsor reward.", "success");
            } else {
              audioEngine.playError();
              showToast(res.error || "Please finish the ad first.", "error");
            }
          });
          setShowAdModal(false);
        } else {
          setShowAdModal(false);
          showToast(`Ad closed — watch all ${SPONSOR_AD_SECONDS}s to earn 500 coins.`, "info");
        }
      } else if (activeTab !== "play") {
        setActiveTab("play");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showTutorial, showThemePicker, showMailbox, showSettings, showAdModal, adRewardReady, activeTab, claimSponsorAdServer, showToast]);
  const today = getTodayUtcKey();
  const alreadySpunToday = profile?.lastSpinDate === today;
  const dailyStatus = useMemo(
    () =>
      evaluateDailyRewardStatus({
        lastDailyClaimDate: profile?.lastDailyClaimDate,
        dailyStreakDay: profile?.dailyStreakDay,
        dailyRewardBlocked: profile?.dailyRewardBlocked,
        createdAt: profile?.createdAt,
      }),
    [
      profile?.lastDailyClaimDate,
      profile?.dailyStreakDay,
      profile?.dailyRewardBlocked,
      profile?.createdAt,
    ]
  );
  const alreadyClaimedDaily = dailyStatus.alreadyClaimedToday;
  const currentDailyDay = dailyStatus.streakDay;
  const nextRewardBoardStyle = useMemo(() => {
    const owned = Array.isArray(profile?.unlockedBoardStyles)
      ? profile.unlockedBoardStyles
      : ["classic"];
    return BOARD_STYLES.find((s) => s.cost > 0 && !owned.includes(s.id)) || null;
  }, [profile]);

  const username = profile?.username || "Guest";
  const coins = profile?.coins ?? 0;

  const claimedMailIds = useMemo(() => profile?.claimedMailIds ?? [], [profile?.claimedMailIds]);
  const claimedTaskIds = useMemo(() => profile?.claimedTaskIds ?? [], [profile?.claimedTaskIds]);

  const unclaimedMailCount = useMemo(
    () => MAIL_ITEMS.filter((m) => m.reward > 0 && !claimedMailIds.includes(m.id)).length,
    [claimedMailIds]
  );

  const taskRows = useMemo(() => {
    const todayDefs = getDailyTasksForDate(today);
    return todayDefs.map((def) => {
      const progress =
        def.id === 1
          ? profile?.taskPracticeCount ?? 0
          : def.id === 2
            ? profile?.taskSequencesCount ?? 0
            : profile?.taskRefillCount ?? 0;
      return {
        ...def,
        progress,
        claimed: claimedTaskIds.includes(def.id),
      };
    });
  }, [today, profile?.taskPracticeCount, profile?.taskSequencesCount, profile?.taskRefillCount, claimedTaskIds]);

  const openSponsorAd = async () => {
    audioEngine.playClick();
    const res = await startSponsorAd();
    if (!res.ok) {
      audioEngine.playError();
      showToast(res.error || "Could not start ad right now.", "error");
      return;
    }
    setAdCountdown(SPONSOR_AD_SECONDS);
    setShowAdModal(true);
  };

  const closeSponsorAdEarly = () => {
    audioEngine.playClick();
    setShowAdModal(false);
    showToast(`Ad closed — watch all ${SPONSOR_AD_SECONDS}s to earn 500 coins.`, "info");
  };

  const claimSponsorAd = async () => {
    const res = await claimSponsorAdServer();
    if (res.ok) {
      audioEngine.playCoin();
      setShowAdModal(false);
      showToast("Claimed 500 coins from sponsor reward.", "success");
    } else {
      audioEngine.playError();
      showToast(res.error || "Finish the full 15s ad to claim coins.", "error");
    }
  };

  const handlePrimaryAction = () => {
    audioEngine.playClick();
    if (selectedMode === "computer") {
      if (wager > 0) {
        if (coins < wager) {
          audioEngine.playError();
          showToast(`You need ${wager.toLocaleString()} coins for that wager.`, "error");
          return;
        }
        if (!deductCoins(wager)) {
          showToast("Could not place wager.", "error");
          return;
        }
      }
      try {
        sessionStorage.removeItem("sequence_x_match_origin");
        sessionStorage.removeItem("sequence_x_tournament_active");
      } catch {
        // Ignore storage error
      }
      initGame(difficulty, wager, [{ name: "Ada", type: "ai" }], undefined, false, undefined, {
        playerColor,
        turnTimerSeconds: turnTimer,
        boardMode,
        linesToWin,
      });
      navigateTo("game-board");
    } else if (selectedMode === "friends") {
      navigateTo("pass-and-play-setup");
    } else if (selectedMode === "random") {
      navigateTo("matchmaking");
    } else {
      navigateTo("tournament");
    }
  };

  const handleSignOutOrIn = async () => {
    audioEngine.playClick();
    await logout();
    navigateTo("guest-login");
  };

  const navItems: { id: HomeTab; label: string }[] = [
    { id: "play", label: "Play" },
    { id: "levels", label: "Levels" },
    { id: "leaderboard", label: "Rankings" },
    { id: "friends", label: "Friends" },
    { id: "rewards", label: "Rewards" },
    { id: "tasks", label: "Tasks" },
    { id: "store", label: "Store" },
  ];

  const modeCards: { id: QuickMode; title: string; subtitle: string; icon: typeof Cpu }[] = [
    {
      id: "computer",
      title: "Play the computer",
      subtitle: "Instant solo match against Ada",
      icon: Cpu,
    },
    {
      id: "friends",
      title: "Play with friends",
      subtitle: "Private room or same device",
      icon: Users,
    },
    {
      id: "random",
      title: "Find an opponent",
      subtitle: "3-player quick matchmaking",
      icon: Globe,
    },
    {
      id: "tournament",
      title: "Championship cup",
      subtitle: "Win 3 rounds for Brass Royale",
      icon: Trophy,
    },
  ];

  return (
    <div className="min-h-dvh felt-canvas text-[var(--ink-on-felt)] flex flex-col relative overflow-x-hidden select-none pb-[env(safe-area-inset-bottom)]">
      {/* Subtle blurred tabletop board preview behind the lobby card */}
      <div
        className="fixed inset-0 flex items-center justify-center pointer-events-none opacity-25 blur-[2.5px] scale-105 overflow-hidden"
        aria-hidden="true"
      >
        <div className="w-[92vw] max-w-[920px] grid grid-cols-10 gap-1 p-3 rounded-2xl bg-[var(--table-bezel)]">
          {BOARD_CARDS.flat().map((code, idx) => (
            <div key={idx} className="aspect-[1.15/1] rounded-[5px] overflow-hidden">
              <BoardCardFace cardCode={code} boardStyle={activeBoardStyleObj} />
            </div>
          ))}
        </div>
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full border-b border-white/10 bg-[var(--table-bar)]/75 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-5 min-w-0 shrink-0">
            <button
              onClick={() => setActiveTab("play")}
              className="cursor-pointer shrink-0"
              aria-label="SequenceX home"
            >
              <BrandMark size="md" compactOnMobile />
            </button>

            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    audioEngine.playClick();
                    setActiveTab(item.id);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === item.id
                      ? "bg-white/12 text-white"
                      : "text-white/65 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Coins pill */}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/30 border border-white/12 pl-3 pr-1 py-1">
              <span className="text-xs font-mono font-semibold text-[#E5BE5C] tabular-nums">
                {coins.toLocaleString()}
              </span>
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setActiveTab("store");
                  setStoreSubTab("earn");
                }}
                aria-label="Earn more coins"
                className="w-5 h-5 rounded-full bg-[#E5BE5C] hover:bg-[#ECCD78] text-[#13211B] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Plus className="w-3 h-3 stroke-[2.75]" />
              </button>
            </div>

            <button
              onClick={() => {
                audioEngine.playClick();
                setShowMailbox(true);
              }}
              aria-label="Inbox"
              className="relative w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              {unclaimedMailCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#E5BE5C]" />
              )}
            </button>

            <button
              onClick={() => {
                setSoundEnabled((v) => !v);
                audioEngine.playClick();
              }}
              aria-label={soundEnabled ? "Mute sound" : "Unmute sound"}
              className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                audioEngine.playClick();
                setShowThemePicker(true);
              }}
              aria-label="Table colour"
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
              className="flex w-8 h-8 rounded-full items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            {isGuest ? (
              <button
                onClick={handleSignOutOrIn}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E5BE5C] hover:bg-[#ECCD78] text-[#13211B] px-2.5 sm:px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                Sign in
              </button>
            ) : (
              <button
                onClick={() => {
                  audioEngine.playClick();
                  navigateTo("profile");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/16 border border-white/12 px-2 sm:px-3 py-1 text-xs font-medium text-white cursor-pointer transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#E5BE5C] shrink-0" />
                <span className="max-w-[60px] sm:max-w-[84px] truncate">{username}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tablet/Mobile compact nav strip */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto no-scrollbar px-3 pb-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                audioEngine.playClick();
                setActiveTab(item.id);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === item.id
                  ? "bg-white/14 text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-2xl mx-auto px-3 sm:px-4 py-4 sm:py-8 flex flex-col items-center justify-start sm:justify-center">
        {/* PLAY TAB */}
        {activeTab === "play" && (
          <div className="w-full rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_28px_72px_rgba(0,0,0,0.44)] p-4 sm:p-7 space-y-4 sm:space-y-5 animate-modal-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Start a game</h1>
                <p className="text-xs sm:text-sm text-[#56635E] mt-0.5">
                  {isGuest
                    ? "Playing as Guest — sign in anytime to save your progress."
                    : `Signed in as ${username} · progress saved automatically.`}
                </p>
              </div>
              <button
                onClick={() => {
                  audioEngine.playClick();
                  setShowTutorial(true);
                }}
                className="text-xs font-semibold text-[#123D30] hover:underline whitespace-nowrap shrink-0 mt-1 cursor-pointer"
              >
                How to play
              </button>
            </div>

            {/* 4 Mode Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {modeCards.map((mode) => {
                const Icon = mode.icon;
                const active = selectedMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedMode(mode.id);
                    }}
                    className={`flex items-center gap-3 rounded-xl p-3 border text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#123D30] bg-white ring-1 ring-[#123D30]/20"
                        : "border-[#E1E2DC] bg-white/75 hover:bg-white hover:border-[#C5C9C2]"
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-[#123D30] text-[#E5BE5C]"
                          : "bg-[#EEEDE6] text-[#123D30]"
                      }`}
                    >
                      <Icon className="w-4 h-4 stroke-[2.2]" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">
                        {mode.title}
                      </span>
                      <span className="block text-[11px] text-[#56635E] mt-0.5 truncate">
                        {mode.subtitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Instant Options when playing the computer */}
            {selectedMode === "computer" && (
              <div className="space-y-3.5 pt-2 border-t border-[#E2E3DC]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#56635E] block">Difficulty</span>
                    <div className="grid grid-cols-4 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
                      {(["easy", "medium", "hard", "expert"] as AIDifficulty[]).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setDifficulty(level);
                          }}
                          className={`py-1.5 text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
                            difficulty === level
                              ? "bg-[#123D30] text-white"
                              : "bg-white text-[#3D4B45] hover:bg-[#EEEDE6]"
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#56635E] block">Your colour</span>
                    <div className="grid grid-cols-3 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
                      {(["blue", "green", "red"] as ChipColor[]).map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setPlayerColor(color);
                          }}
                          className={`py-1.5 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            playerColor === color
                              ? "bg-[#123D30] text-white"
                              : "bg-white text-[#3D4B45] hover:bg-[#EEEDE6]"
                          }`}
                        >
                          <PokerChip color={color} className="w-3.5 h-3.5" />
                          {CHIP_META[color].label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#56635E] block">Board</span>
                    <div className="grid grid-cols-2 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
                      {(["classic", "shuffled"] as const).map((bm) => (
                        <button
                          key={bm}
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setBoardMode(bm);
                          }}
                          className={`py-1.5 text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
                            boardMode === bm
                              ? "bg-[#123D30] text-white"
                              : "bg-white text-[#3D4B45] hover:bg-[#EEEDE6]"
                          }`}
                        >
                          {bm}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#56635E] block">Lines to win</span>
                    <div className="grid grid-cols-3 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
                      {[
                        { id: "classic" as const, label: "Classic" },
                        { id: "1" as const, label: "1 line" },
                        { id: "2" as const, label: "2 lines" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setLinesToWin(opt.id);
                          }}
                          className={`py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                            linesToWin === opt.id
                              ? "bg-[#123D30] text-white"
                              : "bg-white text-[#3D4B45] hover:bg-[#EEEDE6]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#56635E] block">Turn timer</span>
                    <div className="grid grid-cols-4 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
                      {TIMER_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setTurnTimer(opt.value);
                          }}
                          className={`py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                            turnTimer === opt.value
                              ? "bg-[#123D30] text-white"
                              : "bg-white text-[#3D4B45] hover:bg-[#EEEDE6]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#56635E] block">Wager</span>
                    <div className="grid grid-cols-4 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
                      {QUICK_WAGERS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setWager(amt);
                          }}
                          className={`py-1.5 text-[10px] font-semibold font-mono tabular-nums cursor-pointer transition-colors ${
                            wager === amt
                              ? "bg-[#123D30] text-white"
                              : "bg-white text-[#3D4B45] hover:bg-[#EEEDE6]"
                          }`}
                        >
                          {amt === 0 ? "Free" : amt >= 1000 ? "1k" : amt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Footer Actions */}
            <div className="pt-3 border-t border-[#E2E3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={openSponsorAd}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#56635E] hover:text-[#123D30] cursor-pointer transition-colors"
              >
                <Tv className="w-3.5 h-3.5" />
                Watch sponsor ad (+500 coins)
              </button>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setShowThemePicker(true);
                  }}
                  className="px-4 py-2 rounded-full border border-[#DCDDD5] bg-white hover:bg-[#EEEDE6] text-xs font-semibold text-[#16231E] cursor-pointer transition-colors"
                >
                  Table colour
                </button>
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="px-6 py-2 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  {selectedMode === "computer"
                    ? "Start game"
                    : selectedMode === "friends"
                      ? "Open room setup"
                      : selectedMode === "random"
                        ? "Find match"
                        : "View bracket"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* LEVELS TAB */}
        {activeTab === "levels" && (
          <LevelsPanel
            onClose={() => {
              audioEngine.playClick();
              setActiveTab("play");
            }}
          />
        )}

        {/* LEADERBOARD TAB */}
        {activeTab === "leaderboard" && (
          <LeaderboardPanel
            onClose={() => {
              audioEngine.playClick();
              setActiveTab("play");
            }}
          />
        )}

        {/* FRIENDS / PLAYERS TAB (100% dynamic from real accounts) */}
        {activeTab === "friends" && (
          <div className="w-full max-w-lg rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 sm:p-6 space-y-4 animate-modal-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight">Players</h1>
                <p className="text-xs text-[#56635E] mt-0.5">
                  {realPlayers.length} registered {realPlayers.length === 1 ? "player" : "players"} to challenge or invite
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setActiveTab("play");
                }}
                aria-label="Close players"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-white border border-[#DCDDD5] px-3 py-2 focus-within:border-[#123D30]">
              <Search className="w-4 h-4 text-[#7D8A84]" />
              <input
                type="text"
                placeholder="Search players by name"
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-[#8E9A95]"
              />
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto paper-scroll pr-0.5">
              {realPlayers.filter((f) =>
                f.name.toLowerCase().includes(friendSearch.toLowerCase())
              ).length === 0 ? (
                <div className="rounded-xl bg-white border border-[#E1E2DC] p-6 text-center text-xs text-[#56635E]">
                  No other registered players found yet. Share a private room code to play with friends!
                </div>
              ) : (
                realPlayers
                  .filter((f) => f.name.toLowerCase().includes(friendSearch.toLowerCase()))
                  .map((player) => (
                    <div
                      key={player.name}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#E1E2DC] px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold leading-tight">{player.name}</p>
                        <p className="text-[11px] text-[#56635E] font-mono tabular-nums mt-0.5">
                          {player.gamesWon} wins · {player.coins.toLocaleString()} coins
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          audioEngine.playClick();
                          navigateTo("pass-and-play-setup");
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Invite
                      </button>
                    </div>
                  ))
              )}
            </div>

            <button
              onClick={() => {
                audioEngine.playClick();
                navigateTo("pass-and-play-setup");
              }}
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Create private room
            </button>
          </div>
        )}

        {/* REWARDS TAB (Daily Spin Wheel + 7-Day Login Streak) */}
        {activeTab === "rewards" && (
          <div className="w-full max-w-lg rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 sm:p-6 space-y-4 animate-modal-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight">Daily rewards</h1>
                <p className="text-xs text-[#56635E] mt-0.5">
                  {isGuest
                    ? "Rewards stay for this session only in Guest mode."
                    : "Claim daily login bonuses and spin the wheel once a day."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setActiveTab("play");
                }}
                aria-label="Close daily rewards"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {dailyStatus.streakReset ? (
              <div className="rounded-xl bg-[#FDF4E2] border border-[#E6CA82] px-3.5 py-2.5 text-xs text-[#704E09] flex items-center justify-between gap-2">
                <span>Missed a day — streak restarted from Day 1. Claim within 24h!</span>
                <span className="font-mono font-semibold tabular-nums shrink-0">
                  {formatHoursRemaining(dailyStatus.expiresInMs)} left
                </span>
              </div>
            ) : dailyStatus.canClaim ? (
              <div className="rounded-xl bg-[#123D30]/[0.06] border border-[#123D30]/20 px-3.5 py-2 text-xs text-[#123D30] flex items-center justify-between gap-2">
                <span>Claim today&apos;s reward to keep your 7-day streak going.</span>
                <span className="font-mono font-semibold tabular-nums shrink-0">
                  {formatHoursRemaining(dailyStatus.expiresInMs)} left
                </span>
              </div>
            ) : (
              <div className="rounded-xl bg-[#EEEDE6] border border-[#DCDDD5] px-3.5 py-2 text-xs text-[#56635E]">
                Today&apos;s reward is claimed. Log in tomorrow to claim Day {currentDailyDay} (
                {currentDailyDay === 7
                  ? nextRewardBoardStyle
                    ? `${nextRewardBoardStyle.name} board`
                    : "2,500 coins"
                  : `${DAILY_CALENDAR[currentDailyDay - 1].toLocaleString()} coins`}
                ).
              </div>
            )}

            <DailySpinWheel
              alreadySpun={alreadySpunToday}
              onSpin={claimDailySpin}
              onResult={(res) => {
                if (res.ok && res.reward) {
                  showToast(`You won ${res.reward.toLocaleString()} coins!`, "success");
                } else {
                  showToast(res.error || "Already spun today.", "error");
                }
              }}
            />

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {DAILY_CALENDAR.map((amount, idx) => {
                const day = idx + 1;
                const isBoardDay = day === 7;
                const claimed =
                  alreadyClaimedDaily && currentDailyDay === 1
                    ? true
                    : day < currentDailyDay;
                const claimable = day === currentDailyDay && !alreadyClaimedDaily;
                const displayValue = isBoardDay
                  ? nextRewardBoardStyle
                    ? nextRewardBoardStyle.name
                    : "2.5k"
                  : amount >= 1000
                    ? `${amount / 1000}k`
                    : String(amount);
                return (
                  <div
                    key={day}
                    title={
                      isBoardDay
                        ? nextRewardBoardStyle
                          ? `Day 7 bonus: Unlock ${nextRewardBoardStyle.name} board style`
                          : "Day 7 bonus: 2,500 coins (all board styles owned)"
                        : `Day ${day}: ${amount.toLocaleString()} coins`
                    }
                    className={`rounded-xl border p-2 text-center flex flex-col items-center justify-between gap-1.5 ${
                      claimable
                        ? "bg-white border-[#123D30] ring-1 ring-[#123D30]/15"
                        : claimed
                          ? "bg-[#EEEDE6] border-[#14965A]/40"
                          : isBoardDay
                            ? "bg-[#FCF7E8] border-[#E5BE5C]/65"
                            : "bg-white border-[#E1E2DC]"
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-[#56635E]">D{day}</span>
                    <span
                      className={`font-bold leading-tight ${
                        isBoardDay && nextRewardBoardStyle
                          ? "text-[9px] text-[#7A5B14] font-sans"
                          : "text-[11px] font-mono tabular-nums"
                      }`}
                    >
                      {displayValue}
                    </span>
                    {claimed ? (
                      <Check className="w-3.5 h-3.5 text-[#14965A] stroke-[2.5]" />
                    ) : claimable ? (
                      <button
                        onClick={async () => {
                          const res = await claimDailyReward(amount);
                          if (res.ok) {
                            audioEngine.playCoin();
                            if (res.unlockedBoardName) {
                              showToast(
                                `Day 7 complete! Unlocked ${res.unlockedBoardName} board style!`,
                                "success"
                              );
                            } else {
                              showToast(
                                `Claimed ${(res.rewardCoins ?? amount).toLocaleString()} daily coins!`,
                                "success"
                              );
                            }
                          } else {
                            audioEngine.playError();
                            showToast(res.error || "Already claimed.", "error");
                          }
                        }}
                        className="w-full py-0.5 rounded-full bg-[#E5BE5C] text-[#13211B] text-[9px] font-bold cursor-pointer"
                      >
                        Claim
                      </button>
                    ) : (
                      <Lock className="w-3 h-3 text-[#9AA49F]" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TASKS TAB */}
        {activeTab === "tasks" && (
          <div className="w-full max-w-lg rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 sm:p-6 space-y-4 animate-modal-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight">Daily tasks</h1>
                <p className="text-xs text-[#56635E] mt-0.5">
                  Fresh tasks every day at 12:00 AM IST · resets in{" "}
                  <span className="font-mono font-semibold text-[#123D30]">
                    {formatHoursRemaining(dailyStatus.resetsInMs)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setActiveTab("play");
                }}
                aria-label="Close daily tasks"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {taskRows.map((task) => {
                const isClaimable = task.progress >= task.target && !task.claimed;
                const pct = Math.min(100, (task.progress / task.target) * 100);
                return (
                  <div
                    key={task.id}
                    className="rounded-xl bg-white border border-[#E1E2DC] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{task.title}</p>
                        <p className="text-xs text-[#56635E] font-mono tabular-nums mt-0.5">
                          +{task.reward.toLocaleString()} coins
                        </p>
                      </div>
                      {task.claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14965A]">
                          <Check className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : isClaimable ? (
                        <button
                          onClick={async () => {
                            audioEngine.playCoin();
                            const res = await claimTask(task.id, task.reward);
                            if (res.ok) {
                              showToast(`Task complete! +${task.reward.toLocaleString()} coins.`, "success");
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-xs font-semibold cursor-pointer"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="text-xs font-mono tabular-nums text-[#56635E]">
                          {task.progress}/{task.target}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#EEEDE6] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isClaimable ? "#14965A" : "#123D30",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STORE TAB */}
        {activeTab === "store" && (
          <div className="w-full max-w-xl rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-5 sm:p-6 space-y-4 animate-modal-in">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold tracking-tight">Store</h1>
                  <p className="text-xs text-[#56635E] mt-0.5">
                    Unlock {BOARD_STYLES.length} board styles, {CARD_BACK_THEMES.length} card backs, and {TABLE_THEMES.length} table colours using coins.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setActiveTab("play");
                  }}
                  aria-label="Close store"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="inline-flex rounded-lg border border-[#DCDDD5] bg-white overflow-hidden shrink-0">
                {(
                  [
                    { id: "themes", label: "Themes" },
                    { id: "earn", label: "Earn coins" },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => {
                      audioEngine.playClick();
                      setStoreSubTab(sub.id);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      storeSubTab === sub.id
                        ? "bg-[#123D30] text-white"
                        : "bg-white text-[#4A5751] hover:bg-[#EEEDE6]"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            {storeSubTab === "earn" ? (
              <div className="space-y-3">
                {/* Personalized Sponsor Ad Trigger */}
                <div className="rounded-xl bg-white border border-[#E1E2DC] p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-20 h-14 rounded-lg overflow-hidden shrink-0 border border-[#E1E2DC]">
                      <Image
                        src={resortBannerImg}
                        alt="Royal Serenity Resorts"
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        Featured sponsor · Royal Serenity Resorts
                      </p>
                      <p className="text-xs text-[#56635E] mt-0.5">
                        View a {SPONSOR_AD_SECONDS}-second resort ad to earn 500 free coins.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => void openSponsorAd()}
                    className="px-4 py-2 rounded-full bg-[#E5BE5C] hover:bg-[#ECCD78] text-[#13211B] text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                  >
                    Watch ad
                  </button>
                </div>

                {/* Coins-only earn guide */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setActiveTab("rewards");
                    }}
                    className="rounded-xl bg-white border border-[#E1E2DC] hover:border-[#123D30] p-3.5 text-left cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-semibold text-[#16231E]">Daily rewards</p>
                    <p className="text-[11px] text-[#56635E] mt-0.5">
                      Spin the lucky wheel &amp; claim daily check-in coins.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setActiveTab("levels");
                    }}
                    className="rounded-xl bg-white border border-[#E1E2DC] hover:border-[#123D30] p-3.5 text-left cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-semibold text-[#16231E]">Challenge levels</p>
                    <p className="text-[11px] text-[#56635E] mt-0.5">
                      Clear stages to win bonus coins and XP.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setActiveTab("tasks");
                    }}
                    className="rounded-xl bg-white border border-[#E1E2DC] hover:border-[#123D30] p-3.5 text-left cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-semibold text-[#16231E]">Daily tasks</p>
                    <p className="text-[11px] text-[#56635E] mt-0.5">
                      Complete simple goals for extra coin payouts.
                    </p>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 max-h-[380px] overflow-y-auto paper-scroll pr-0.5">
                <div>
                  <h2 className="text-xs font-semibold text-[#56635E] mb-2">Board styles</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {BOARD_STYLES.map((style) => {
                      const isUnlocked =
                        style.cost === 0 ||
                        (profile?.unlockedBoardStyles || ["classic"]).includes(style.id);
                      const isActive = (profile?.activeBoardStyle || "classic") === style.id;
                      return (
                        <div
                          key={style.id}
                          className={`rounded-xl bg-white border p-3 flex items-center gap-3 ${
                            isActive ? "border-[#123D30] ring-1 ring-[#123D30]/15" : "border-[#E1E2DC]"
                          }`}
                        >
                          <span
                            className="w-11 h-9 rounded-[5px] p-[2px] grid grid-cols-2 gap-[1.5px] shrink-0"
                            style={{
                              backgroundColor:
                                style.bezelBg === "var(--table-bezel)" ? "#0C2920" : style.bezelBg,
                              boxShadow: `inset 0 0 0 1px ${style.bezelRing}`,
                            }}
                          >
                            <span
                              className="rounded-[2px] flex items-center justify-center text-[7px]"
                              style={{ backgroundColor: style.cornerBg, color: style.cornerStar }}
                            >
                              ★
                            </span>
                            <span className="rounded-[2px]" style={{ backgroundColor: style.tileBg }} />
                            <span className="rounded-[2px]" style={{ backgroundColor: style.tileBg }} />
                            <span
                              className="rounded-[2px] flex items-center justify-center text-[7px] font-bold"
                              style={{
                                backgroundColor: style.tileBg,
                                color: style.isDarkTile ? "#F06464" : "#CF2323",
                              }}
                            >
                              ♥
                            </span>
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold truncate">{style.name}</p>
                            <button
                              onClick={() => {
                                if (isActive) return;
                                if (isUnlocked) {
                                  audioEngine.playClick();
                                  selectBoardStyle(style.id);
                                  showToast(`Board style set to ${style.name}`, "success");
                                } else if (unlockBoardStyle(style.id, style.cost)) {
                                  audioEngine.playCoin();
                                  showToast(`Unlocked ${style.name}`, "success");
                                } else {
                                  audioEngine.playError();
                                  showToast(`Need ${style.cost.toLocaleString()} coins.`, "error");
                                }
                              }}
                              disabled={isActive}
                              className={`mt-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 cursor-pointer ${
                                isActive
                                  ? "bg-[#EEEDE6] text-[#14965A] cursor-default"
                                  : "bg-[#123D30] hover:bg-[#194F3E] text-white"
                              }`}
                            >
                              {!isUnlocked && <Lock className="w-2.5 h-2.5" />}
                              {isActive ? "Active" : isUnlocked ? "Use" : `${style.cost.toLocaleString()} coins`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h2 className="text-xs font-semibold text-[#56635E] mb-2">Card backs</h2>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CARD_BACK_THEMES.map((theme) => {
                      const isUnlocked =
                        theme.cost === 0 || (profile?.unlockedCardBacks || ["blue"]).includes(theme.id);
                      const isActive = (profile?.activeCardBack || "blue") === theme.id;
                      return (
                        <div
                          key={theme.id}
                          className={`rounded-xl bg-white border p-3 flex items-center gap-3 ${
                            isActive ? "border-[#123D30] ring-1 ring-[#123D30]/15" : "border-[#E1E2DC]"
                          }`}
                        >
                          <CardBack themeId={theme.id} className="w-9 h-12 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold truncate">{theme.name}</p>
                            <p className="text-[11px] text-[#56635E] font-mono tabular-nums mt-0.5">
                              {theme.cost === 0 ? "Included" : `${theme.cost.toLocaleString()} coins`}
                            </p>
                            <button
                              onClick={() => {
                                if (isActive) return;
                                if (isUnlocked) {
                                  audioEngine.playClick();
                                  selectCardBack(theme.id);
                                  showToast(`Equipped ${theme.name}`, "success");
                                } else if (unlockCardBack(theme.id, theme.cost)) {
                                  audioEngine.playCoin();
                                  showToast(`Unlocked ${theme.name}`, "success");
                                } else {
                                  audioEngine.playError();
                                  showToast("Not enough coins.", "error");
                                }
                              }}
                              disabled={isActive}
                              className={`mt-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full cursor-pointer ${
                                isActive
                                  ? "bg-[#EEEDE6] text-[#14965A] cursor-default"
                                  : "bg-[#123D30] hover:bg-[#194F3E] text-white"
                              }`}
                            >
                              {isActive ? "Equipped" : isUnlocked ? "Equip" : "Unlock"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h2 className="text-xs font-semibold text-[#56635E] mb-2">Table felt colours</h2>
                  <div className="grid grid-cols-2 gap-2.5">
                    {TABLE_THEMES.map((theme) => {
                      const isUnlocked =
                        theme.cost === 0 || (profile?.unlockedBoardThemes || ["emerald"]).includes(theme.id);
                      const isActive = (profile?.activeBoardTheme || "emerald") === theme.id;
                      return (
                        <div
                          key={theme.id}
                          className={`rounded-xl bg-white border p-3 flex items-center gap-3 ${
                            isActive ? "border-[#123D30] ring-1 ring-[#123D30]/15" : "border-[#E1E2DC]"
                          }`}
                        >
                          <span
                            className="w-8 h-8 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: theme.swatch }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold truncate">{theme.name}</p>
                            <button
                              onClick={() => {
                                if (isActive) return;
                                if (isUnlocked) {
                                  audioEngine.playClick();
                                  selectBoardTheme(theme.id);
                                  showToast(`Switched to ${theme.name}`, "success");
                                } else if (unlockBoardTheme(theme.id, theme.cost)) {
                                  audioEngine.playCoin();
                                  showToast(`Unlocked ${theme.name}`, "success");
                                } else {
                                  audioEngine.playError();
                                  showToast("Not enough coins.", "error");
                                }
                              }}
                              disabled={isActive}
                              className={`mt-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 cursor-pointer ${
                                isActive
                                  ? "bg-[#EEEDE6] text-[#14965A] cursor-default"
                                  : "bg-[#123D30] hover:bg-[#194F3E] text-white"
                              }`}
                            >
                              {!isUnlocked && <Lock className="w-2.5 h-2.5" />}
                              {isActive ? "Active" : isUnlocked ? "Use" : `${theme.cost.toLocaleString()} coins`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
          onClick={() => setShowSettings(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-5 space-y-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-tight">Settings</h2>
              <button
                onClick={() => setShowSettings(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {[
                { label: "Ambient music", value: musicEnabled, toggle: () => setMusicEnabled((v) => !v) },
                { label: "Sound effects", value: soundEnabled, toggle: () => setSoundEnabled((v) => !v) },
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
            <button
              onClick={handleSignOutOrIn}
              className="w-full py-2.5 rounded-full border border-[#DCDDD5] bg-white hover:bg-[#EEEDE6] text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              {isGuest ? "Sign in" : "Sign out"}
            </button>
          </div>
        </div>
      )}

      {/* Welcome Bonus Modal (signed-in new accounts only) */}
      {profile && !isGuest && !profile.welcomeBonusClaimed && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-xs rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-6 text-center space-y-4 animate-modal-in"
          >
            <div className="w-12 h-12 rounded-full mx-auto bg-[#E5BE5C]/25 text-[#8A650F] flex items-center justify-center">
              <Gift className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Welcome bonus</h2>
              <p className="text-xs text-[#56635E] mt-1 leading-relaxed">
                Claim 1,500 bonus coins to unlock board styles, card backs, and table colours.
              </p>
            </div>
            <button
              onClick={() => {
                audioEngine.playCoin();
                claimWelcomeBonus();
                showToast("Claimed 1,500 welcome coins!", "success");
              }}
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer"
            >
              Claim 1,500 coins
            </button>
          </div>
        </div>
      )}

      {/* Mailbox Modal */}
      {showMailbox && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-fade-in"
          onClick={() => setShowMailbox(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-5 space-y-3 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#E1E2DC]">
              <h2 className="text-lg font-bold tracking-tight">Inbox</h2>
              <button
                onClick={() => setShowMailbox(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto paper-scroll">
              {MAIL_ITEMS.map((mail) => {
                const isClaimed = claimedMailIds.includes(mail.id);
                return (
                  <div
                    key={mail.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      isClaimed ? "bg-[#EEEDE6] border-[#DCDDD5] opacity-75" : "bg-white border-[#E1E2DC]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#56635E]">
                      <span>{mail.sender}</span>
                      <span>{mail.date}</span>
                    </div>
                    <h3 className="text-sm font-semibold">{mail.title}</h3>
                    <p className="text-xs text-[#4E5C56] leading-relaxed">{mail.content}</p>
                    {mail.reward > 0 && !isClaimed && (
                      <button
                        onClick={async () => {
                          audioEngine.playCoin();
                          const res = await claimMail(mail.id, mail.reward);
                          if (res.ok) {
                            showToast(`Claimed ${mail.reward} coins from inbox.`, "success");
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-xs font-semibold cursor-pointer"
                      >
                        Claim {mail.reward} coins
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Personalized Sponsor Ad Modal — Royal Serenity Resorts */}
      {showAdModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-2xl p-5 space-y-4 animate-modal-in relative"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#56635E]">Featured sponsor</span>
              <div className="flex items-center gap-2">
                {!adRewardReady && (
                  <span className="text-xs font-mono tabular-nums text-[#56635E]">
                    {adCountdown}s left
                  </span>
                )}
                <button
                  type="button"
                  onClick={adRewardReady ? claimSponsorAd : closeSponsorAdEarly}
                  aria-label={adRewardReady ? "Close ad and claim reward" : "Close ad"}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#56635E] hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <a
              href="https://resort-booking-system-five.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => audioEngine.playClick()}
              className="block rounded-xl overflow-hidden border border-[#1E3B42]/20 bg-[#0F2A32] text-white group shadow-md hover:shadow-lg transition-shadow"
            >
              {/* Real luxury resort banner photo */}
              <div className="relative w-full aspect-[16/9] overflow-hidden">
                <Image
                  src={resortBannerImg}
                  alt="Royal Serenity Resorts infinity pool overlooking ocean sunset"
                  fill
                  sizes="(max-width: 640px) 92vw, 384px"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F2A32] via-[#0F2A32]/20 to-transparent" />
                <span className="absolute top-2.5 left-2.5 rounded-full bg-[#E5BE5C] text-[#13211B] text-[10px] font-bold px-2.5 py-0.5 shadow-sm">
                  Flat 30% off stays
                </span>
              </div>

              {/* Ad details & website CTA */}
              <div className="px-4 pb-4 pt-2 space-y-2">
                <div>
                  <h3 className="text-lg font-bold tracking-tight leading-snug">
                    Royal Serenity Resorts
                  </h3>
                  <p className="text-xs text-white/75 mt-1 leading-relaxed">
                    Private beach cabanas, oceanfront infinity pools, and curated spa escapes.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5BE5C] group-hover:bg-[#ECCD78] text-[#13211B] text-xs font-semibold px-3.5 py-1.5 transition-colors">
                  Visit website &amp; book stay
                  <ExternalLink className="w-3.5 h-3.5" />
                </span>
                <div className="pt-2">
                  <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#E5BE5C] transition-[width] duration-300 ease-linear"
                      style={{
                        width: adRewardReady
                          ? "100%"
                          : `${Math.min(100, ((SPONSOR_AD_SECONDS - adCountdown) / SPONSOR_AD_SECONDS) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </a>

            <div className="flex items-center justify-between text-xs text-[#56635E]">
              <span>
                {adRewardReady ? "Reward ready!" : "Keep open to unlock 500 coins."}
              </span>
              <span className="font-mono font-semibold text-[#14965A]">+500 coins</span>
            </div>

            {adRewardReady && (
              <button
                onClick={claimSponsorAd}
                className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer"
              >
                Claim 500 coins
              </button>
            )}
          </div>
        </div>
      )}

      <HowToPlayModal open={showTutorial} onClose={() => setShowTutorial(false)} />
      <TableThemePicker open={showThemePicker} onClose={() => setShowThemePicker(false)} />
    </div>
  );
}
