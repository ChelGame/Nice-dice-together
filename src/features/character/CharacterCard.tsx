"use client";

import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { AbilityKey, CharacterField, CharacterSheet, CharacterSheetPatch, CharacterSkill, CoinKey } from "./character";
import { CharacterAvatar } from "./CharacterAvatar";
import { CharacterField as Field } from "./components/CharacterField";
import { CharacterPdfTools } from "@features/character-pdf/CharacterPdfTools";
import { CharacterOverviewTab } from "./components/CharacterOverviewTab";
import { CharacterCharacteristicsTab } from "./components/CharacterCharacteristicsTab";
import { CharacterCombatTab } from "./components/CharacterCombatTab";
import { CharacterGearTab } from "./components/CharacterGearTab";
import { CharacterDetailsTab } from "./components/CharacterDetailsTab";
import { BoardPocket, type PocketItem } from "@features/board/cards/BoardPocket";
import styles from "./CharacterCard.module.css";

type Tab = "overview" | "characteristics" | "combat" | "gear" | "details" | "pocket";

type Props = {
    character: CharacterSheet;
    onFieldChange: (field: CharacterField, value: string) => void;
    onAbilityChange: (ability: AbilityKey, value: string) => void;
    onSkillChange: (id: string, patch: Partial<CharacterSkill>) => void;
    onSkillAdd: (ability: AbilityKey) => void;
    onSkillRemove: (id: string) => void;
    onCoinsChange: (key: CoinKey, value: string) => void;
    onCoinBalancesChange: (coins: CharacterSheet["coins"]) => void;
    onCurrencyRateChange: (key: keyof CharacterSheet["currencyRates"], value: string) => void;
    onInspirationChange: (value: boolean) => void;
    onAvatarChange: (value: string) => void;
    onCharacterImport: (character: CharacterSheetPatch) => void;
    onDragStart: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    dragging: boolean;
    style: CSSProperties;
    boardWindow?: boolean;
    pocketItems: PocketItem[];
    draggingId?: string;
    compact?: boolean;
    pocketId: string;
    onPocketDragStart: (event: ReactPointerEvent<HTMLButtonElement>, cardId: string, fromPocket: boolean) => void;
    onPocketDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onPocketDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
};

// Each tab has one responsibility; fields that share the same value only render once.
const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Обзор" },
    { id: "characteristics", label: "Характеристики" },
    { id: "combat", label: "Бой" },
    { id: "gear", label: "Снаряжение" },
    { id: "details", label: "Черты / магия" },
    { id: "pocket", label: "Карман" },
];

export function CharacterCard({
    character,
    onFieldChange,
    onAbilityChange,
    onSkillChange,
    onSkillAdd,
    onSkillRemove,
    onCoinsChange,
    onCoinBalancesChange,
    onCurrencyRateChange,
    onInspirationChange,
    onAvatarChange,
    onCharacterImport,
    onDragStart,
    onDragMove,
    onDragEnd,
    dragging,
    style,
    boardWindow = true,
    pocketItems,
    draggingId,
    compact,
    pocketId,
    onPocketDragStart,
    onPocketDragMove,
    onPocketDragEnd,
}: Props) {
    const [tab, setTab] = useState<Tab>("overview");

    return (
        <article className={`${styles.card} ${dragging ? styles.dragging : ""}`} data-board-interactive data-board-window={boardWindow ? "" : undefined} data-board-dragging={dragging ? "" : undefined} style={{ ...style, opacity: compact ? 0 : undefined }} aria-label="Карточка персонажа">
            <header className={styles.cardHeader}>
                <button
                    className={styles.dragHandle}
                    type="button"
                    aria-label="Перетащить карточку персонажа"
                    onPointerDown={onDragStart}
                    onPointerMove={onDragMove}
                    onPointerUp={onDragEnd}
                    onPointerCancel={onDragEnd}
                >
                    <span aria-hidden="true">⠿</span>
                    <span>ЛИСТ ПЕРСОНАЖА</span>
                    <i aria-hidden="true">⋮⋮</i>
                </button>
                <div className={styles.identityRow}>
                    <CharacterAvatar value={character.avatarDataUrl} onChange={onAvatarChange} />
                    <div className={styles.identityDetails}>
                        <input
                            className={styles.characterName}
                            aria-label="Имя персонажа"
                            value={character.name}
                            onChange={(event) => onFieldChange("name", event.target.value)}
                        />
                        <div className={styles.identityGrid}>
                            <Field label="Класс" value={character.className} onChange={(value) => onFieldChange("className", value)} />
                            <Field label="Раса" value={character.race} onChange={(value) => onFieldChange("race", value)} />
                        </div>
                    </div>
                </div>
                <CharacterPdfTools character={character} onImport={onCharacterImport} />
            </header>

            <nav className={styles.tabs} aria-label="Разделы карточки">
                {tabs.map((item) => (
                    <button key={item.id} type="button" data-board-pocket={item.id === "pocket" ? pocketId : undefined} className={tab === item.id ? styles.activeTab : ""} aria-pressed={tab === item.id} onClick={() => setTab(item.id)}>
                        {item.label}{item.id === "pocket" && pocketItems.length > 0 ? " · " + pocketItems.length : ""}
                    </button>
                ))}
            </nav>

            <div className={styles.cardBody}>
                {tab === "overview" && <CharacterOverviewTab character={character} onFieldChange={onFieldChange} onInspirationChange={onInspirationChange} />}
                {tab === "characteristics" && (
                    <CharacterCharacteristicsTab
                        character={character}
                        onFieldChange={onFieldChange}
                        onAbilityChange={onAbilityChange}
                        onSkillChange={onSkillChange}
                        onSkillAdd={onSkillAdd}
                        onSkillRemove={onSkillRemove}
                    />
                )}
                {tab === "combat" && <CharacterCombatTab character={character} onFieldChange={onFieldChange} />}
                {tab === "gear" && (
                    <CharacterGearTab
                        character={character}
                        onFieldChange={onFieldChange}
                        onCoinsChange={onCoinsChange}
                        onCoinBalancesChange={onCoinBalancesChange}
                        onCurrencyRateChange={onCurrencyRateChange}
                    />
                )}
                {tab === "details" && <CharacterDetailsTab character={character} onFieldChange={onFieldChange} />}
                {tab === "pocket" && <BoardPocket pocketId={pocketId} items={pocketItems} draggingId={draggingId} onDragStart={onPocketDragStart} onDragMove={onPocketDragMove} onDragEnd={onPocketDragEnd} />}
            </div>
        </article>
    );
}
