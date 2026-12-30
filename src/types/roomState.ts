import type { BoardCard, PlayerRole } from "../features/board/cards/cardTypes";
import type { CharacterSheet } from "../features/character/character";
import type { RollRecord } from "./game";

export type RoomPlayer = {
    id: string;
    sheet: CharacterSheet;
    role: PlayerRole;
    characterId?: string;
    lastSeen: number
};
export type RoomSettings = { name: string, password: string };
export type RoomState = {
    code: string;
    settings: RoomSettings;
    cards: BoardCard[];
    players: Record<string, RoomPlayer>;
    rolls: RollRecord[];
};
export type PublicRoomState = Omit<RoomState, "settings"> & { settings: Pick<RoomSettings, "name"> };
export type CardChange = { code: string; id: string; card: BoardCard | null };
export type SheetChange = { code: string; playerId: string; sheet: CharacterSheet };
export type DragPosition = { code: string; id: string; x: number; y: number };
export type PlayerChange = { code: string; playerId: string; role: PlayerRole; characterId?: string };
export type RoomSettingsChange = { code: string; settings: Partial<RoomSettings> };
export type RoomSettingsBroadcast = { code: string; settings: Pick<RoomSettings, "name"> };
