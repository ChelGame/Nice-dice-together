import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DEFAULT_CHARACTER } from "../src/features/character/character";
import type { RoomPlayer, RoomState } from "../src/types/roomState";
import type { PlayerRole } from "../src/features/board/cards/cardTypes";
import { sampleRoomCodes } from "./roomPool";

const file = process.env.ROOM_DATA_FILE ?? join(process.cwd(), "data", "rooms.json");
const rooms = new Map<string, RoomState>();
const occupants = new Map<string, Set<string>>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let writes = Promise.resolve();

function emptyRoom(code: string): RoomState {
    return { code, settings: { name: "", password: "" }, cards: [], players: {}, rolls: [] };
}

export async function loadRooms() {
    try {
        const saved = JSON.parse(await readFile(file, "utf8")) as Record<string, RoomState & { name?: string }>;
        for (const [code, room] of Object.entries(saved)) {
            // Older snapshots stored the room name at the root.
            room.settings = { name: room.settings?.name ?? room.name ?? "", password: room.settings?.password ?? "" };
            delete room.name;
            rooms.set(code, room);
        }
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
}

export function saveRooms() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = undefined;
    const snapshot = JSON.stringify(Object.fromEntries(rooms));
    writes = writes.catch(() => undefined).then(async () => {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file + ".tmp", snapshot, "utf8");
        await rename(file + ".tmp", file);
    });
    return writes;
}

export function scheduleRoomSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { void saveRooms().catch(console.error); }, 300);
}

export function isRoomAvailable(code: string) {
    if (!/^\d{6}$/.test(code) || code === "000000" || occupants.get(code)?.size) return false;
    const room = rooms.get(code);
    return !room || (!room.settings.name && !room.settings.password && !room.cards.length && !room.rolls.length);
}

export function freeRoomCodes() {
    // Return a small random sample. Existing games remain available by their code.
    const blocked = [...rooms.keys()].filter((code) => !isRoomAvailable(code)).map(Number);
    return sampleRoomCodes(blocked);
}

export function getRoom(code: string) { return rooms.get(code); }

// A player gets a fresh room-local sheet. Existing sheets survive reconnects.
export function assignCharacter(room: RoomState, player: RoomPlayer) {
    if (player.role === "gm") { delete player.characterId; return undefined; }
    const id = "character:" + player.id;
    player.characterId = id;
    const existing = room.cards.find((card) => card.id === id);
    if (existing) return existing;
    const character = { id, kind: "character" as const, playerId: player.id, x: room.cards.filter((card) => card.kind === "character").length * 540, y: 0 };
    room.cards.push(character);
    return character;
}

export function enterRoom(code: string, socketId: string, playerId: string, role: PlayerRole) {
    let room = rooms.get(code);
    if (!room) { room = emptyRoom(code); rooms.set(code, room); }
    const members = occupants.get(code) ?? new Set<string>();
    members.add(socketId);
    occupants.set(code, members);
    const now = Date.now();
    if (!room.players[playerId]) {
        room.players[playerId] = { id: playerId, sheet: structuredClone(DEFAULT_CHARACTER), role, lastSeen: now };
    } else { room.players[playerId].lastSeen = now; room.players[playerId].role = role; }
    assignCharacter(room, room.players[playerId]);
    scheduleRoomSave();
    return room;
}

export function leaveRoom(code: string, socketId: string) {
    const members = occupants.get(code);
    members?.delete(socketId);
    if (!members?.size) occupants.delete(code);
}
