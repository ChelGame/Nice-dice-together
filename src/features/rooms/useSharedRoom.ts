"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { socket } from "@lib/socket";
import { type BoardCard, CHARACTER_POCKET_ID } from "@features/board/cards/cardTypes";
import { type CharacterSheet, DEFAULT_CHARACTER } from "@features/character/character";
import type {
    CardChange,
    DragPosition,
    PlayerChange,
    PublicRoomState,
    RoomSettingsChange,
    SheetChange,
} from "@shared-types/roomState";

function subscribePlayer(listener: () => void) {
    window.addEventListener("storage", listener);
    window.addEventListener("nice-dice:local-player-updated", listener);
    return () => {
        window.removeEventListener("storage", listener);
        window.removeEventListener("nice-dice:local-player-updated", listener);
    };
}

const playerSnapshot = () => localStorage.getItem("nice-dice:player-id:v1") ?? "";

// The editor uses a stable local character ID. Network IDs distinguish each player's sheet.
function mapCard(card: BoardCard, playerId: string, local: boolean): BoardCard {
    const networkId = "character:" + playerId;
    const from = local ? networkId : CHARACTER_POCKET_ID;
    const to = local ? CHARACTER_POCKET_ID : networkId;
    return {
        ...card, ...(card.kind === "character" && card.id === from ? { playerId } : {}),
        id: card.id === from ? to : card.id,
        pocketedBy: card.pocketedBy === from ? to : card.pocketedBy,
    };
}

export function useSharedRoom(code: string, online: boolean) {
    const playerId = useSyncExternalStore(subscribePlayer, playerSnapshot, () => "");
    const [room, setRoom] = useState<PublicRoomState | null>(null);
    const roomRef = useRef<PublicRoomState | null>(null);
    const lastDrag = useRef(0);
    const [remoteDrags, setRemoteDrags] = useState<Record<string, { x: number; y: number }>>({});
    const timers = useRef(new Map<string, number>());
    const replace = useCallback((next: PublicRoomState) => {
        roomRef.current = next;
        setRoom(next);
    }, []);

    useEffect(() => {
        if (!online || !playerId) return;
        const dragTimers = timers.current;
        const applySheet = (change: SheetChange) => {
            const current = roomRef.current;
            if (!current || change.code !== code) return;
            // A newly joined player arrives as a card followed by their sheet.
            const player = current.players[change.playerId] ?? {
                id: change.playerId,
                role: "player" as const,
                lastSeen: Date.now(),
                sheet: change.sheet,
            };
            replace({
                ...current,
                players: { ...current.players, [change.playerId]: { ...player, sheet: change.sheet } },
            });
        };
        const applyCard = (change: CardChange) => {
            const current = roomRef.current;
            if (!current || change.code !== code) return;
            const cards = current.cards.filter((card) => card.id !== change.id);
            if (change.card) cards.push(change.card);
            replace({ ...current, cards });
            setRemoteDrags((previous) => {
                const next = { ...previous };
                delete next[change.id];
                return next;
            });
        };
        const applyDrag = (drag: DragPosition) => {
            if (drag.code !== code) return;
            setRemoteDrags((previous) => ({ ...previous, [drag.id]: { x: drag.x, y: drag.y } }));
            const old = timers.current.get(drag.id);
            if (old) window.clearTimeout(old);
            timers.current.set(drag.id, window.setTimeout(() => {
                setRemoteDrags((previous) => {
                    const next = { ...previous };
                    delete next[drag.id];
                    return next;
                });
                timers.current.delete(drag.id);
            }, 2000));
        };
        const applyPlayer = (change: PlayerChange) => {
            const current = roomRef.current;
            const player = current?.players[change.playerId];
            if (!current || !player || change.code !== code) return;
            replace({
                ...current,
                players: {
                    ...current.players,
                    [change.playerId]: { ...player, role: change.role, characterId: change.characterId },
                },
            });
        };
        const applySettings = (change: RoomSettingsChange) => {
            const current = roomRef.current;
            if (current && change.code === code) replace({
                ...current,
                settings: { ...current.settings, ...change.settings },
            });
        };
        const sendRole = () => {
            const current = roomRef.current;
            const player = current?.players[playerId];
            if (!current || !player) return;
            const role = localStorage.getItem("nice-dice:role:v1") === "gm" ? "gm" : "player";
            replace({ ...current, players: { ...current.players, [playerId]: { ...player, role } } });
            socket.emit("room:player", { code, playerId, role });
        };
        socket.on("room:card", applyCard);
        socket.on("room:sheet", applySheet);
        socket.on("room:drag", applyDrag);
        socket.on("room:player", applyPlayer);
        socket.on("room:settings", applySettings);
        window.addEventListener("nice-dice:role-updated", sendRole);
        socket.emit("room:state", code, (snapshot) => {
            if (!snapshot) return;
            replace(snapshot);
        });
        return () => {
            socket.off("room:card", applyCard);
            socket.off("room:sheet", applySheet);
            socket.off("room:drag", applyDrag);
            socket.off("room:player", applyPlayer);
            socket.off("room:settings", applySettings);
            window.removeEventListener("nice-dice:role-updated", sendRole);
            for (const timer of dragTimers.values()) window.clearTimeout(timer);
            dragTimers.clear();
        };
    }, [code, online, playerId, replace]);

    const saveSheet = useCallback((sheet: CharacterSheet) => {
        const current = roomRef.current;
        const player = current?.players[playerId];
        if (!current || !player) return;
        replace({ ...current, players: { ...current.players, [playerId]: { ...player, sheet } } });
        if (online) socket.emit("room:sheet", { code, playerId, sheet });
    }, [code, online, playerId, replace]);

    const saveRoomName = useCallback((name: string) => {
        const current = roomRef.current;
        if (!current || !online) return;
        const normalized = name.trim().slice(0, 60);
        replace({ ...current, settings: { ...current.settings, name: normalized } });
        socket.emit("room:settings", { code, settings: { name: normalized } });
    }, [code, online, replace]);

    const saveRoomPassword = useCallback((password: string) => {
        const current = roomRef.current;
        if (!current || !online) return;
        const normalized = password.trim();
        if (normalized !== "" && !/^\d{4}$/.test(normalized)) return;
        socket.emit("room:settings", { code, settings: { password: normalized } });
    }, [code, online]);

    const writeCards = useCallback((update: (current: BoardCard[]) => BoardCard[]) => {
        const current = roomRef.current;
        if (!current || !playerId) return;
        const local = current.cards.map((card) => mapCard(card, playerId, true));
        const previous = new Map(current.cards.map((card) => [card.id, card]));
        const player = current.players[playerId];
        const actor = player?.role === "gm" ? { name: "Мастер" } : {
            name: player?.sheet.name || "Персонаж", characterId: player?.characterId,
        };
        const next = update(local).map((card) => mapCard(card, playerId, false)).map((card) =>
            JSON.stringify(previous.get(card.id)) === JSON.stringify(card) ? card : { ...card, lastActor: actor },
        );
        replace({ ...current, cards: next });
        for (const card of next) {
            if (JSON.stringify(previous.get(card.id)) !== JSON.stringify(card)) socket.emit("room:card", {
                code,
                id: card.id,
                card,
            });
            previous.delete(card.id);
        }
        for (const id of previous.keys()) socket.emit("room:card", { code, id, card: null });
    }, [code, playerId, replace]);

    const sendDrag = useCallback((id: string, position: { x: number; y: number }) => {
        if (!online || !playerId || Date.now() - lastDrag.current < 40) return;
        lastDrag.current = Date.now();
        socket.volatile.emit("room:drag", {
            code,
            id: id === CHARACTER_POCKET_ID ? "character:" + playerId : id, ...position,
        });
    }, [code, online, playerId]);
    const cards = useMemo(() => room?.cards.map((card) => mapCard(card, playerId, true)) ?? [], [room, playerId]);
    const drags = useMemo(() => Object.fromEntries(Object.entries(remoteDrags).map(([id, position]) => [id === "character:" + playerId ? CHARACTER_POCKET_ID : id, position])), [remoteDrags, playerId]);
    const shared = useMemo(() => ({ cards, writeCards }), [cards, writeCards]);
    const sheet = room?.players[playerId]?.sheet ?? DEFAULT_CHARACTER;
    const sheetSource = useMemo(() => ({ sheet, save: saveSheet }), [sheet, saveSheet]);
    return {
        shared,
        ready: Boolean(room),
        playerId,
        players: room?.players ?? {},
        drags,
        sendDrag,
        sheetSource,
        roomName: room?.settings.name ?? "",
        roomPassword: "",
        saveRoomName,
        saveRoomPassword,
    };
}
