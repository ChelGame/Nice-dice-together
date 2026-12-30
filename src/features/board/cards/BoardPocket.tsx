"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import styles from "./BoardPocket.module.css";

export type PocketItem = { id: string; title: string; kind: "note" | "mob" | "master" | "character" };

type Props = {
    pocketId: string;
    items: PocketItem[];
    draggingId?: string;
    onDragStart: (event: ReactPointerEvent<HTMLButtonElement>, cardId: string, fromPocket: boolean) => void;
    onDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
};

const icons = { note: "▤", mob: "◇", master: "▣", character: "♙" };

// Keep the source button mounted during a drag so pointer capture is preserved.
export function BoardPocket({ pocketId, items, draggingId, onDragStart, onDragMove, onDragEnd }: Props) {
    return (
        <section className={styles.pocket} data-board-pocket={pocketId} aria-label="Карман карточки">
            {items.length === 0 ? <p>Карман пустой<br /><span className="ui-hint">Перетащите карточку сюда</span></p> : items.map((item) => (
                <button className={styles.note + (draggingId === item.id ? " " + styles.source : "")} type="button" key={item.id} aria-label={"Перетащить " + item.title + " из кармана"} onPointerDown={(event) => onDragStart(event, item.id, true)} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
                    <span aria-hidden="true">{icons[item.kind]}</span>{item.title}
                </button>
            ))}
        </section>
    );
}
