"use client";

import { useState } from "react";
import type { PlayerRole } from "./cardTypes";
import { BESTIARY } from "./bestiary/bestiary";
import styles from "./BoardCards.module.css";

type Props = {
    role: PlayerRole;
    onRoleChange: (role: PlayerRole) => void;
    onCreateNote: () => void;
    onCreateMasterCard: () => void;
    onCreateMob: (mobId: string) => void;
    onOpenAppearance: () => void;
};

export function CardCreationPanel({ role, onRoleChange, onCreateNote, onCreateMasterCard, onCreateMob, onOpenAppearance }: Props) {
    const [expanded, setExpanded] = useState(false);
    const [bestiaryOpen, setBestiaryOpen] = useState(false);
    const biomes = [...new Set(BESTIARY.map((mob) => mob.biome))];

    return (
        <section className={styles.createPanel + (expanded ? " " + styles.createPanelOpen : "")} data-board-interactive aria-label="Карточки игрового поля">
            <header className={styles.createHeader}>
                <strong>КАРТОЧКИ</strong>
                <button type="button" className={styles.panelToggle} aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>
                    {expanded ? "−" : "+"}
                </button>
            </header>
            {expanded && <div className={styles.createBody}>
                <button type="button" className={styles.createButton} onClick={onCreateNote}>＋ Заметка</button>
                <button type="button" className={styles.roleButton} aria-pressed={role === "gm"} onClick={() => onRoleChange(role === "gm" ? "player" : "gm")}>
                    {role === "gm" ? "Режим мастера" : "Режим игрока"}
                </button>
                {role === "gm" && <>
                    <button type="button" className={styles.createButton} onClick={onOpenAppearance}>Настройки</button>
                    <button type="button" className={styles.createButton} onClick={onCreateMasterCard}>＋ Карточка мастера</button>
                    <button type="button" className={styles.createButton} aria-expanded={bestiaryOpen} onClick={() => setBestiaryOpen((open) => !open)}>
                        ＋ Бестиарий
                    </button>
                    {bestiaryOpen && <div className={styles.bestiaryList}>
                        {biomes.map((biome) => <section key={biome}>
                            <h3>{biome}</h3>
                            {BESTIARY.filter((mob) => mob.biome === biome).map((mob) => <button key={mob.id} type="button" onClick={() => onCreateMob(mob.id)}>{mob.name}</button>)}
                        </section>)}
                    </div>}
                </>}
            </div>}
        </section>
    );
}
