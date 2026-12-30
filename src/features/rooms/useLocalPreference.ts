"use client";

import { useCallback, useSyncExternalStore } from "react";

// Storage events cover other tabs. The custom event updates the current tab.
export function useLocalPreference(key: string, fallback: string) {
    const subscribe = useCallback((listener: () => void) => {
        const onStorage = (event: StorageEvent) => {
            if (!event.key || event.key === key) listener();
        };
        window.addEventListener("storage", onStorage);
        window.addEventListener(key, listener);
        return () => {
            window.removeEventListener("storage", onStorage);
            window.removeEventListener(key, listener);
        };
    }, [key]);
    const snapshot = useCallback(() => localStorage.getItem(key) ?? fallback, [key, fallback]);
    const value = useSyncExternalStore(subscribe, snapshot, () => fallback);
    const setValue = useCallback((next: string) => {
        localStorage.setItem(key, next);
        window.dispatchEvent(new Event(key));
    }, [key]);
    return [value, setValue] as const;
}

export function useLocalRoomName(roomCode: string) {
    return useLocalPreference("nice-dice:room-name:v1:" + roomCode, "");
}

