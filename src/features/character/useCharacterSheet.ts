"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
    getCharacterSnapshot,
    getServerCharacterSnapshot,
    saveCharacterSheet,
    subscribeToCharacterSheet,
    sanitizeInteger,
    type AbilityKey,
    type CharacterSkill,
    type CharacterSheetPatch,
    type CoinKey,
    type CharacterField,
    type CharacterSheet,
} from "./character";

export type CharacterSheetSource = { sheet: CharacterSheet; save: (sheet: CharacterSheet) => void };

export function useCharacterSheet(source?: CharacterSheetSource) {
    const localCharacter = useSyncExternalStore(subscribeToCharacterSheet, getCharacterSnapshot, getServerCharacterSnapshot);
    const character = source?.sheet ?? localCharacter;

    const read = useCallback(() => source?.sheet ?? getCharacterSnapshot(), [source]);
    const save = useCallback((sheet: CharacterSheet) => source ? source.save(sheet) : saveCharacterSheet(sheet), [source]);

    const updateField = useCallback((field: CharacterField, value: string) => {
        save({ ...read(), [field]: value });
    }, [read, save]);

    const updateAbility = useCallback((ability: AbilityKey, value: string) => {
        const current = read();
        save({ ...current, abilities: { ...current.abilities, [ability]: value } });
    }, [read, save]);

    const updateSkill = useCallback((id: string, patch: Partial<CharacterSkill>) => {
        const current = read();
        save({
            ...current,
            skills: current.skills.map((skill) => skill.id === id ? { ...skill, ...patch } : skill),
        });
    }, [read, save]);

    const addSkill = useCallback((ability: AbilityKey) => {
        const current = read();
        const skill: CharacterSkill = { id: `custom-${crypto.randomUUID()}`, name: "Новый навык", ability, proficiency: "none", bonus: "" };
        save({ ...current, skills: [...current.skills, skill] });
    }, [read, save]);

    const removeSkill = useCallback((id: string) => {
        const current = read();
        save({ ...current, skills: current.skills.filter((skill) => skill.id !== id) });
    }, [read, save]);

    const updateCoins = useCallback((key: CoinKey, value: string) => {
        const current = read();
        save({ ...current, coins: { ...current.coins, [key]: value } });
    }, [read, save]);

    const updateCoinBalances = useCallback((coins: CharacterSheet["coins"]) => {
        save({ ...read(), coins });
    }, [read, save]);

    const updateCurrencyRate = useCallback((key: keyof CharacterSheet["currencyRates"], value: string) => {
        const current = read();
        save({ ...current, currencyRates: { ...current.currencyRates, [key]: value } });
    }, [read, save]);

    const updateInspiration = useCallback((value: boolean) => {
        save({ ...read(), inspiration: value });
    }, [read, save]);

    const updateAvatar = useCallback((avatarDataUrl: string) => {
        save({ ...read(), avatarDataUrl });
    }, [read, save]);

    const applyCharacterImport = useCallback((imported: CharacterSheetPatch) => {
        const current = read();
        const safeImported: CharacterSheetPatch = { ...imported };
        const numericLimits: Partial<Record<CharacterField, [number, number]>> = {
            experience: [0, 999_999_999],
            armorClass: [0, 99],
            hpCurrent: [0, 9999],
            hpMax: [0, 9999],
            hpTemp: [0, 9999],
            deathSavesSuccess: [0, 3],
            deathSavesFailure: [0, 3],
            passivePerception: [0, 99],
            exhaustion: [0, 6],
        };
        for (const field of Object.keys(numericLimits) as CharacterField[]) {
            const bounds = numericLimits[field];
            const value = safeImported[field];
            if (!bounds || typeof value !== "string" || !value.trim()) continue;
            const compact = value.replace(/[\s,\u00a0]/g, "");
            if (!/^\d+$/.test(compact)) {
                delete safeImported[field];
                continue;
            }
            safeImported[field] = sanitizeInteger(compact, bounds[0], bounds[1]) as never;
        }
        const abilities: Partial<Record<AbilityKey, string>> = {};
        for (const [ability, value] of Object.entries(imported.abilities ?? {}) as [AbilityKey, string][]) {
            const normalized = sanitizeInteger(value.replace(/[\s,\u00a0]/g, ""), 1, 30);
            if (normalized) abilities[ability] = normalized;
        }
        const coins: Partial<CharacterSheet["coins"]> = {};
        for (const [coin, value] of Object.entries(imported.coins ?? {}) as [keyof CharacterSheet["coins"], string][]) {
            const normalized = sanitizeInteger(value.replace(/[\s,\u00a0]/g, ""), 0, 999_999_999);
            if (normalized) coins[coin] = normalized;
        }
        const importedSkills = imported.skills ?? [];
        const importedSkillIds = new Set(importedSkills.map((skill) => skill.id));
        const currentSkills = new Map(current.skills.map((skill) => [skill.id, skill]));
        const skills = imported.skills
            ? [
                ...current.skills.filter((skill) => !importedSkillIds.has(skill.id)),
                ...importedSkills.map((skill) => ({ ...currentSkills.get(skill.id), ...skill })),
            ]
            : current.skills;
        save({
            ...current,
            ...safeImported,
            abilities: { ...current.abilities, ...abilities },
            skills,
            coins: { ...current.coins, ...coins },
            currencyRates: { ...current.currencyRates, ...safeImported.currencyRates },
        });
    }, [read, save]);

    return { character, updateField, updateAbility, updateSkill, addSkill, removeSkill, updateCoins, updateCoinBalances, updateCurrencyRate, updateInspiration, updateAvatar, applyCharacterImport };
}
