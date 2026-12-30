import { socket } from "@lib/socket";
import type { RoomJoinResult, RoomRollResult } from "@shared-types/socket";
import type { RollRecord } from "@shared-types/game";
import { ensureOwnerId } from "@features/board/cards/useBoardCards";

const REQUEST_TIMEOUT = 5_000;

export function joinServerRoom(code: string, onlyIfFree = false, password?: string): Promise<RoomJoinResult> {
    return new Promise((resolve) => {
        let settled = false;
        let timeout = 0;

        const finish = (result: RoomJoinResult) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeout);
            socket.off("connect", onConnect);
            socket.off("connect_error", onError);
            resolve(result);
        };

        const onError = () => finish({ ok: false, code: "SERVER_UNAVAILABLE", message: "Сервер недоступен." });
        const onConnect = () => {
            const role = localStorage.getItem("nice-dice:role:v1") === "gm" ? "gm" : "player";
            socket.emit("room:join", { code, playerId: ensureOwnerId(), role, onlyIfFree, ...(password === undefined ? {} : { password }) }, (result) => finish(result));
        };

        timeout = window.setTimeout(onError, REQUEST_TIMEOUT);
        if (socket.connected) onConnect();
        else {
            socket.once("connect", onConnect);
            socket.once("connect_error", onError);
            socket.connect();
        }
    });
}

export function getFreeRooms(): Promise<string[] | null> {
    return new Promise((resolve) => {
        const finish = (codes: string[] | null) => {
            window.clearTimeout(timeout);
            socket.off("connect", request);
            socket.off("connect_error", failed);
            resolve(codes);
        };
        const failed = () => finish(null);
        const request = () => socket.emit("room:available", (codes) => finish(codes));
        const timeout = window.setTimeout(failed, REQUEST_TIMEOUT);
        if (socket.connected) request();
        else { socket.once("connect", request); socket.once("connect_error", failed); socket.connect(); }
    });
}

export function sendRollToServer(record: RollRecord): Promise<RoomRollResult | null> {
    if (!socket.connected) return Promise.resolve(null);

    return new Promise((resolve) => {
        let settled = false;
        let timeout = 0;
        const finish = (result: RoomRollResult | null) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeout);
            resolve(result);
        };
        timeout = window.setTimeout(() => finish(null), REQUEST_TIMEOUT);
        socket.emit("room:roll", record, (result) => finish(result));
    });
}

export function connectSocket() {
    if (!socket.connected) socket.connect();
}
