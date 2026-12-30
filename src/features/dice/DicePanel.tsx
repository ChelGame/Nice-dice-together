"use client";

import { useRef, useState } from "react";
import type { DiceSelection, RollRecord } from "@shared-types/game";
import { formatDie, getRecordDice, MAX_DIE_SIDES, MAX_POOL_DICE, STANDARD_DICE } from "./dice";
import styles from "./DicePanel.module.css";

type Props = {
    roomCode: string;
    history: RollRecord[];
    onRoll: (selection: DiceSelection[]) => Promise<RollRecord | null>;
};

const INFINITY_KEY = "infinity";

export function DicePanel({ roomCode, history, onRoll }: Props) {
    const [pool, setPool] = useState<Record<string, number>>({});
    const [infinityFaces, setInfinityFaces] = useState("100");
    const [rolling, setRolling] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const historyRef = useRef<HTMLDivElement>(null);
    const poolTotal = Object.values(pool).reduce((total, count) => total + count, 0);
    const customSides = Math.min(MAX_DIE_SIDES, Math.max(2, Number(infinityFaces) || 2));

    const selection: DiceSelection[] = [
        ...STANDARD_DICE.map((sides) => ({
            key: `d${sides}`,
            notation: formatDie(sides),
            sides,
            quantity: pool[`d${sides}`] ?? 0,
        })),
        {
            key: INFINITY_KEY,
            notation: `d∞ (${customSides})`,
            sides: customSides,
            quantity: pool[INFINITY_KEY] ?? 0,
        },
    ].filter((die) => die.quantity > 0);

    function changeDie(key: string, amount: number) {
        setPool((current) => {
            const total = Object.values(current).reduce((sum, count) => sum + count, 0);
            const currentCount = current[key] ?? 0;
            if (amount > 0 && total >= MAX_POOL_DICE) return current;
            const nextCount = Math.max(0, currentCount + amount);
            return { ...current, [key]: nextCount };
        });
    }

    async function roll() {
        if (rolling || selection.length === 0) return;
        setRolling(true);
        try {
            await onRoll(selection);
        } finally {
            setRolling(false);
        }
    }

    function scrollToFreshRolls() {
        const list = historyRef.current;
        if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
    }

    const lastRoll = history[0];
    const latestDice = lastRoll ? getRecordDice(lastRoll) : [];
    const orderedHistory = history.slice(0, 10).reverse();

    return (
        <section className={`${styles.console} ${collapsed ? styles.collapsed : ""}`} data-board-interactive aria-label="Панель бросков">
            <header className={styles.header}>
                <div>
                    <span className={styles.eyebrow}>КОНСОЛЬ</span>
                    <h2>Пул бросков</h2>
                </div>
                <div className={styles.headerActions}>
                    <span className={styles.roomCode}>{roomCode}</span>
                    <button className={styles.collapseButton} type="button" onClick={() => setCollapsed((value) => !value)} aria-expanded={!collapsed} aria-label={collapsed ? "Развернуть панель бросков" : "Свернуть панель бросков"}>
                        {collapsed ? "⌃" : "⌄"}
                    </button>
                </div>
            </header>

            <div className={styles.dieGrid} aria-label="Выберите кубы">
                {STANDARD_DICE.map((sides) => {
                    const key = `d${sides}`;
                    return (
                        <div className={`${styles.dieTile} ${pool[key] ? styles.hasDice : ""}`} key={key}>
                            <button
                                className={styles.dieButton}
                                type="button"
                                aria-label={`${formatDie(sides)}: ${pool[key] ?? 0}. Левая кнопка добавляет куб, правая убирает.`}
                                onClick={() => changeDie(key, 1)}
                                onContextMenu={(event) => { event.preventDefault(); changeDie(key, -1); }}
                                onKeyDown={(event) => {
                                    if (event.key === "ArrowUp" || event.key === "+") { event.preventDefault(); changeDie(key, 1); }
                                    if (event.key === "ArrowDown" || event.key === "-") { event.preventDefault(); changeDie(key, -1); }
                                }}
                            >
                                <span>{formatDie(sides)}</span>
                                <b>{pool[key] ?? 0}</b>
                            </button>
                            <button className={styles.addButton} type="button" aria-label={`Добавить ${formatDie(sides)}`} onClick={() => changeDie(key, 1)}>+</button>
                        </div>
                    );
                })}
                <div className={`${styles.dieTile} ${styles.infinityTile} ${pool[INFINITY_KEY] ? styles.hasDice : ""}`}>
                    <button
                        className={`${styles.dieButton} ${styles.infinityButton}`}
                        type="button"
                        aria-label={`d infinity: ${pool[INFINITY_KEY] ?? 0}. Левая кнопка добавляет куб, правая убирает.`}
                        onClick={() => changeDie(INFINITY_KEY, 1)}
                        onContextMenu={(event) => { event.preventDefault(); changeDie(INFINITY_KEY, -1); }}
                        onKeyDown={(event) => {
                            if (event.key === "ArrowUp" || event.key === "+") { event.preventDefault(); changeDie(INFINITY_KEY, 1); }
                            if (event.key === "ArrowDown" || event.key === "-") { event.preventDefault(); changeDie(INFINITY_KEY, -1); }
                        }}
                    >
                        <span className={styles.infinityMark}>∞</span>
                        <small>d∞</small>
                        <b>{pool[INFINITY_KEY] ?? 0}</b>
                    </button>
                    <button className={styles.addButton} type="button" aria-label="Добавить d infinity" onClick={() => changeDie(INFINITY_KEY, 1)}>+</button>
                </div>
            </div>

            <div className={styles.poolControls}>
                <label className={styles.faceCount}>
                    <span>d∞ · граней</span>
                    <input type="number" min={2} max={MAX_DIE_SIDES} value={infinityFaces} onChange={(event) => setInfinityFaces(event.target.value)} aria-label="Количество граней для d infinity" />
                </label>
                <div className={styles.poolSummary} aria-live="polite">
                    <span>В пуле</span>
                    <strong>{poolTotal} <small>/ {MAX_POOL_DICE}</small></strong>
                </div>
                <button className={styles.rollButton} type="button" disabled={!poolTotal || rolling} onClick={() => void roll()}>
                    <span className={styles.rollIcon} aria-hidden="true">↻</span>
                    {rolling ? "Бросаю…" : "Бросить"}
                </button>
            </div>

            <div className={styles.latest} aria-live="polite">
                {lastRoll ? (
                    <>
                        <div className={styles.latestHeader}><span>ПОСЛЕДНИЙ БРОСОК</span><strong>Σ {lastRoll.sum}</strong></div>
                        <div className={styles.latestDice}>
                            {latestDice.map((die, index) => <span key={`${lastRoll.id}-${index}`}>{die.notation}<b>{die.result}</b></span>)}
                        </div>
                    </>
                ) : <p className="ui-hint">Выбери кубы и добавь их в пул</p>}
            </div>

            <div className={styles.historySection}>
                <header className={styles.historyHeader}>
                    <h3>История <span>{history.length}/10</span></h3>
                    <button type="button" onClick={scrollToFreshRolls} aria-label="Прокрутить к свежим броскам">К свежим <span aria-hidden="true">↓</span></button>
                </header>
                <div className={styles.historyList} ref={historyRef} aria-label="История бросков">
                    {orderedHistory.length === 0 ? <p className={styles.emptyHistory + " ui-hint"}>Бросков пока нет</p> : orderedHistory.map((record) => (
                        <article className={styles.historyRoll} key={record.id}>
                            <time dateTime={new Date(record.createdAt).toISOString()}>{new Date(record.createdAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</time>
                            {record.actor && <span className={styles.historyActor}>{record.actor.name}</span>}
                            <div className={styles.historyDice}>
                                {getRecordDice(record).map((die, index) => <span key={`${record.id}-die-${index}`}><i>{die.notation}</i>{die.result}</span>)}
                            </div>
                            <strong>Σ {record.sum}</strong>
                        </article>
                    ))}
                </div>
            </div>
            <p className={`${styles.hint} ui-hint`}>ЛКМ — добавить · ПКМ — убрать · максимум {MAX_POOL_DICE}</p>
        </section>
    );
}
