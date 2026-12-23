"use client";

import { useState, useEffect, useCallback } from "react";
import { ArrowLeft, Copy, Check, Trash2, UserPlus, Loader2 } from "lucide-react";
import { useNavigation } from "@/store/navigation-store";
import { useGame } from "@/store/game-store";
import { useUser } from "@/store/user-store";
import { useToast } from "@/components/ui/toast";
import { PlayerType, RoomState } from "@/types/game";
import { audioEngine } from "@/utils/audio-engine";
import { BrandMark } from "./brand-mark";
import { PokerChip } from "./poker-chip";

const WAGERS = [0, 100, 500, 1000, 5000, 10000];
const BOT_POOL = ["Rohan", "Karan", "Priya", "Sandeep", "Aanya", "Ishaan", "Nisha"];

export default function PassAndPlaySetupScreen() {
  const { goBack, navigateTo } = useNavigation();
  const { initGame, initMultiplayerGame } = useGame();
  const { profile, deductCoins } = useUser();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<"create" | "join" | "local">("create");
  const [roomCode] = useState<string>(() => Math.floor(100000 + Math.random() * 900000).toString());
  const [copied, setCopied] = useState(false);
  const [hostToken, setHostToken] = useState<string | null>(null);

  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [selectedBet, setSelectedBet] = useState<number>(0);
  const [joinedPlayers, setJoinedPlayers] = useState<{ name: string; type: PlayerType }[]>([]);

  // Local pass & play names
  const [localP1, setLocalP1] = useState(profile?.username || "Player 1");
  const [localP2, setLocalP2] = useState("Player 2");

  // Join room state
  const [inputCode, setInputCode] = useState("");
  const [joinStatus, setJoinStatus] = useState<"idle" | "joining" | "joined">("idle");
  const [hostName, setHostName] = useState("");
  const [assignedName, setAssignedName] = useState("");

  const userCoins = profile?.coins ?? 0;
  const hostDisplayName = profile?.username || "Player 1";

  const switchTab = (tab: "create" | "join" | "local") => {
    audioEngine.playClick();
    setActiveTab(tab);
    setJoinedPlayers([]);
    setJoinStatus("idle");
  };

  const handlePlayerCount = (count: 2 | 3 | 4) => {
    audioEngine.playClick();
    setPlayerCount(count);
    setJoinedPlayers((prev) => prev.slice(0, count - 1));
  };

  // Host: create room on server & poll for guests
  useEffect(() => {
    if (activeTab !== "create") return;

    const createRoom = async () => {
      try {
        const res = await fetch("/api/room", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            roomCode,
            playerCount: 2,
            selectedBet: 0,
            hostName: hostDisplayName,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { hostToken?: string };
          if (data.hostToken) {
            setHostToken(data.hostToken);
            try {
              sessionStorage.setItem(`sx_host_token_${roomCode}`, data.hostToken);
            } catch {
              // Ignore storage error
            }
          }
        }
      } catch {
        // Silent retry when offline
      }
    };

    void createRoom();

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/room?roomCode=${roomCode}&t=${Date.now()}`);
        if (res.ok) {
          const data = (await res.json()) as RoomState;
          if (Array.isArray(data.playersList)) {
            setJoinedPlayers(data.playersList.slice(1));
          }
        }
      } catch {
        // Ignore polling hiccup
      }
    }, 1200);

    return () => clearInterval(interval);
  }, [activeTab, roomCode, hostDisplayName]);

  // Host: sync settings changes
  useEffect(() => {
    if (activeTab !== "create" || !hostToken) return;
    fetch("/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_settings",
        roomCode,
        hostToken,
        playerCount,
        selectedBet,
      }),
    }).catch(() => {});
  }, [activeTab, roomCode, hostToken, playerCount, selectedBet]);

  const handleAddBot = async () => {
    if (joinedPlayers.length >= playerCount - 1) return;
    audioEngine.playClick();
    const existing = new Set(joinedPlayers.map((p) => p.name));
    const available = BOT_POOL.filter((n) => !existing.has(n));
    const botName =
      available.length > 0
        ? available[Math.floor(Math.random() * available.length)]
        : `Bot_${Math.floor(10 + Math.random() * 89)}`;

    setJoinedPlayers((prev) => [...prev, { name: botName, type: "ai" }]);
    if (hostToken) {
      fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_bot", roomCode, hostToken, botName }),
      }).catch(() => {});
    }
  };

  const handleRemovePlayer = async (index: number) => {
    const target = joinedPlayers[index];
    if (!target) return;
    audioEngine.playClick();
    setJoinedPlayers((prev) => prev.filter((_, idx) => idx !== index));
    if (hostToken) {
      fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove_player",
          roomCode,
          hostToken,
          playerName: target.name,
        }),
      }).catch(() => {});
    }
  };

  const handleJoinRoom = async () => {
    if (inputCode.length !== 6) {
      showToast("Enter a valid 6-digit room code.", "error");
      return;
    }
    setJoinStatus("joining");
    try {
      const res = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          roomCode: inputCode,
          playerName: hostDisplayName,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        showToast(err.error || "Room not found.", "error");
        setJoinStatus("idle");
        return;
      }
      const data = (await res.json()) as RoomState;
      setHostName(data.hostName);
      setJoinedPlayers(data.playersList.slice(1));
      setPlayerCount((data.playerCount as 2 | 3 | 4) || 2);
      setSelectedBet(data.selectedBet || 0);
      setAssignedName(data.assignedName || hostDisplayName);
      setJoinStatus("joined");
    } catch {
      showToast("Could not connect to the room server.", "error");
      setJoinStatus("idle");
    }
  };

  const handleGuestStart = useCallback(
    (data: RoomState) => {
      if (data.selectedBet > 0 && !deductCoins(data.selectedBet)) {
        showToast("Insufficient coins for this room wager.", "error");
        setJoinStatus("idle");
        return;
      }
      const opponents = data.playersList.filter((p) => p.name !== assignedName);
      initGame("medium", data.selectedBet, opponents, inputCode, true, assignedName);
      navigateTo("game-board");
    },
    [assignedName, deductCoins, initGame, inputCode, navigateTo, showToast]
  );

  // Guest: poll until host starts
  useEffect(() => {
    if (joinStatus !== "joined") return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/room?roomCode=${inputCode}&t=${Date.now()}`);
        if (!res.ok) return;
        const data = (await res.json()) as RoomState;
        setJoinedPlayers(data.playersList.slice(1));
        setPlayerCount((data.playerCount as 2 | 3 | 4) || 2);
        setSelectedBet(data.selectedBet || 0);
        setHostName(data.hostName);
        if (data.status === "playing") {
          clearInterval(interval);
          handleGuestStart(data);
        }
      } catch {
        // Ignore hiccup
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [joinStatus, inputCode, handleGuestStart]);

  const handleStartRoom = () => {
    if (selectedBet > 0 && userCoins < selectedBet) {
      showToast("Insufficient coins for this wager.", "error");
      return;
    }
    if (selectedBet > 0 && !deductCoins(selectedBet)) {
      showToast("Unable to start match.", "error");
      return;
    }
    audioEngine.playClick();
    try {
      sessionStorage.removeItem("sequence_x_match_origin");
      sessionStorage.removeItem("sequence_x_tournament_active");
    } catch {
      // Ignore storage error
    }
    initGame("medium", selectedBet, joinedPlayers, roomCode, false);
    navigateTo("game-board");
  };

  const handleCopyCode = () => {
    void navigator.clipboard.writeText(roomCode);
    setCopied(true);
    showToast("Room code copied.", "success");
    setTimeout(() => setCopied(false), 1800);
  };

  const handleStartLocal = (e: React.FormEvent) => {
    e.preventDefault();
    audioEngine.playClick();
    try {
      sessionStorage.removeItem("sequence_x_match_origin");
      sessionStorage.removeItem("sequence_x_tournament_active");
    } catch {
      // Ignore storage error
    }
    initMultiplayerGame(localP1.trim() || "Player 1", localP2.trim() || "Player 2", 0);
    navigateTo("game-board");
  };

  return (
    <div className="min-h-dvh felt-canvas flex flex-col items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-5">
        <BrandMark size="md" />
      </div>

      <div className="w-full max-w-md rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-6 space-y-5 animate-modal-in">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              audioEngine.playClick();
              goBack();
            }}
            aria-label="Back"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-[#DCDDD5] hover:border-[#123D30] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight leading-tight">Play with friends</h1>
            <p className="text-xs text-[#56635E]">Online room code or shared device</p>
          </div>
        </div>

        {/* Mode Segmented Tabs */}
        {joinStatus !== "joined" && (
          <div className="grid grid-cols-3 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
            {[
              { id: "create", label: "Create" },
              { id: "join", label: "Join" },
              { id: "local", label: "Same device" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => switchTab(t.id as "create" | "join" | "local")}
                className={`py-2 text-xs font-semibold cursor-pointer transition-colors ${
                  activeTab === t.id
                    ? "bg-[#123D30] text-white"
                    : "text-[#4A5751] hover:bg-[#EEEDE6]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* CREATE OR JOINED LOBBY */}
        {(activeTab === "create" || joinStatus === "joined") && (
          <div className="space-y-4">
            {/* Room Code */}
            <div className="rounded-xl bg-white border border-[#E1E2DC] p-3.5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-[#56635E]">
                  {activeTab === "create" ? "Share this room code" : "Connected room"}
                </p>
                <p className="text-xl font-bold font-mono tracking-widest mt-0.5">
                  {activeTab === "create" ? roomCode : inputCode}
                </p>
              </div>
              {activeTab === "create" && (
                <button
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EEEDE6] hover:bg-[#E1E0D7] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#14965A]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              )}
            </div>

            {/* Player count */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#56635E] block">Players</span>
              <div className="grid grid-cols-3 rounded-lg border border-[#DCDDD5] bg-white overflow-hidden">
                {([2, 3, 4] as const).map((cnt) => (
                  <button
                    key={cnt}
                    disabled={activeTab !== "create"}
                    onClick={() => handlePlayerCount(cnt)}
                    className={`py-1.5 text-xs font-semibold transition-colors ${
                      playerCount === cnt
                        ? "bg-[#123D30] text-white"
                        : "text-[#4A5751] hover:bg-[#EEEDE6]"
                    } ${activeTab === "create" ? "cursor-pointer" : "cursor-default"}`}
                  >
                    {cnt} players
                  </button>
                ))}
              </div>
            </div>

            {/* Slots */}
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl bg-white border border-[#E1E2DC] px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <PokerChip color="blue" className="w-5 h-5" />
                  <span className="text-sm font-semibold">
                    {activeTab === "create" ? hostDisplayName : hostName}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#14965A]">Host</span>
              </div>

              {Array.from({ length: playerCount - 1 }).map((_, idx) => {
                const slot = joinedPlayers[idx];
                const slotColor =
                  playerCount === 3
                    ? idx === 0
                      ? "green"
                      : "red"
                    : playerCount === 4
                      ? idx === 1
                        ? "blue"
                        : "green"
                      : "green";

                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl bg-white border border-[#E1E2DC] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <PokerChip color={slotColor} className={`w-5 h-5 ${slot ? "" : "opacity-35"}`} />
                      <span className={`text-sm ${slot ? "font-medium" : "text-[#8E9A95]"}`}>
                        {slot ? slot.name : "Waiting for player…"}
                      </span>
                    </div>
                    {slot && activeTab === "create" ? (
                      <button
                        onClick={() => handleRemovePlayer(idx)}
                        aria-label="Remove player"
                        className="text-[#8E9A95] hover:text-[#D63838] cursor-pointer p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : !slot && activeTab === "create" ? (
                      <button
                        onClick={handleAddBot}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EEEDE6] hover:bg-[#E1E0D7] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        Add bot
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#56635E]">
                        {slot ? "Ready" : "Open"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Wager picker (host) */}
            {activeTab === "create" && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#56635E] block">Wager</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {WAGERS.map((amt) => (
                    <button
                      key={amt}
                      onClick={() => {
                        audioEngine.playClick();
                        setSelectedBet(amt);
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold font-mono tabular-nums border cursor-pointer transition-colors ${
                        selectedBet === amt
                          ? "bg-[#123D30] text-white border-[#123D30]"
                          : "bg-white text-[#16231E] border-[#DCDDD5]"
                      }`}
                    >
                      {amt === 0 ? "Free" : amt.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "create" ? (
              <button
                onClick={handleStartRoom}
                disabled={joinedPlayers.length < playerCount - 1}
                className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Start room match
              </button>
            ) : (
              <div className="w-full py-2.5 rounded-full bg-[#EEEDE6] text-[#123D30] text-xs font-semibold flex items-center justify-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Waiting for host to start…
              </div>
            )}
          </div>
        )}

        {/* JOIN TAB */}
        {activeTab === "join" && joinStatus !== "joined" && (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label htmlFor="room-code-input" className="text-xs font-semibold text-[#56635E] block">
                Enter 6-digit room code
              </label>
              <input
                id="room-code-input"
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="w-full text-center rounded-xl bg-white border border-[#DCDDD5] focus:border-[#123D30] px-4 py-3 text-xl font-bold font-mono tracking-[0.25em] outline-none"
              />
            </div>

            <button
              onClick={handleJoinRoom}
              disabled={joinStatus === "joining"}
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {joinStatus === "joining" && <Loader2 className="w-4 h-4 animate-spin" />}
              {joinStatus === "joining" ? "Joining…" : "Join room"}
            </button>
          </div>
        )}

        {/* LOCAL PASS & PLAY */}
        {activeTab === "local" && (
          <form onSubmit={handleStartLocal} className="space-y-4">
            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="local-p1" className="text-xs font-semibold text-[#56635E] flex items-center gap-1.5">
                  <PokerChip color="blue" className="w-3.5 h-3.5" />
                  Player 1 (Blue)
                </label>
                <input
                  id="local-p1"
                  type="text"
                  maxLength={16}
                  value={localP1}
                  onChange={(e) => setLocalP1(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#DCDDD5] focus:border-[#123D30] px-3.5 py-2 text-sm font-medium outline-none"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="local-p2" className="text-xs font-semibold text-[#56635E] flex items-center gap-1.5">
                  <PokerChip color="green" className="w-3.5 h-3.5" />
                  Player 2 (Green)
                </label>
                <input
                  id="local-p2"
                  type="text"
                  maxLength={16}
                  value={localP2}
                  onChange={(e) => setLocalP2(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#DCDDD5] focus:border-[#123D30] px-3.5 py-2 text-sm font-medium outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer"
            >
              Start local match
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
