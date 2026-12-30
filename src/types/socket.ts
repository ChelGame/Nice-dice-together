import type { RollRecord } from "./game";
import type { CardChange, DragPosition, PlayerChange, PublicRoomState, RoomSettingsBroadcast, RoomSettingsChange, SheetChange } from "./roomState";
import type { PlayerRole } from "../features/board/cards/cardTypes";

export type RoomJoinResult =
    | { ok: true; code: string; message: string }
    | { ok: false; code: "INVALID_CODE" | "ROOM_NOT_FOUND" | "LOCAL_ROOM" | "SERVER_UNAVAILABLE" | "ROOM_BUSY" | "PASSWORD_REQUIRED" | "WRONG_PASSWORD"; message: string };

export type RoomRollResult = {
    accepted: boolean;
    code: "ACCEPTED" | "BAD_REQUEST" | "ROOM_NOT_FOUND" | "NOT_JOINED";
    message: string;
};

export type ServerNotice = {
    code: "UNKNOWN_EVENT" | "BAD_REQUEST";
    event?: string;
    message: string;
};

export interface ClientToServerEvents {
    "room:join": (
        payload: { code: string; playerId: string; role: PlayerRole; onlyIfFree?: boolean; password?: string },
        acknowledge: (result: RoomJoinResult) => void,
    ) => void;
    "room:roll": (
        payload: RollRecord,
        acknowledge: (result: RoomRollResult) => void,
    ) => void;
    "room:available": (acknowledge: (codes: string[] | null) => void) => void;
    "room:state": (code: string, acknowledge: (state: PublicRoomState | null) => void) => void;
    "room:card": (change: CardChange) => void;
    "room:sheet": (change: SheetChange) => void;
    "room:drag": (position: DragPosition) => void;
    "room:player": (change: PlayerChange) => void;
    "room:settings": (change: RoomSettingsChange) => void;
}

export interface ServerToClientEvents {
    "server:ready": (payload: { connectionId: string; message: string }) => void;
    "server:error": (notice: ServerNotice) => void;
    "room:roll": (payload: RollRecord) => void;
    "room:card": (change: CardChange) => void;
    "room:sheet": (change: SheetChange) => void;
    "room:drag": (position: DragPosition) => void;
    "room:player": (change: PlayerChange) => void;
    "room:settings": (change: RoomSettingsBroadcast) => void;
}
