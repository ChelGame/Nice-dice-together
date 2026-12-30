"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { DEFAULT_CHARACTER, type CharacterSheet } from "@features/character/character";

// Test-room sheets have their own storage and never inherit the standalone local sheet.
export function useLocalRoomSheet(code: string) {
    const key = "nice-dice:room-sheet:v1:" + code;
    const subscribe = useCallback((listener: () => void) => {
        const onStorage = (event: StorageEvent) => { if (!event.key || event.key === key) listener(); };
        window.addEventListener("storage", onStorage);
        window.addEventListener(key, listener);
        return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(key, listener); };
    }, [key]);
    const snapshot = useCallback(() => localStorage.getItem(key) ?? "", [key]);
    const raw = useSyncExternalStore(subscribe, snapshot, () => "");
    const sheet = useMemo((): CharacterSheet => {
        if (!raw) return DEFAULT_CHARACTER;
        try { return JSON.parse(raw) as CharacterSheet; } catch { return DEFAULT_CHARACTER; }
    }, [raw]);
    const save = useCallback((next: CharacterSheet) => {
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new Event(key));
    }, [key]);
    return useMemo(() => ({ sheet, save }), [sheet, save]);
}
