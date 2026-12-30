"use client";

import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import Image from "next/image";
import { ABILITIES, getLevelForExperience, type CharacterSheet } from "@features/character/character";
import type { CharacterBoardCard } from "./cardTypes";
import { BoardPocket, type PocketItem } from "./BoardPocket";
import styles from "./BoardCards.module.css";

type Props = {
    card: CharacterBoardCard;
    sheet: CharacterSheet;
    dragging: boolean;
    compact: boolean;
    masterView: boolean;
    draggingId?: string;
    pocketItems: PocketItem[];
    onDragStart: (event: ReactPointerEvent<HTMLButtonElement>, cardId: string, fromPocket: boolean) => void;
    onDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
};

// Other players' sheets are displayed separately from the local editable sheet.
export function SharedCharacterCard({ card, sheet, dragging, compact, masterView, draggingId, pocketItems, onDragStart, onDragMove, onDragEnd }: Props) {
    const [pocket, setPocket] = useState(false);
    const style = { "--card-x": `${card.x}px`, "--card-y": `${card.y}px`, opacity: compact ? 0 : undefined } as CSSProperties;
    return <article className={styles.masterCard + (dragging ? " " + styles.cardDragging : "")} style={style} data-board-interactive data-board-window data-board-dragging={dragging ? "" : undefined}>
        <header className={styles.cardHeader}>
            {masterView && <button type="button" className={styles.cardDragHandle} aria-label="Перетащить персонажа" onPointerDown={(event) => onDragStart(event, card.id, false)} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>⠿</button>}
            {sheet.avatarDataUrl ? <Image className={styles.sharedAvatar} src={sheet.avatarDataUrl} alt="Портрет персонажа" width={48} height={56} unoptimized /> : <span className={styles.sharedAvatarFallback} aria-hidden="true">♙</span>}
            <div><h2>{sheet.name || "Персонаж"}</h2><span>{[sheet.race, sheet.className, `Уровень ${getLevelForExperience(sheet.experience)}`].filter(Boolean).join(" · ")}</span></div>
        </header>
        {masterView && <nav className={styles.masterTabs}>
            <button type="button" aria-pressed={!pocket} onClick={() => setPocket(false)}>Лист</button>
            <button type="button" data-board-pocket={card.id} aria-pressed={pocket} onClick={() => setPocket(true)}>Карман{pocketItems.length ? ` · ${pocketItems.length}` : ""}</button>
        </nav>}
        {masterView && pocket ? <BoardPocket pocketId={card.id} items={pocketItems} draggingId={draggingId} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} /> : <>
            <div className={styles.mobQuickStats}><span>КД <b>{sheet.armorClass}</b></span><span>ХП <b>{sheet.hpCurrent}/{sheet.hpMax}</b></span><span>Скорость <b>{sheet.speed}</b></span></div>
            <div className={styles.mobAbilities}>{ABILITIES.map((ability) => <span key={ability.id}>{ability.short} <b>{sheet.abilities[ability.id]}</b></span>)}</div>
            <div className={styles.sharedBackground}><strong>Предыстория</strong><p>{sheet.background || "Не указана"}</p></div>
            {masterView && <div className={styles.sharedBackground}>
                <strong>Данные листа</strong>
                {[sheet.attacks, sheet.equipment, sheet.features, sheet.notes].filter(Boolean).map((text, index) => <p key={index}>{text}</p>)}
            </div>}
        </>}
    </article>;
}
