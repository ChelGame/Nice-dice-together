"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import type { ActiveRoom } from "@shared-types/game";
import { useDiceRolls } from "@features/dice/useDiceRolls";
import { useRoomSession } from "@features/rooms/useRoomSession";
import { useRoomTitle } from "@features/rooms/useRoomTitle";
import { DisplayScreen } from "./components/DisplayScreen";
import { MonitorControls } from "./components/MonitorControls";
import { MonitorHeader } from "./components/MonitorHeader";
import { RoomCodePanel } from "./components/RoomCodePanel";

type Theme = "red" | "amber" | "green";
const themes: Theme[] = ["red", "amber", "green"];
const themeNames: Record<Theme, string> = { red: "красная", amber: "янтарная", green: "зелёная" };

function updateRoomQuery(code: string) {
    const url = new URL(window.location.href);
    url.searchParams.set("room", code);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    window.dispatchEvent(new Event("nice-dice:room-query-updated"));
}

function subscribeToRoomQuery(onChange: () => void) {
    window.addEventListener("popstate", onChange);
    window.addEventListener("nice-dice:room-query-updated", onChange);
    return () => {
        window.removeEventListener("popstate", onChange);
        window.removeEventListener("nice-dice:room-query-updated", onChange);
    };
}

function getRoomQuerySnapshot() {
    const code = new URLSearchParams(window.location.search).get("room");
    return code && /^\d{6}$/.test(code) ? code : "000000";
}

function getServerRoomQuerySnapshot() {
    return "000000";
}

export function MonitorExperience() {
    const [powerOn, setPowerOn] = useState(false);
    const [themeIndex, setThemeIndex] = useState(0);
    const [message, setMessage] = useState("");
    const roomCode = useSyncExternalStore(subscribeToRoomQuery, getRoomQuerySnapshot, getServerRoomQuerySnapshot);
    const digits = roomCode.split("");
    const { session, joinRoom, joinRandomRoom, checkSignal } = useRoomSession();
    const activeRoom = useMemo<ActiveRoom | null>(() => {
        if (session.kind === "test") return { kind: "test", code: "000000" };
        if (session.kind === "remote") return { kind: "remote", code: session.code, connection: session.connection };
        return null;
    }, [session]);
    const roomTitle = useRoomTitle(activeRoom);
    const { history, rollDice } = useDiceRolls(activeRoom);
    const theme = themes[themeIndex];
    const connect = async (code: string) => {
        const result = await joinRoom(code);
        setMessage(result.message);
    };
    const randomRoom = async () => {
        const result = await joinRandomRoom();
        if (result.code) updateRoomQuery(result.code);
        setMessage(result.message);
    };
    const signal = async () => setMessage((await checkSignal()).message);
    const submitPassword = async (password: string) => {
        if (session.kind !== "password-required") return;
        const result = await joinRoom(session.code, false, password);
        setMessage(result.message);
    };

    const changeDigit = useCallback((index: number, value: string) => {
        const digit = value.replace(/\D/g, "").slice(-1) || "0";
        const next = digits.map((item, i) => i === index ? digit : item);
        updateRoomQuery(next.join(""));
    }, [digits]);

    const stepDigit = useCallback((index: number, amount: number) => {
        const next = digits.map((item, i) => i === index ? String((Number(item || "0") + amount + 10) % 10) : item);
        updateRoomQuery(next.join(""));
    }, [digits]);

    return (
        <main className={`monitor-shell theme-${theme}`}>
            <MonitorHeader roomName={roomTitle} />
            <div className="monitor-main">
                <RoomCodePanel digits={digits} onDigitChange={changeDigit} onStep={stepDigit} onConnect={(code) => void connect(code)} onRandom={() => void randomRoom()} />
                <DisplayScreen isOn={powerOn} session={session} activeRoom={activeRoom} history={history} onRoll={rollDice} onPasswordSubmit={(password) => void submitPassword(password)} />
            </div>
            <MonitorControls
                isOn={powerOn}
                theme={theme}
                themeName={themeNames[theme]}
                message={message}
                onPower={() => setPowerOn((current) => !current)}
                onCheckSignal={() => void signal()}
                onCycleTheme={() => setThemeIndex((current) => (current + 1) % themes.length)}
            />
        </main>
    );
}
