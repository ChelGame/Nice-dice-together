"use client";

import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { MasterBoardCard } from "./cardTypes";
import { BoardPocket, type PocketItem } from "./BoardPocket";
import styles from "./BoardCards.module.css";

type Props = {
    card: MasterBoardCard;
    isDragging: boolean;
    pocketItems: PocketItem[];
    draggingId?: string;
    compact?: boolean;
    onChange: (patch: Partial<MasterBoardCard>) => void;
    onRemove: () => void;
    onDragStart: (event: ReactPointerEvent<HTMLButtonElement>, cardId: string, fromPocket: boolean) => void;
    onDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
};

export function MasterWorkspaceCard({ card, isDragging, pocketItems, draggingId, compact, onChange, onRemove, onDragStart, onDragMove, onDragEnd }: Props) {
    const [tab, setTab] = useState<"workspace" | "pocket">("workspace");
    const style = { "--card-x": String(card.x) + "px", "--card-y": String(card.y) + "px" } as CSSProperties & { "--card-x": string; "--card-y": string };
    return (
        <article className={styles.masterCard + (isDragging ? " " + styles.cardDragging : "")} data-board-interactive data-board-window data-board-dragging={isDragging ? "" : undefined} style={{ ...style, opacity: compact ? 0 : undefined }} aria-label="Рабочая карточка мастера">
            <header className={styles.cardHeader}>
                <button className={styles.cardDragHandle} type="button" aria-label="Перетащить рабочую карточку мастера" onPointerDown={(event) => onDragStart(event, card.id, false)} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>⠿</button>
                <input aria-label="Название рабочей карточки" value={card.title} onChange={(event) => onChange({ title: event.target.value })} />
                <button className={styles.removeButton} type="button" aria-label="Удалить рабочую карточку" onClick={onRemove}>×</button>
            </header>
            <nav className={styles.masterTabs} aria-label="Разделы карточки мастера">
                <button type="button" aria-pressed={tab === "workspace"} onClick={() => setTab("workspace")}>Рабочий стол</button>
                <button type="button" data-board-pocket={card.id} aria-pressed={tab === "pocket"} onClick={() => setTab("pocket")}>
                    Карман{pocketItems.length ? " · " + pocketItems.length : ""}
                </button>
            </nav>
            <div className={styles.masterContent}>
                {tab === "workspace" ? <>
                    <label className={styles.masterField}>Заметки мастера<textarea aria-label="Личные заметки мастера" value={card.notes} onChange={(event) => onChange({ notes: event.target.value })} /></label>
                    <label className={styles.masterField}>Материалы и заготовки<textarea aria-label="Материалы и заготовки мастера" value={card.materials} onChange={(event) => onChange({ materials: event.target.value })} /></label>
                </> : <BoardPocket pocketId={card.id} items={pocketItems} draggingId={draggingId} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} />}
            </div>
        </article>
    );
}
