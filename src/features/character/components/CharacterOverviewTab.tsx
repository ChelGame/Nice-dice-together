"use client";

import { useState } from "react";
import { getLevelForExperience, sanitizeInteger, XP_THRESHOLDS, type CharacterField, type CharacterSheet } from "../character";
import { CharacterField as Field } from "./CharacterField";
import styles from "../CharacterCard.module.css";

type Props = {
    character: CharacterSheet;
    onFieldChange: (field: CharacterField, value: string) => void;
    onInspirationChange: (value: boolean) => void;
};

/** Overview owns frequently used values and the single editable proficiency-bonus field. */
export function CharacterOverviewTab({ character, onFieldChange, onInspirationChange }: Props) {
    const [xpAward, setXpAward] = useState("100");
    const level = getLevelForExperience(character.experience);
    const experience = Number(character.experience) || 0;
    const nextLevelXp = XP_THRESHOLDS[level];
    const previousLevelXp = XP_THRESHOLDS[level - 1];
    const progress = nextLevelXp === undefined
        ? 100
        : Math.min(100, Math.max(0, ((experience - previousLevelXp) / (nextLevelXp - previousLevelXp)) * 100));

    function grantExperience(amountValue: string) {
        const amount = Number(amountValue);
        if (!Number.isFinite(amount) || amount <= 0) return;
        onFieldChange("experience", String(Math.min(999_999_999, experience + amount)));
    }

    return (
        <>
            <h3 className={styles.sectionTitle}>БЫСТРЫЕ ПАРАМЕТРЫ</h3>
            <div className={styles.quickStatsGrid}>
                <Field label="Класс доспеха" value={character.armorClass} onChange={(value) => onFieldChange("armorClass", value)} numeric max={99} />
                <Field label="Скорость" value={character.speed} onChange={(value) => onFieldChange("speed", value)} />
                <Field label="Текущие HP" value={character.hpCurrent} onChange={(value) => onFieldChange("hpCurrent", value)} numeric max={9999} />
                <Field label="Макс. HP" value={character.hpMax} onChange={(value) => onFieldChange("hpMax", value)} numeric max={9999} />
                <Field label="Временные HP" value={character.hpTemp} onChange={(value) => onFieldChange("hpTemp", value)} numeric max={9999} />
                <Field label="Инициатива" value={character.initiative} onChange={(value) => onFieldChange("initiative", value)} />
            </div>

            <div className={styles.conditionRow}>
                <label className={styles.inspirationToggle}>
                    <input type="checkbox" checked={character.inspiration} onChange={(event) => onInspirationChange(event.target.checked)} />
                    <span className={styles.checkMark} aria-hidden="true">✦</span>
                    <span>Вдохновение</span>
                </label>
                <label className={styles.exhaustionField}>
                    <span>Истощение</span>
                    <select value={character.exhaustion} onChange={(event) => onFieldChange("exhaustion", event.target.value)}>
                        {Array.from({ length: 7 }, (_, value) => <option value={value} key={value}>{value}</option>)}
                    </select>
                </label>
            </div>

            <section className={styles.levelCard} aria-label="Опыт и уровень персонажа">
                <div className={styles.levelHeading}>
                    <div><span>УРОВЕНЬ</span><strong>{level}<small> / 20</small></strong></div>
                    <label className={styles.currentXp}>
                        <span>ОПЫТ</span>
                        <div><input aria-label="Текущее количество опыта" type="number" min="0" max="999999999" step="1" value={character.experience} onChange={(event) => onFieldChange("experience", sanitizeInteger(event.target.value, 0, 999_999_999))} /><strong>XP</strong></div>
                    </label>
                </div>
                <div className={styles.progressTrack} role="progressbar" aria-label="Прогресс до следующего уровня" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${progress}%` }} />
                </div>
                <p className={`${styles.levelCaption} ui-hint`}>{nextLevelXp === undefined ? "Максимальный уровень" : `${(nextLevelXp - experience).toLocaleString("ru-RU")} XP до уровня ${level + 1}`}</p>
                <div className={styles.xpAwardRow}>
                    <label className={styles.inlineNumber}>
                        <span>Зачислить XP</span>
                        <input aria-label="Количество начисляемого опыта" type="number" min="1" max="999999999" step="1" value={xpAward} onChange={(event) => setXpAward(sanitizeInteger(event.target.value, 0, 999_999_999))} />
                    </label>
                    <button type="button" className={styles.secondaryButton} onClick={() => grantExperience(xpAward)}>+ Зачислить</button>
                </div>
                <details className={styles.xpTableDetails}>
                    <summary>Таблица уровней и опыта</summary>
                    <div className={styles.xpTableScroll}>
                        <table className={styles.xpTable}>
                            <thead><tr><th>Уровень</th><th>Опыт от</th></tr></thead>
                            <tbody>{XP_THRESHOLDS.map((threshold, index) => <tr className={level === index + 1 ? styles.currentLevelRow : ""} key={threshold}><td>{index + 1}</td><td>{threshold.toLocaleString("ru-RU")}</td></tr>)}</tbody>
                        </table>
                    </div>
                </details>
            </section>

            <div className={styles.identityGrid}>
                <Field label="Предыстория" value={character.background} onChange={(value) => onFieldChange("background", value)} />
                <Field label="Мировоззрение" value={character.alignment} onChange={(value) => onFieldChange("alignment", value)} />
            </div>

            <div className={styles.proficiencyRow}>
                <Field label="Бонус мастерства" value={character.proficiencyBonus} onChange={(value) => onFieldChange("proficiencyBonus", value)} compact />
                <Field label="Пассивное восприятие" value={character.passivePerception} onChange={(value) => onFieldChange("passivePerception", value)} numeric max={99} compact />
            </div>
        </>
    );
}
