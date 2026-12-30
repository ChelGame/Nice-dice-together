"use client";

import { useCallback, useEffect, useState } from "react";
import type { RoomSession } from "@shared-types/game";
import { socket } from "@lib/socket";
import { getFreeRooms, joinServerRoom } from "./roomClient";

export function useRoomSession() {
    const [session, setSession] = useState<RoomSession>({ kind: "none" });

    const joinRoom = useCallback(async (rawCode: string, onlyIfFree = false, password?: string) => {
        const code = rawCode.replace(/\D/g, "").slice(0, 6);
        if (!/^\d{6}$/.test(code)) {
            setSession({ kind: "no-signal", reason: "not-found" });
            return { ok: false, message: "Некорректный код комнаты." };
        }
        if (code === "000000") {
            socket.disconnect();
            setSession({ kind: "test", code: "000000" });
            return { ok: true, message: "Тестовая комната подключена." };
        }

        setSession({ kind: "connecting", code });
        const result = await joinServerRoom(code, onlyIfFree, password);
        if (result.ok) setSession({ kind: "remote", code, connection: "online" });
        else if (result.code === "PASSWORD_REQUIRED") setSession({ kind: "password-required", code });
        else setSession({ kind: "no-signal", code, reason: result.code === "SERVER_UNAVAILABLE" ? "unavailable" : "not-found" });
        return { ok: result.ok, message: result.ok ? `Комната ${code} подключена.` : result.message };
    }, []);

    const joinRandomRoom = useCallback(async (): Promise<{ code?: string; message: string }> => {
        const codes = await getFreeRooms();
        if (!codes) return { message: "Сервер недоступен." };
        const free = codes.filter((code) => code !== "000000");
        if (!free.length) return { message: "Свободных комнат нет." };
        const code = free[Math.floor(Math.random() * free.length)];
        const joined = await joinRoom(code, true);
        return joined.ok ? { code, message: joined.message } : { message: joined.message };
    }, [joinRoom]);

    const checkSignal = useCallback(async () => {
        if (session.kind === "test") return { ok: true, message: "Тестовая комната доступна." };
        if (session.kind === "remote" || session.kind === "connecting" || session.kind === "no-signal") {
            if (session.code) return joinRoom(session.code);
        }
        return { ok: false, message: "Комната не выбрана." };
    }, [joinRoom, session]);

    useEffect(() => {
        if (session.kind !== "remote") return;
        const { code } = session;
        const onDisconnect = () => setSession((current) =>
            current.kind === "remote" && current.code === code ? { ...current, connection: "offline" } : current,
        );
        const onConnect = () => {
            void joinServerRoom(code).then((result) => {
                setSession((current) => {
                    if (current.kind !== "remote" || current.code !== code) return current;
                    return result.ok
                        ? { kind: "remote", code, connection: "online" }
                        : { kind: "no-signal", code, reason: result.code === "SERVER_UNAVAILABLE" ? "unavailable" : "not-found" };
                });
            });
        };
        const interval = window.setInterval(() => {
            void joinServerRoom(code).then((result) => {
                setSession((current) => {
                    if (current.kind !== "remote" || current.code !== code) return current;
                    return result.ok
                        ? { kind: "remote", code, connection: "online" }
                        : { kind: "no-signal", code, reason: result.code === "SERVER_UNAVAILABLE" ? "unavailable" : "not-found" };
                });
            });
        }, 60_000);
        socket.on("disconnect", onDisconnect);
        socket.on("connect", onConnect);
        return () => {
            window.clearInterval(interval);
            socket.off("disconnect", onDisconnect);
            socket.off("connect", onConnect);
        };
    }, [session]);

    return { session, joinRoom, joinRandomRoom, checkSignal };
}
