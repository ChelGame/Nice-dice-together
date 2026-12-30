"use client";

import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { BESTIARY } from "./bestiary/bestiary";
import styles from "./BoardCards.module.css";

type Props = {
    id: string;
    templateId: string;
    x: number;
    y: number;
    isDragging: boolean;
    compact?: boolean;
    canManage: boolean;
    onRemove: () => void;
    onDragStart: (event: ReactPointerEvent<HTMLButtonElement>, cardId: string, fromPocket: boolean) => void;
    onDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
};

export function MobCard({ id, templateId, x, y, isDragging, compact, canManage, onRemove, onDragStart, onDragMove, onDragEnd }: Props) {
    const mob = BESTIARY.find((item) => item.id === templateId);
    if (!mob) return null;
    const style = { "--card-x": String(x) + "px", "--card-y": String(y) + "px" } as CSSProperties & { "--card-x": string; "--card-y": string };

    return (
        <article className={styles.mobCard + (isDragging ? " " + styles.cardDragging : "")} data-board-interactive data-board-window data-board-dragging={isDragging ? "" : undefined} style={{ ...style, opacity: compact ? 0 : undefined }} aria-label={"Существо: " + mob.name}>
            <header className={styles.cardHeader}>
                {canManage && <button className={styles.cardDragHandle} type="button" aria-label={"Перетащить " + mob.name} onPointerDown={(event) => onDragStart(event, id, false)} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>⠿</button>}
                <div><h2>{mob.name}</h2><span>{mob.size} · {mob.creatureType} · {mob.biome}</span></div>
                {canManage && <button className={styles.removeButton} type="button" aria-label={"Убрать " + mob.name} onClick={onRemove}>×</button>}
            </header>
            <div className={styles.mobQuickStats}><span>КД <b>{mob.armorClass}</b></span><span>ХП <b>{mob.hitPoints}</b></span><span>Скорость <b>{mob.speed} м</b></span><span>Опасность <b>{mob.challenge}</b></span></div>
            <div className={styles.mobAbilities} aria-label="Характеристики">
                {Object.entries(mob.abilities).map(([name, value]) => <span key={name}>{name.toUpperCase()} <b>{value}</b></span>)}
            </div>
            <p>{mob.trait}</p>
            <p><strong>Атака:</strong> {mob.attack}</p>
        </article>
    );
}
