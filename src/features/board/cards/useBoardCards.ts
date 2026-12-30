"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { CHARACTER_POCKET_ID, type BoardCard, type MasterBoardCard, type NoteBoardCard, type PlayerRole } from "./cardTypes";
import type { BestiaryMob } from "./bestiary/bestiary";

const ROLE_KEY = "nice-dice:role:v1";
const PLAYER_KEY = "nice-dice:player-id:v1";
const CARD_STORAGE_PREFIX = "nice-dice:board-cards:v1:";

function makeId(prefix: string) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function getStoredCards(roomCode: string) {
    return localStorage.getItem(CARD_STORAGE_PREFIX + roomCode) ?? "[]";
}

function isStoredCard(value: unknown): value is BoardCard {
    if (!value || typeof value !== "object") return false;
    const card = value as Record<string, unknown>;
    if (typeof card.id !== "string" || !Number.isFinite(card.x) || !Number.isFinite(card.y)) return false;
    if (card.pocketedBy !== undefined && typeof card.pocketedBy !== "string") return false;
    if (card.kind === "character") return card.id === CHARACTER_POCKET_ID || (typeof card.playerId === "string" && card.id === "character:" + card.playerId);
    if (card.kind === "note") {
        return typeof card.title === "string" && typeof card.body === "string" && typeof card.ownerId === "string" &&
            typeof card.ownerLabel === "string" && (card.pocketedBy === undefined || typeof card.pocketedBy === "string");
    }
    if (card.kind === "mob") return typeof card.templateId === "string";
    if (card.kind === "master") return typeof card.title === "string" && typeof card.notes === "string" && typeof card.materials === "string";
    return false;
}

function parseCards(raw: string): BoardCard[] {
    try {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(isStoredCard);
    } catch {
        return [];
    }
}

function subscribeToStorageKey(key: string, eventName: string, onChange: () => void) {
    const handleStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) onChange();
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(eventName, onChange);
    return () => {
        window.removeEventListener("storage", handleStorage);
        window.removeEventListener(eventName, onChange);
    };
}

function getRoleSnapshot(): PlayerRole {
    return localStorage.getItem(ROLE_KEY) === "gm" ? "gm" : "player";
}

function getOwnerSnapshot() {
    return localStorage.getItem(PLAYER_KEY) ?? "local-player";
}

export function ensureOwnerId() {
    let ownerId = localStorage.getItem(PLAYER_KEY);
    if (!ownerId) {
        ownerId = "local-" + (globalThis.crypto?.randomUUID?.() ?? makeId("player"));
        localStorage.setItem(PLAYER_KEY, ownerId);
        window.dispatchEvent(new Event("nice-dice:local-player-updated"));
    }
    return ownerId;
}

export function useBoardCards(roomCode: string, shared?: { cards: BoardCard[]; writeCards: (update: (current: BoardCard[]) => BoardCard[]) => void }) {
    const cardsKey = CARD_STORAGE_PREFIX + roomCode;
    const cardsSnapshot = useCallback(() => getStoredCards(roomCode), [roomCode]);
    const cardsSubscribe = useCallback((onChange: () => void) => subscribeToStorageKey(cardsKey, "nice-dice:board-cards-updated", onChange), [cardsKey]);
    const storedCards = useSyncExternalStore(cardsSubscribe, cardsSnapshot, () => "[]");
    const localCards = useMemo(() => parseCards(storedCards), [storedCards]);
    const cards = shared?.cards ?? localCards;

    const roleSubscribe = useCallback((onChange: () => void) => subscribeToStorageKey(ROLE_KEY, "nice-dice:role-updated", onChange), []);
    const role = useSyncExternalStore<PlayerRole>(roleSubscribe, getRoleSnapshot, () => "player");
    const ownerSubscribe = useCallback((onChange: () => void) => subscribeToStorageKey(PLAYER_KEY, "nice-dice:local-player-updated", onChange), []);
    const ownerId = useSyncExternalStore(ownerSubscribe, getOwnerSnapshot, () => "local-player");

    const writeCards = useCallback((update: (current: BoardCard[]) => BoardCard[]) => {
        if (shared) { shared.writeCards(update); return; }
        const next = update(parseCards(getStoredCards(roomCode)));
        localStorage.setItem(cardsKey, JSON.stringify(next));
        window.dispatchEvent(new Event("nice-dice:board-cards-updated"));
    }, [cardsKey, roomCode, shared]);

    const changeRole = useCallback((nextRole: PlayerRole) => {
        localStorage.setItem(ROLE_KEY, nextRole);
        window.dispatchEvent(new Event("nice-dice:role-updated"));
    }, []);

    const addCard = useCallback((card: BoardCard) => writeCards((current) => [...current, card]), [writeCards]);
    const updateCard = useCallback((id: string, patch: Partial<BoardCard>) => {
        writeCards((current) => current.map((card) => card.id === id ? { ...card, ...patch } as BoardCard : card));
    }, [writeCards]);
    const removeCard = useCallback((id: string) => writeCards((current) => current.filter((card) => card.id !== id)), [writeCards]);

    const createNote = useCallback((x: number, y: number, authorName?: string, characterId?: string) => {
        const noteOwnerId = ensureOwnerId();
        const ownerName = role === "gm" ? "Мастер" : "Игрок";
        const card: NoteBoardCard = { id: makeId("note"), kind: "note", title: "Новая заметка", body: "", ownerId: noteOwnerId, ownerLabel: authorName || ownerName, authorCharacterId: characterId, x, y };
        addCard(card);
    }, [addCard, role]);

    const createMob = useCallback((mob: BestiaryMob, x: number, y: number) => {
        addCard({ id: makeId("mob"), kind: "mob", templateId: mob.id, x, y });
    }, [addCard]);

    const createCharacter = useCallback((x: number, y: number) => {
        writeCards((current) => current.some((card) => card.id === CHARACTER_POCKET_ID) ? current
            : [...current, { id: CHARACTER_POCKET_ID, kind: "character", x, y }]);
    }, [writeCards]);

    const createMasterCard = useCallback((x: number, y: number) => {
        const card: MasterBoardCard = { id: makeId("master"), kind: "master", title: "Рабочий стол мастера", notes: "", materials: "", x, y };
        addCard(card);
    }, [addCard]);

    return { cards, role, ownerId, changeRole, createCharacter, createNote, createMob, createMasterCard, updateCard, removeCard };
}
