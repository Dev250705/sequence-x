import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Card, Cell, Player, ReactionMessage, RoomState } from "@/types/game";

export const dynamic = "force-dynamic";

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_ROOMS = 500;
const ROOM_CODE_RE = /^[A-Z0-9]{4,10}$/;

interface InternalRoom extends RoomState {
  hostToken: string;
  updatedAt: number;
}

const globalRef = global as unknown as { rooms?: Map<string, InternalRoom> };
if (!globalRef.rooms) {
  globalRef.rooms = new Map();
}
const rooms = globalRef.rooms;

function pruneStaleRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
  if (rooms.size > MAX_ROOMS) {
    const oldest = [...rooms.entries()].sort((a, b) => a[1].updatedAt - b[1].updatedAt);
    const excess = rooms.size - MAX_ROOMS;
    for (let i = 0; i < excess; i++) {
      rooms.delete(oldest[i][0]);
    }
  }
}

function toPublicRoom(room: InternalRoom): RoomState {
  const { hostToken: _ht, updatedAt: _ua, ...safe } = room;
  void _ht;
  void _ua;
  return safe;
}

export async function GET(request: NextRequest) {
  pruneStaleRooms();
  const { searchParams } = new URL(request.url);
  const roomCode = (searchParams.get("roomCode") || "").trim().toUpperCase();

  if (!roomCode || !ROOM_CODE_RE.test(roomCode)) {
    return NextResponse.json({ error: "Invalid roomCode" }, { status: 400 });
  }

  const room = rooms.get(roomCode);
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  return NextResponse.json(toPublicRoom(room));
}

interface RoomActionPayload {
  action?: string;
  roomCode?: string;
  hostToken?: string;
  playerCount?: number;
  selectedBet?: number;
  hostName?: string;
  playerName?: string;
  botName?: string;
  board?: Cell[][];
  players?: Player[];
  currentPlayerIndex?: number;
  winnerId?: string | null;
  winningCoordinates?: [number, number][];
  drawDeck?: Card[];
  discardPile?: Card[];
  reaction?: ReactionMessage;
}

export async function POST(request: NextRequest) {
  pruneStaleRooms();
  try {
    const body = (await request.json()) as RoomActionPayload;
    const action = body.action;
    const roomCode = (body.roomCode || "").trim().toUpperCase();

    if (!roomCode || !ROOM_CODE_RE.test(roomCode)) {
      return NextResponse.json({ error: "Invalid roomCode" }, { status: 400 });
    }

    if (action === "create") {
      const hostName = (body.hostName || "Host").trim().slice(0, 18) || "Host";
      const playerCount = Math.max(2, Math.min(4, Math.floor(body.playerCount ?? 2)));
      const selectedBet = Math.max(0, Math.min(10000, Math.floor(body.selectedBet ?? 100)));
      const hostToken = crypto.randomBytes(16).toString("hex");
      const newRoom: InternalRoom = {
        roomCode,
        playerCount,
        selectedBet,
        hostName,
        playersList: [{ name: hostName, type: "human" }],
        status: "lobby",
        version: 1,
        hostToken,
        updatedAt: Date.now(),
      };
      rooms.set(roomCode, newRoom);
      return NextResponse.json({ ...toPublicRoom(newRoom), hostToken });
    }

    const room = rooms.get(roomCode);
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const isHostAction =
      action === "add_bot" ||
      action === "remove_player" ||
      action === "update_settings" ||
      action === "start";
    if (isHostAction && body.hostToken !== room.hostToken) {
      return NextResponse.json({ error: "Only the room host can do that." }, { status: 403 });
    }

    if (action === "join") {
      if (room.status !== "lobby") {
        return NextResponse.json({ error: "Match already started." }, { status: 400 });
      }
      let playerName = (body.playerName || "Guest").trim().slice(0, 18) || "Guest";
      if (room.hostName === playerName) {
        playerName = `${playerName}_G`.slice(0, 18);
      }

      let finalName = playerName;
      let counter = 2;
      while (room.playersList.some((p) => p.name === finalName)) {
        finalName = `${playerName.slice(0, 15)}_${counter}`;
        counter++;
      }

      if (room.playersList.length >= room.playerCount) {
        return NextResponse.json({ error: "Room is already full" }, { status: 400 });
      }

      room.playersList.push({ name: finalName, type: "human" });
      room.version++;
      room.updatedAt = Date.now();

      return NextResponse.json({
        ...toPublicRoom(room),
        assignedName: finalName,
      });
    }

    if (action === "add_bot") {
      const botName = (body.botName || "Player").trim().slice(0, 18) || "Player";
      if (
        room.playersList.length < room.playerCount &&
        !room.playersList.some((p) => p.name === botName)
      ) {
        room.playersList.push({ name: botName, type: "ai" });
        room.version++;
        room.updatedAt = Date.now();
      }
      return NextResponse.json(toPublicRoom(room));
    }

    if (action === "remove_player") {
      const target = body.playerName;
      if (target && target !== room.hostName) {
        room.playersList = room.playersList.filter((p) => p.name !== target);
        room.version++;
        room.updatedAt = Date.now();
      }
      return NextResponse.json(toPublicRoom(room));
    }

    if (action === "update_settings") {
      if (typeof body.playerCount === "number") {
        room.playerCount = Math.max(2, Math.min(4, Math.floor(body.playerCount)));
      }
      if (typeof body.selectedBet === "number") {
        room.selectedBet = Math.max(0, Math.min(10000, Math.floor(body.selectedBet)));
      }
      room.version++;
      room.updatedAt = Date.now();
      return NextResponse.json(toPublicRoom(room));
    }

    if (action === "start") {
      if (!Array.isArray(body.board) || body.board.length !== 10) {
        return NextResponse.json({ error: "Invalid board state" }, { status: 400 });
      }
      room.status = "playing";
      room.board = body.board;
      room.players = body.players;
      room.drawDeck = body.drawDeck;
      room.discardPile = body.discardPile;
      room.currentPlayerIndex = 0;
      room.winnerId = null;
      room.winningCoordinates = [];
      room.turnExpiresAt = Date.now() + 45000;
      room.version++;
      room.updatedAt = Date.now();
      return NextResponse.json(toPublicRoom(room));
    }

    if (action === "sync_move") {
      if (room.status !== "playing" && room.status !== "ended") {
        return NextResponse.json({ error: "Game not active" }, { status: 400 });
      }
      if (!Array.isArray(body.board) || body.board.length !== 10) {
        return NextResponse.json({ error: "Invalid board state" }, { status: 400 });
      }
      room.board = body.board;
      room.players = body.players;
      room.currentPlayerIndex = body.currentPlayerIndex;
      room.winnerId = body.winnerId;
      room.winningCoordinates = body.winningCoordinates || [];
      room.drawDeck = body.drawDeck;
      room.discardPile = body.discardPile;
      room.turnExpiresAt = Date.now() + 45000;
      if (body.winnerId) {
        room.status = "ended";
      }
      room.version++;
      room.updatedAt = Date.now();
      return NextResponse.json(toPublicRoom(room));
    }

    if (action === "send_reaction") {
      if (body.reaction) {
        room.latestReaction = {
          sender: (body.reaction.sender || "Player").slice(0, 18),
          message: body.reaction.message?.slice(0, 60),
          emoji: body.reaction.emoji?.slice(0, 8),
          timestamp: Date.now(),
        };
      }
      room.version++;
      room.updatedAt = Date.now();
      return NextResponse.json(toPublicRoom(room));
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
