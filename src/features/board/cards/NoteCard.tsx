"use client";

import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import type { NoteBoardCard } from "./cardTypes";
import styles from "./BoardCards.module.css";

type Position = { x: number; y: number };
type Props = {
    card: NoteBoardCard;
    position: Position;
    isDragging: boolean;
    compact?: boolean;
    canEdit: boolean;
    onChange: (patch: Partial<NoteBoardCard>) => void;
    onRemove: () => void;
    onDragStart: (event: ReactPointerEvent<HTMLButtonElement>, cardId: string, fromPocket: boolean) => void;
    onDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
};

export function NoteCard({ card, position, isDragging, compact, canEdit, onChange, onRemove, onDragStart, onDragMove, onDragEnd }: Props) {
    const style = { "--card-x": String(position.x) + "px", "--card-y": String(position.y) + "px" } as CSSProperties & { "--card-x": string; "--card-y": string };
    if (card.pocketedBy) return null;

    return (
        <article className={styles.noteCard + (isDragging ? " " + styles.cardDragging : "")} data-board-interactive data-board-window data-board-dragging={isDragging ? "" : undefined} style={{ ...style, opacity: compact ? 0 : undefined }} aria-label={"Заметка: " + card.title}>
            <header className={styles.cardHeader}>
                <button className={styles.cardDragHandle} type="button" aria-label="Перетащить заметку в карман или по полю" onPointerDown={(event) => onDragStart(event, card.id, false)} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>⠿</button>
                <input aria-label="Название заметки" value={card.title} disabled={!canEdit} onChange={(event) => onChange({ title: event.target.value })} />
                {canEdit && <button className={styles.removeButton} type="button" aria-label="Удалить заметку" onClick={onRemove}>×</button>}
            </header>
            <textarea aria-label="Текст заметки" value={card.body} disabled={!canEdit} placeholder="Заметка" onChange={(event) => onChange({ body: event.target.value })} />
            <footer className={styles.ownerLabel + " ui-hint"}>{card.ownerLabel}</footer>
        </article>
    );
}
