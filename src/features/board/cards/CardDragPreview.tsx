import type { CSSProperties } from "react";
import type { CharacterSheet } from "@features/character/character";
import type { BoardCard } from "./cardTypes";
import { BESTIARY } from "./bestiary/bestiary";
import styles from "./CardDragPreview.module.css";

type Props = {
    card: BoardCard;
    character: CharacterSheet;
    title: string;
    compact: boolean;
    x: number;
    y: number;
};

// This visual copy never receives pointer events. The original keeps pointer capture.
export function CardDragPreview({ card, character, title, compact, x, y }: Props) {
    const mob = card.kind === "mob" ? BESTIARY.find((item) => item.id === card.templateId) : undefined;
    const width = card.kind === "character" ? 520 : card.kind === "master" ? 360 : card.kind === "mob" ? 350 : 320;
    const style = { left: x, top: y, "--preview-width": `${width}px` } as CSSProperties;
    return (
        <aside className={`${styles.preview} ${compact ? styles.compact : styles.expanded}`} style={style} aria-hidden="true">
            <header><span>{card.kind === "note" ? "▤" : card.kind === "character" ? "♙" : card.kind === "mob" ? "◇" : "▣"}</span>{title}</header>
            {!compact && <div className={styles.content}>
                {card.kind === "note" && <p>{card.body || "Заметка"}</p>}
                {card.kind === "master" && <><p>{card.notes || "Заметки мастера"}</p><p>{card.materials || "Материалы и заготовки"}</p></>}
                {card.kind === "character" && <><p>{[character.race, character.className].filter(Boolean).join(" · ") || "Персонаж"}</p><p>КД {character.armorClass} · ХП {character.hpCurrent}/{character.hpMax} · Скорость {character.speed}</p><p>{Object.entries(character.abilities).map(([key, value]) => `${key.toUpperCase()} ${value}`).join(" · ")}</p></>}
                {mob && <><p>{mob.size} · {mob.creatureType}</p><p>КД {mob.armorClass} · ХП {mob.hitPoints} · Скорость {mob.speed} м</p><p>{Object.entries(mob.abilities).map(([key, value]) => `${key.toUpperCase()} ${value}`).join(" · ")}</p><p>{mob.trait}</p><p>Атака: {mob.attack}</p></>}
            </div>}
        </aside>
    );
}
