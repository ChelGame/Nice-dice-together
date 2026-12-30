"use client";

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { ActiveRoom, DiceSelection, GameActor, RollRecord } from "@shared-types/game";
import { socket } from "@lib/socket";
import { connectSocket, joinServerRoom, sendRollToServer } from "@features/rooms/roomClient";
import { createRollRecord } from "./dice";
import { getHistorySnapshot, getServerHistorySnapshot, loadOutbox, saveHistory, saveOutbox, subscribeToHistory } from "./storage";

export function useDiceRolls(activeRoom: ActiveRoom | null) {
    const history = useSyncExternalStore(subscribeToHistory, getHistorySnapshot, getServerHistorySnapshot);
    const outboxRef = useRef<RollRecord[]>([]);
    const flushInProgress = useRef(false);

    useEffect(() => {
        const storedOutbox = loadOutbox();
        outboxRef.current = storedOutbox;
    }, []);

    const commitHistory = useCallback((next: RollRecord[]) => {
        const limited = next.slice(0, 10);
        saveHistory(limited);
    }, []);

    const commitOutbox = useCallback((next: RollRecord[]) => {
        const limited = next.slice(-1_000);
        outboxRef.current = limited;
        saveOutbox(limited);
    }, []);

    const flushOutbox = useCallback(async (code: string) => {
        if (flushInProgress.current || !outboxRef.current.some((roll) => roll.roomCode === code)) return;
        flushInProgress.current = true;
        try {
            connectSocket();
            const joined = await joinServerRoom(code);
            if (!joined.ok) return;
            const pending = outboxRef.current;
            const pendingIds = new Set(pending.map((roll) => roll.id));
            const remaining: RollRecord[] = [];
            let blocked = false;
            for (const roll of pending) {
                if (roll.roomCode !== code) {
                    remaining.push(roll);
                    continue;
                }
                if (blocked) {
                    remaining.push(roll);
                    continue;
                }
                const result = await sendRollToServer(roll);
                if (!result?.accepted) {
                    remaining.push(roll);
                    blocked = true;
                }
            }
            const addedDuringFlush = outboxRef.current.filter((roll) => !pendingIds.has(roll.id));
            commitOutbox([...remaining, ...addedDuringFlush]);
        } finally {
            flushInProgress.current = false;
        }
    }, [commitOutbox]);

    const rollDice = useCallback(async (selection: DiceSelection[], actor?: GameActor) => {
        if (!activeRoom) return null;
        const record = createRollRecord(activeRoom.code, selection, actor);
        commitHistory([record, ...getHistorySnapshot()]);

        if (activeRoom.kind === "remote") {
            const response = await sendRollToServer(record);
            if (response === null) commitOutbox([...outboxRef.current, record]);
        }
        return record;
    }, [activeRoom, commitHistory, commitOutbox]);

    useEffect(() => {
        if (!activeRoom || activeRoom.kind !== "remote") return;
        const code = activeRoom.code;
        const mergeRolls = (incoming: RollRecord[]) => {
            const byId = new Map([...getHistorySnapshot(), ...incoming].map((roll) => [roll.id, roll]));
            saveHistory([...byId.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10));
        };
        const onRoll = (roll: RollRecord) => { if (roll.roomCode === code) mergeRolls([roll]); };
        socket.on("room:roll", onRoll);
        if (activeRoom.connection === "online") socket.emit("room:state", code, (room) => { if (room) mergeRolls(room.rolls); });
        const poll = () => {
            if (outboxRef.current.some((roll) => roll.roomCode === activeRoom.code)) {
                void flushOutbox(activeRoom.code);
            }
        };
        const interval = window.setInterval(poll, 60_000);
        const onConnect = () => {
            if (outboxRef.current.some((roll) => roll.roomCode === activeRoom.code)) void flushOutbox(activeRoom.code);
        };
        socket.on("connect", onConnect);
        if (outboxRef.current.some((roll) => roll.roomCode === activeRoom.code)) poll();
        return () => {
            window.clearInterval(interval);
            socket.off("connect", onConnect);
            socket.off("room:roll", onRoll);
        };
    }, [activeRoom, flushOutbox]);

    const visibleHistory = useMemo(
        () => activeRoom ? history.filter((roll) => roll.roomCode === activeRoom.code) : [],
        [activeRoom, history],
    );

    return { history: visibleHistory, rollDice };
}
