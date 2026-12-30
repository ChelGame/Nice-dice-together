export type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha";
export type ProficiencyLevel = "none" | "proficient" | "expertise";
export type CoinKey = "copper" | "silver" | "gold" | "platinum";

export type CharacterSkill = {
    id: string;
    name: string;
    ability: AbilityKey;
    proficiency: ProficiencyLevel;
    bonus: string;
};

export type CharacterSheet = {
    name: string;
    avatarDataUrl: string;
    className: string;
    race: string;
    background: string;
    alignment: string;
    experience: string;
    abilities: Record<AbilityKey, string>;
    armorClass: string;
    hpCurrent: string;
    hpMax: string;
    hpTemp: string;
    initiative: string;
    speed: string;
    proficiencyBonus: string;
    hitDice: string;
    deathSavesSuccess: string;
    deathSavesFailure: string;
    passivePerception: string;
    savingThrows: string;
    skills: CharacterSkill[];
    armorWeapons: string;
    toolsLanguages: string;
    bonuses: string;
    attacks: string;
    equipment: string;
    currencyNotes: string;
    coins: Record<CoinKey, string>;
    currencyRates: {
        copperPerSilver: string;
        silverPerGold: string;
        goldPerPlatinum: string;
    };
    inspiration: boolean;
    exhaustion: string;
    features: string;
    spellcastingAbility: string;
    spellSaveDC: string;
    spellAttackBonus: string;
    spells: string;
    notes: string;
};

// PDF adapters may only recognize part of a sheet. Keep nested maps partial so applying
// an import updates fields that were found and leaves the rest of the player's card intact.
export type CharacterSheetPatch = Omit<Partial<CharacterSheet>, "abilities" | "coins" | "currencyRates"> & {
    abilities?: Partial<CharacterSheet["abilities"]>;
    coins?: Partial<CharacterSheet["coins"]>;
    currencyRates?: Partial<CharacterSheet["currencyRates"]>;
};

export type CharacterField = Exclude<keyof CharacterSheet, "avatarDataUrl" | "abilities" | "skills" | "coins" | "currencyRates" | "inspiration">;

export const ABILITIES: { id: AbilityKey; short: string; full: string }[] = [
    { id: "str", short: "СИЛ", full: "Сила · STR" },
    { id: "dex", short: "ЛОВ", full: "Ловкость · DEX" },
    { id: "con", short: "ТЕЛ", full: "Телосложение · CON" },
    { id: "int", short: "ИНТ", full: "Интеллект · INT" },
    { id: "wis", short: "МДР", full: "Мудрость · WIS" },
    { id: "cha", short: "ХАР", full: "Харизма · CHA" },
];

export const SKILL_DEFAULTS: CharacterSkill[] = [
    { id: "athletics", name: "Атлетика", ability: "str", proficiency: "none", bonus: "" },
    { id: "acrobatics", name: "Акробатика", ability: "dex", proficiency: "none", bonus: "" },
    { id: "sleight-of-hand", name: "Ловкость рук", ability: "dex", proficiency: "none", bonus: "" },
    { id: "stealth", name: "Скрытность", ability: "dex", proficiency: "none", bonus: "" },
    { id: "arcana", name: "Магия", ability: "int", proficiency: "none", bonus: "" },
    { id: "history", name: "История", ability: "int", proficiency: "none", bonus: "" },
    { id: "investigation", name: "Анализ", ability: "int", proficiency: "none", bonus: "" },
    { id: "nature", name: "Природа", ability: "int", proficiency: "none", bonus: "" },
    { id: "religion", name: "Религия", ability: "int", proficiency: "none", bonus: "" },
    { id: "animal-handling", name: "Уход за животными", ability: "wis", proficiency: "none", bonus: "" },
    { id: "insight", name: "Проницательность", ability: "wis", proficiency: "none", bonus: "" },
    { id: "medicine", name: "Медицина", ability: "wis", proficiency: "none", bonus: "" },
    { id: "perception", name: "Восприятие", ability: "wis", proficiency: "none", bonus: "" },
    { id: "survival", name: "Выживание", ability: "wis", proficiency: "none", bonus: "" },
    { id: "deception", name: "Обман", ability: "cha", proficiency: "none", bonus: "" },
    { id: "intimidation", name: "Запугивание", ability: "cha", proficiency: "none", bonus: "" },
    { id: "performance", name: "Выступление", ability: "cha", proficiency: "none", bonus: "" },
    { id: "persuasion", name: "Убеждение", ability: "cha", proficiency: "none", bonus: "" },
];

export const XP_THRESHOLDS = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000] as const;

export function sanitizeInteger(value: string, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): string {
    const normalized = value.trim();
    if (!normalized || !/^\d*(?:\.\d*)?$/.test(normalized) || normalized === ".") return "";
    const parsed = Number(normalized);
    return String(Math.min(maximum, Math.max(minimum, Number.isFinite(parsed) ? Math.trunc(parsed) : minimum)));
}

export function getLevelForExperience(experience: string | number): number {
    const xp = Math.max(0, Number(experience) || 0);
    let level = 1;
    for (let index = 1; index < XP_THRESHOLDS.length; index += 1) {
        if (xp < XP_THRESHOLDS[index]) break;
        level = index + 1;
    }
    return level;
}

export const DEFAULT_CHARACTER: CharacterSheet = {
    name: "Новый персонаж",
    avatarDataUrl: "",
    className: "",
    race: "",
    background: "",
    alignment: "",
    experience: "0",
    abilities: { str: "10", dex: "10", con: "10", int: "10", wis: "10", cha: "10" },
    armorClass: "10",
    hpCurrent: "10",
    hpMax: "10",
    hpTemp: "0",
    initiative: "+0",
    speed: "30 фт",
    proficiencyBonus: "+2",
    hitDice: "1d8",
    deathSavesSuccess: "0",
    deathSavesFailure: "0",
    passivePerception: "10",
    savingThrows: "",
    skills: SKILL_DEFAULTS,
    armorWeapons: "",
    toolsLanguages: "",
    bonuses: "",
    attacks: "",
    equipment: "",
    currencyNotes: "",
    coins: { copper: "0", silver: "0", gold: "0", platinum: "0" },
    currencyRates: { copperPerSilver: "10", silverPerGold: "10", goldPerPlatinum: "10" },
    inspiration: false,
    exhaustion: "0",
    features: "",
    spellcastingAbility: "",
    spellSaveDC: "",
    spellAttackBonus: "",
    spells: "",
    notes: "",
};

const STORAGE_KEY = "nice-dice:character-sheet:v1";
const CHANGE_EVENT = "nice-dice:character-sheet-updated";
const TEXT_FIELDS: CharacterField[] = [
    "name", "className", "race", "background", "alignment", "experience", "armorClass", "hpCurrent", "hpMax", "hpTemp",
    "initiative", "speed", "proficiencyBonus", "hitDice", "deathSavesSuccess", "deathSavesFailure", "passivePerception",
    "savingThrows", "armorWeapons", "toolsLanguages", "bonuses", "attacks", "currencyNotes", "exhaustion", "features",
    "spellcastingAbility", "spellSaveDC", "spellAttackBonus", "spells", "notes",
];
const ABILITY_KEYS: AbilityKey[] = ["str", "dex", "con", "int", "wis", "cha"];
const COIN_KEYS: CoinKey[] = ["copper", "silver", "gold", "platinum"];
const PROFICIENCY_LEVELS: ProficiencyLevel[] = ["none", "proficient", "expertise"];

function isObject(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function legacyClassName(value: unknown): string {
    if (typeof value !== "string") return "";
    return value.split(/\s+[—–-]\s+|\s+\/\s+/)[0]?.trim() ?? "";
}

function normalizeSkills(value: unknown): CharacterSkill[] {
    if (!Array.isArray(value)) return SKILL_DEFAULTS.map((skill) => ({ ...skill }));
    const savedById = new Map(value.filter(isObject).map((skill) => [String(skill.id), skill]));
    const standard = SKILL_DEFAULTS.map((base) => {
        const saved = savedById.get(base.id);
        return {
            ...base,
            proficiency: PROFICIENCY_LEVELS.includes(saved?.proficiency as ProficiencyLevel) ? saved?.proficiency as ProficiencyLevel : base.proficiency,
            bonus: typeof saved?.bonus === "string" ? saved.bonus : base.bonus,
        };
    });
    const custom = value.filter(isObject).filter((skill) => typeof skill.id === "string" && typeof skill.name === "string" && !SKILL_DEFAULTS.some((base) => base.id === skill.id)).map((skill) => ({
        id: skill.id as string,
        name: skill.name as string,
        ability: ABILITY_KEYS.includes(skill.ability as AbilityKey) ? skill.ability as AbilityKey : "str",
        proficiency: PROFICIENCY_LEVELS.includes(skill.proficiency as ProficiencyLevel) ? skill.proficiency as ProficiencyLevel : "none",
        bonus: typeof skill.bonus === "string" ? skill.bonus : "",
    }));
    return [...standard, ...custom];
}

function readCharacter(): CharacterSheet {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_CHARACTER;
        const value: unknown = JSON.parse(raw);
        if (!isObject(value)) return DEFAULT_CHARACTER;
        const saved = value as Partial<CharacterSheet> & { classLevel?: unknown; currency?: unknown };
        const fields = Object.fromEntries(TEXT_FIELDS.map((key) => {
            const valueForField = key === "className" && typeof saved.className !== "string" ? legacyClassName(saved.classLevel) : saved[key];
            const fallback = DEFAULT_CHARACTER[key];
            return [key, typeof valueForField === "string" ? valueForField : fallback];
        })) as Pick<CharacterSheet, CharacterField>;
        fields.experience = sanitizeInteger(fields.experience, 0, 999_999_999) || "0";
        fields.exhaustion = sanitizeInteger(fields.exhaustion, 0, 6) || "0";
        if (typeof saved.currencyNotes !== "string" && typeof saved.currency === "string") fields.currencyNotes = saved.currency;
        const savedAbilities: Record<string, unknown> = isObject(saved.abilities) ? saved.abilities : {};
        const abilities = Object.fromEntries(ABILITY_KEYS.map((key) => [key, typeof savedAbilities[key] === "string" ? sanitizeInteger(savedAbilities[key], 1, 30) || DEFAULT_CHARACTER.abilities[key] : DEFAULT_CHARACTER.abilities[key]])) as CharacterSheet["abilities"];
        const savedCoins: Record<string, unknown> = isObject(saved.coins) ? saved.coins : {};
        const coins = Object.fromEntries(COIN_KEYS.map((key) => [key, typeof savedCoins[key] === "string" ? sanitizeInteger(savedCoins[key], 0, 999_999_999) || "0" : DEFAULT_CHARACTER.coins[key]])) as CharacterSheet["coins"];
        const savedRates: Record<string, unknown> = isObject(saved.currencyRates) ? saved.currencyRates : {};
        const currencyRates = {
            copperPerSilver: typeof savedRates.copperPerSilver === "string" ? sanitizeInteger(savedRates.copperPerSilver, 1, 9999) || "10" : DEFAULT_CHARACTER.currencyRates.copperPerSilver,
            silverPerGold: typeof savedRates.silverPerGold === "string" ? sanitizeInteger(savedRates.silverPerGold, 1, 9999) || "10" : DEFAULT_CHARACTER.currencyRates.silverPerGold,
            goldPerPlatinum: typeof savedRates.goldPerPlatinum === "string" ? sanitizeInteger(savedRates.goldPerPlatinum, 1, 9999) || "10" : DEFAULT_CHARACTER.currencyRates.goldPerPlatinum,
        };
        const legacySkills = value.skills;
        const legacySkillNotes = typeof legacySkills === "string" && legacySkills.trim() ? `Старые заметки о навыках:\n${legacySkills.trim()}` : "";
        const notes = [fields.notes, legacySkillNotes].filter(Boolean).join("\n\n");
        const avatarDataUrl = typeof saved.avatarDataUrl === "string" && saved.avatarDataUrl.startsWith("data:image/") && saved.avatarDataUrl.length <= 1_500_000
            ? saved.avatarDataUrl
            : "";
        return {
            ...DEFAULT_CHARACTER,
            ...fields,
            avatarDataUrl,
            notes,
            abilities,
            skills: normalizeSkills(saved.skills),
            coins,
            currencyRates,
            inspiration: typeof saved.inspiration === "boolean" ? saved.inspiration : false,
        };
    } catch {
        return DEFAULT_CHARACTER;
    }
}

let characterSnapshot: CharacterSheet | undefined;

export function getCharacterSnapshot() {
    if (typeof window === "undefined") return DEFAULT_CHARACTER;
    if (!characterSnapshot) characterSnapshot = readCharacter();
    return characterSnapshot;
}

export function getServerCharacterSnapshot() {
    return DEFAULT_CHARACTER;
}

export function saveCharacterSheet(sheet: CharacterSheet) {
    characterSnapshot = sheet;
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sheet));
    } catch {
        // Keep the in-memory copy when browser storage is unavailable.
    }
    if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeToCharacterSheet(onChange: () => void) {
    if (typeof window === "undefined") return () => undefined;
    const onStorage = (event: StorageEvent) => {
        if (event.key !== null && event.key !== STORAGE_KEY) return;
        characterSnapshot = readCharacter();
        onChange();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(CHANGE_EVENT, onChange);
    };
}
