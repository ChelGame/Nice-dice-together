import type { RollRecord } from "@shared-types/game";
import { isRollRecord } from "./dice";

const HISTORY_KEY = "nice-dice:roll-history:v1";
const OUTBOX_KEY = "nice-dice:roll-outbox:v1";
export const HISTORY_LIMIT = 10;
export const OUTBOX_LIMIT = 1_000;
const HISTORY_EVENT = "nice-dice:history-updated";
const EMPTY_HISTORY: RollRecord[] = [];
let historySnapshot: RollRecord[] | undefined;

function readList(key: string): RollRecord[] {
    try {
        const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
        return Array.isArray(value) ? value.filter(isRollRecord) : [];
    } catch {
        return [];
    }
}

export function loadHistory() {
    return readList(HISTORY_KEY).slice(0, HISTORY_LIMIT);
}

export function saveHistory(records: RollRecord[]) {
    historySnapshot = records.slice(0, HISTORY_LIMIT);
    try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(historySnapshot));
    } catch {
        // Storage can be unavailable in private browsing or when quota is exhausted.
    }
    if (typeof window !== "undefined") window.dispatchEvent(new Event(HISTORY_EVENT));
}

export function getHistorySnapshot() {
    if (typeof window === "undefined") return EMPTY_HISTORY;
    if (!historySnapshot) historySnapshot = loadHistory();
    return historySnapshot;
}

export function getServerHistorySnapshot() {
    return EMPTY_HISTORY;
}

export function subscribeToHistory(onChange: () => void) {
    if (typeof window === "undefined") return () => undefined;
    const onStorage = (event: StorageEvent) => {
        if (event.key !== null && event.key !== HISTORY_KEY) return;
        historySnapshot = loadHistory();
        onChange();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(HISTORY_EVENT, onChange);
    return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(HISTORY_EVENT, onChange);
    };
}

export function loadOutbox() {
    return readList(OUTBOX_KEY).slice(-OUTBOX_LIMIT);
}

export function saveOutbox(records: RollRecord[]) {
    try {
        window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(records.slice(-OUTBOX_LIMIT)));
    } catch {
        // Storage can be unavailable in private browsing or when quota is exhausted.
    }
}
